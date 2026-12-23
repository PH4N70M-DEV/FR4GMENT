import test from 'node:test';
import assert from 'node:assert/strict';
import { Twitch } from '../src/api.js';
test('Clip API waits for confirmed public link, preserving edit URL', async () => {
  const api = new Twitch('fake');
  const calls = [];
  let time = 0;
  api.call = async (path, args) => {
    calls.push([path, args]);
    if (args.method === 'POST') return { data: [{ id: 'abc', edit_url: 'edit' }] };
    return { data: calls.length > 2 ? [{ id: 'abc', url: 'public' }] : [] };
  };
  const result = await api.createClip('123', true, { wait: async ms => { time += ms; }, now: () => time });
  assert.deepEqual(calls[0], ['clips', { method: 'POST', query: { broadcaster_id: '123', has_delay: true } }]);
  assert.equal(calls[1][1].query.id, 'abc');
  assert.equal(result.url, 'public');
  assert.equal(result.editUrl, 'edit');
});
test('Clip API confirmation timeout is an error', async () => {
  const api = new Twitch('fake');
  let time = 0;
  api.call = async (path, args) => ({ data: args.method === 'POST' ? [{ id: 'abc' }] : [] });
  await assert.rejects(api.createClip('123', false, { wait: async ms => { time += ms; }, now: () => time }), /15 seconds/);
});
test('EventSub and chat payloads match authenticated user', async () => {
  const api = new Twitch('fake');
  const calls = [];
  api.call = async (path, opts) => { calls.push([path, opts]); return { data: [{ is_sent: true }] }; };
  await api.subscribe('session', '123', '456');
  assert.deepEqual(calls[0][1].body.condition, { broadcaster_user_id: '123', user_id: '456' });
  assert.deepEqual(calls[0][1].body.transport, { method: 'websocket', session_id: 'session' });
  await api.sendChat('123', '456', 'hello');
  assert.deepEqual(calls[1][1].body, { broadcaster_id: '123', sender_id: '456', message: 'hello' });
  api.call = async () => ({ data: [{ is_sent: false }] });
  await assert.rejects(api.sendChat('123', '456', 'hello'), /did not send/);
});
