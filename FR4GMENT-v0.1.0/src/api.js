import { setTimeout as sleep } from 'node:timers/promises';
import { readJson, saveJson, tokenPath } from './config.js';

const OAUTH = 'https://id.twitch.tv/oauth2/';
const HELIX = 'https://api.twitch.tv/helix/';
export const scopes = ['user:read:chat', 'user:write:chat', 'clips:edit'];

export class HttpError extends Error {
  constructor(status, message) { super(message || 'HTTP ' + status); this.status = status; }
}
async function request(url, options = {}) {
  const res = await fetch(url, { ...options, signal: AbortSignal.timeout(10000), redirect: 'error' });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new HttpError(res.status, json.message || json.error || 'HTTP ' + res.status);
  return json;
}
function oauth(path, form) {
  return request(OAUTH + path, { method: 'POST', body: new URLSearchParams(form) });
}
export class Twitch {
  constructor(clientId) { this.clientId = clientId; this.token = null; this.refreshing = null; }
  async load() {
    const saved = await readJson(tokenPath);
    if (saved?.client_id === this.clientId && saved.access_token && saved.refresh_token) this.token = saved;
  }
  async store(token) {
    if (!token.access_token || !token.refresh_token) throw new Error('Twitch did not supply the required tokens.');
    this.token = { ...token, client_id: this.clientId };
    await saveJson(tokenPath, this.token);
  }
  async authorize({ onDevice } = {}) {
    const params = { client_id: this.clientId, scopes: scopes.join(' ') };
    const device = await oauth('device', params);
    if (onDevice) {
      onDevice({ verification_uri: device.verification_uri, user_code: device.user_code, expires_in: device.expires_in });
    } else {
      console.log('\nOpen Twitch in your browser: ' + device.verification_uri);
      console.log('Enter code: ' + device.user_code + '\nWaiting for approval...');
    }
    const deadline = Date.now() + device.expires_in * 1000;
    let interval = Math.max(5, device.interval || 5);
    while (Date.now() < deadline) {
      await sleep(interval * 1000);
      let token;
      try {
        token = await oauth('token', { ...params, device_code: device.device_code,
          grant_type: 'urn:ietf:params:oauth:grant-type:device_code' });
      } catch (e) {
        if (e.message === 'authorization_pending') continue;
        if (e.message === 'slow_down') { interval += 5; continue; }
        throw new Error('Twitch authorization failed (HTTP ' + (e.status || 'network') + '). Run setup again.');
      }
      await this.store(token);
      return;
    }
    throw new Error('Twitch device code expired. Run setup again.');
  }
  async refresh(oldAccess = this.token?.access_token) {
    if (this.token?.access_token !== oldAccess) return;
    if (!this.refreshing) {
      this.refreshing = (async () => {
        if (!this.token?.refresh_token) throw new Error('Run setup first.');
        let token;
        try {
          token = await oauth('token', { client_id: this.clientId, grant_type: 'refresh_token', refresh_token: this.token.refresh_token });
        } catch { throw new Error('Could not refresh Twitch login. Check connectivity or run setup again.'); }
        await this.store(token);
      })().finally(() => { this.refreshing = null; });
    }
    return this.refreshing;
  }
  async validate() {
    if (!this.token) throw new Error('Run setup first.');
    const check = () => request(OAUTH + 'validate', { headers: { Authorization: 'OAuth ' + this.token.access_token } });
    let info;
    const old = this.token.access_token;
    try { info = await check(); }
    catch (e) { if (e.status !== 401) throw e; await this.refresh(old); info = await check(); }
    if (info.client_id !== this.clientId || !info.user_id || !scopes.every(s => info.scopes?.includes(s)))
      throw new Error('Missing permissions or incorrect application. Run setup again.');
    return info;
  }
  async call(path, { method = 'GET', query = {}, body } = {}) {
    const url = new URL(path, HELIX);
    for (const [key, value] of Object.entries(query)) url.searchParams.set(key, String(value));
    const make = () => request(url, { method, headers: {
      'Client-Id': this.clientId, Authorization: 'Bearer ' + this.token.access_token,
      ...(body ? {'Content-Type': 'application/json'} : {})
    }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const old = this.token.access_token;
    try { return await make(); }
    catch (e) { if (e.status !== 401) throw e; await this.refresh(old); return make(); }
  }
  async getUser(login) {
    const result = await this.call('users', { query: { login } });
    if (!result.data?.[0]) throw new Error('Twitch channel not found: ' + login);
    return result.data[0];
  }
  async subscribe(sessionId, broadcasterId, userId) {
    return this.call('eventsub/subscriptions', { method: 'POST', body: {
      type: 'channel.chat.message', version: '1',
      condition: { broadcaster_user_id: broadcasterId, user_id: userId },
      transport: { method: 'websocket', session_id: sessionId }
    } });
  }
  async sendChat(broadcasterId, userId, message) {
    const result = await this.call('chat/messages', { method: 'POST', body: {
      broadcaster_id: broadcasterId, sender_id: userId, message: message.slice(0, 500)
    } });
    if (!result.data?.[0]?.is_sent) throw new Error('Twitch did not send the chat response.');
  }
  async createClip(broadcasterId, hasDelay = false, { wait = sleep, now = Date.now } = {}) {
    const result = await this.call('clips', { method: 'POST', query: { broadcaster_id: broadcasterId, has_delay: hasDelay } });
    const created = result.data?.[0];
    if (!created?.id) throw new Error('Twitch returned no clip ID.');
    const deadline = now() + 15000;
    while (now() < deadline) {
      const remaining = deadline - now();
      await wait(Math.min(2000, remaining));
      const response = await this.call('clips', { query: { id: created.id } });
      if (response.data?.[0]?.url) return { ...response.data[0], editUrl: created.edit_url };
    }
    throw new Error('Twitch did not confirm the clip within 15 seconds.');
  }
}
