import { appendFile } from 'node:fs/promises';
import { historyPath } from './config.js';

export function allowed(role, event, broadcasterId) {
  if (event.chatter_user_id === broadcasterId) return true;
  const badges = new Set((event.badges || []).map(b => b.set_id));
  if (role === 'everyone') return true;
  if (role === 'moderators') return badges.has('moderator');
  if (role === 'subscribers') return badges.has('subscriber') || badges.has('founder') || badges.has('moderator');
  return false;
}
export class ClipBot {
  constructor(api, config, broadcasterId, userId, { now = Date.now, record = entry => appendFile(historyPath, JSON.stringify(entry) + '\n', { mode: 0o600 }) } = {}) {
    Object.assign(this, { api, config, broadcasterId, userId, now, record });
    this.lastGlobal = -Infinity;
    this.lastUsers = new Map();
    this.busy = false;
    this.seen = new Map();
  }
  async handle(event) {
    if (event.broadcaster_user_id !== this.broadcasterId) return 'wrong-channel';
    if (event.source_broadcaster_user_id && event.source_broadcaster_user_id !== this.broadcasterId) return 'shared-chat';
    if (event.message?.text?.trim().toLowerCase() !== this.config.command) return 'ignored';
    if (!event.message_id || !event.chatter_user_id) return 'invalid';
    const now = this.now();
    for (const [id, time] of this.seen) if (now - time > 600000) this.seen.delete(id);
    if (this.seen.has(event.message_id)) return 'duplicate';
    this.seen.set(event.message_id, now);
    if (!allowed(this.config.role, event, this.broadcasterId)) return 'forbidden';
    for (const [id, time] of this.lastUsers) if (now - time >= this.config.userCooldownSeconds * 1000) this.lastUsers.delete(id);
    if (this.busy || now - this.lastGlobal < this.config.globalCooldownSeconds * 1000 ||
      now - (this.lastUsers.get(event.chatter_user_id) ?? -Infinity) < this.config.userCooldownSeconds * 1000) return 'cooldown';
    this.busy = true;
    this.lastGlobal = now;
    this.lastUsers.set(event.chatter_user_id, now);
    const de = this.config.language === 'de';
    let clip;
    try {
      clip = await this.api.createClip(this.broadcasterId, this.config.hasDelay);
      console.log('[FR4GMENT] Clip: ' + clip.url);
      try {
        await this.record({ id: clip.id, url: clip.url, editUrl: clip.editUrl, createdAt: new Date().toISOString() });
      } catch { console.warn('[FR4GMENT] Could not write local clip history.'); }
      await this.api.sendChat(this.broadcasterId, this.userId,
        (de ? 'FR4GMENT // Clip erstellt: ' : 'FR4GMENT // Clip created: ') + clip.url);
      return 'created';
    } catch (error) {
      console.warn('[FR4GMENT] ' + (clip ? 'Clip created, chat reply failed.' : 'Clip creation failed.') + ' ' + error.message);
      if (!clip) {
        try {
          await this.api.sendChat(this.broadcasterId, this.userId, de
            ? 'FR4GMENT // Clip konnte nicht bestätigt werden. Ist der Stream live und sind Clips aktiviert?'
            : 'FR4GMENT // Could not confirm clip. Is the channel live with clips enabled?');
        } catch { console.warn('[FR4GMENT] Could not send failure message.'); }
      }
      return clip ? 'created-no-chat' : 'failed';
    } finally { this.busy = false; }
  }
}
