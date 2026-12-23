import test from 'node:test';
import assert from 'node:assert/strict';
import { EventSub } from '../src/eventsub.js';
class Socket extends EventTarget {
  constructor(url) { super(); this.url = url; this.closed = false; }
  close() { this.closed = true; this.dispatchEvent(new Event('close')); }
  send(type, payload) { this.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ metadata: { message_type: type }, payload }) })); }
}
const welcome = id => ({ session: { id, keepalive_timeout_seconds: 10 } });
test('welcome subscribes, notification routes, reconnect migrates without duplicate subscription', async t => {
  const sockets = [], sessions = [], events = [];
  const sub = new EventSub({
    socketFactory: url => { const ws = new Socket(url); sockets.push(ws); return ws; },
    subscribe: async id => { sessions.push(id); },
    onEvent: e => { events.push(e); },
    onFatal: e => { throw e; },
    log: { log() {}, warn() {} }
  });
  t.after(() => sub.stop());
  sub.start();
  sockets[0].send('session_welcome', welcome('A'));
  assert.deepEqual(sessions, ['A']);
  sockets[0].send('notification', { subscription: { type: 'channel.chat.message' }, event: { message_id: '1' } });
  assert.deepEqual(events, [{ message_id: '1' }]);
  sockets[0].send('session_reconnect', { session: { reconnect_url: 'wss://eventsub.wss.twitch.tv/ws?reconnect=1' } });
  assert.equal(sockets.length, 2);
  assert.equal(sockets[0].closed, false);
  sockets[1].send('session_welcome', welcome('B'));
  assert.equal(sockets[0].closed, true);
  assert.deepEqual(sessions, ['A']);
  sockets[1].send('notification', { subscription: { type: 'channel.chat.message' }, event: { message_id: '2' } });
  assert.deepEqual(events, [{ message_id: '1' }, { message_id: '2' }]);
});
test('revocation closes connection and reports fatal error', t => {
  let socket, fatal;
  const sub = new EventSub({ socketFactory: url => (socket = new Socket(url)), subscribe: async () => {}, onEvent() {}, onFatal: e => { fatal = e; }, log: { log() {}, warn() {} } });
  t.after(() => sub.stop());
  sub.start();
  socket.send('session_revocation', {});
  socket.send('revocation', { subscription: { status: 'authorization_revoked' } });
  assert.equal(socket.closed, true);
  assert.match(fatal.message, /authorization_revoked/);
});
