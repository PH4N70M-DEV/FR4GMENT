const DEFAULT_URL = 'wss://eventsub.wss.twitch.tv/ws';

export class EventSub {
  constructor({ subscribe, onEvent, onFatal, socketFactory = url => new WebSocket(url), log = console }) {
    Object.assign(this, { subscribe, onEvent, onFatal, socketFactory, log });
    this.active = null;
    this.pending = null;
    this.retry = null;
    this.stopped = false;
    this.backoff = 1000;
  }
  start() { this.connect(DEFAULT_URL); }
  stop() {
    this.stopped = true;
    clearTimeout(this.retry);
    for (const context of new Set([this.active, this.pending])) if (context) this.close(context);
    this.active = this.pending = null;
  }
  close(ctx) {
    ctx.closed = true;
    clearTimeout(ctx.timer);
    try { ctx.ws.close(); } catch {}
  }
  reconnect() {
    if (this.stopped || this.retry || this.active || this.pending) return;
    this.retry = setTimeout(() => {
      this.retry = null;
      this.connect(DEFAULT_URL);
    }, this.backoff);
    this.backoff = Math.min(30000, 2 * this.backoff);
  }
  fail(ctx) {
    if (ctx.closed) return;
    this.close(ctx);
    if (this.active === ctx) this.active = null;
    if (this.pending === ctx) this.pending = null;
    // A failed migration leaves its old connection active until Twitch closes it.
    this.reconnect();
  }
  fatal(message) {
    this.stop();
    this.onFatal(new Error(message));
  }
  watchdog(ctx, ms) {
    clearTimeout(ctx.timer);
    ctx.timer = setTimeout(() => {
      this.log.warn('[FR4GMENT] EventSub connection timed out.');
      this.fail(ctx);
    }, ms);
  }
  connect(url, migrant = false) {
    if (this.stopped) return;
    let ws;
    try { ws = this.socketFactory(url); }
    catch {
      this.reconnect();
      return;
    }
    const ctx = { ws, migrant, closed: false, welcomed: false, keepalive: 15000 };
    if (migrant) this.pending = ctx;
    else this.active = ctx;
    this.watchdog(ctx, 20000);
    ws.addEventListener('message', e => {
      if (ctx.closed || this.stopped) return;
      let message;
      try { message = JSON.parse(e.data); } catch { return; }
      this.handle(ctx, message).catch(error => {
        this.log.warn('[FR4GMENT] EventSub: ' + error.message);
        this.fail(ctx);
      });
    });
    ws.addEventListener('close', () => this.fail(ctx));
    ws.addEventListener('error', () => this.fail(ctx));
  }
  async handle(ctx, message) {
    const { metadata = {}, payload = {} } = message;
    if (ctx.welcomed) this.watchdog(ctx, ctx.keepalive);
    switch (metadata.message_type) {
      case 'session_welcome': {
        if (ctx.welcomed) return;
        ctx.welcomed = true;
        ctx.keepalive = ((payload.session.keepalive_timeout_seconds || 10) + 2) * 1000;
        this.watchdog(ctx, ctx.keepalive);
        if (ctx.migrant) {
          const old = this.active;
          this.active = ctx;
          this.pending = null;
          if (old && old !== ctx) this.close(old);
        } else {
          try { await this.subscribe(payload.session.id); }
          catch (e) {
            if ([400, 401, 403, 409].includes(e.status)) this.fatal('EventSub subscription rejected: ' + e.message);
            else this.fail(ctx);
            return;
          }
        }
        if (!ctx.closed) {
          this.backoff = 1000;
          this.log.log('[FR4GMENT] Chat connected.');
        }
        break;
      }
      case 'session_reconnect': {
        if (this.pending || ctx !== this.active) break;
        const next = new URL(payload.session.reconnect_url);
        if (next.protocol !== 'wss:' || next.hostname !== 'eventsub.wss.twitch.tv') {
          this.fatal('Invalid Twitch reconnect URL.');
          return;
        }
        this.connect(next.href, true);
        break;
      }
      case 'notification':
        if (payload.subscription?.type === 'channel.chat.message' && payload.event) {
          // Keep the socket responsive while Twitch processes a clip.
          Promise.resolve(this.onEvent(payload.event)).catch(e => this.log.warn('[FR4GMENT] ' + e.message));
        }
        break;
      case 'revocation':
        this.fatal('Twitch revoked the chat subscription (' + (payload.subscription?.status || 'unknown') + '). Run setup again if authorization was revoked.');
        break;
      default: break;
    }
  }
}
