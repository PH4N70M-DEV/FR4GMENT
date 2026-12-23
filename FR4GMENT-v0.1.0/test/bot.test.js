import test from 'node:test';
import assert from 'node:assert/strict';
import { ClipBot, allowed } from '../src/bot.js';
import { defaults, normalizeConfig } from '../src/config.js';

const channel = '123';
function chat(id = '1', chatter = '456', badges = [], text = '!clip') {
  return { message_id: id, broadcaster_user_id: channel, chatter_user_id: chatter, badges: badges.map(set_id => ({ set_id })), message: { text } };
}
function fixture(config = {}) {
  const calls = [], records = [];
  let time = 0;
  const api = {
    createClip: async (...args) => { calls.push(['clip', ...args]); return { id: 'abc', url: 'https://clips.twitch.tv/abc', editUrl: 'https://clips.twitch.tv/abc/edit' }; },
    sendChat: async (...args) => { calls.push(['chat', ...args]); }
  };
  const bot = new ClipBot(api, { ...defaults, ...config }, channel, '999', { now: () => time, record: async entry => records.push(entry) });
  return { api, bot, calls, records, advance: ms => { time += ms; } };
}
test('creates clip, records history, returns link once', async () => {
  const { bot, calls, records } = fixture();
  assert.equal(await bot.handle(chat()), 'created');
  assert.deepEqual(calls[0], ['clip', channel, false]);
  assert.match(calls[1][3], /https:\/\/clips\.twitch\.tv\/abc$/);
  assert.equal(records[0].id, 'abc');
  assert.equal(await bot.handle(chat()), 'duplicate');
  assert.equal(calls.length, 2);
});
test('exact case-insensitive command only; wrong and shared channel ignored', async () => {
  const { bot, calls } = fixture();
  assert.equal(await bot.handle(chat('1', '456', [], '!clip please')), 'ignored');
  assert.equal(await bot.handle({ ...chat('2'), broadcaster_user_id: 'other' }), 'wrong-channel');
  assert.equal(await bot.handle({ ...chat('3'), source_broadcaster_user_id: 'other' }), 'shared-chat');
  assert.equal(await bot.handle(chat('4', '456', [], '  !CLIP  ')), 'created');
  assert.equal(calls.length, 2);
});
test('role policies including founder, mods and broadcaster', () => {
  assert.equal(allowed('subscribers', chat(), channel), false);
  assert.equal(allowed('subscribers', chat('1', '456', ['founder']), channel), true);
  assert.equal(allowed('moderators', chat('1', '456', ['subscriber']), channel), false);
  assert.equal(allowed('moderators', chat('1', '456', ['moderator']), channel), true);
  assert.equal(allowed('broadcaster', chat('1', channel), channel), true);
  assert.equal(allowed('broadcaster', chat('1', '456', ['moderator']), channel), false);
});
test('unauthorized requests do not create or reply', async () => {
  const { bot, calls } = fixture({ role: 'moderators' });
  assert.equal(await bot.handle(chat()), 'forbidden');
  assert.equal(calls.length, 0);
});
test('global and per-user cooldowns', async () => {
  const { bot, advance } = fixture();
  assert.equal(await bot.handle(chat('1')), 'created');
  assert.equal(await bot.handle(chat('2', '789')), 'cooldown');
  advance(30000);
  assert.equal(await bot.handle(chat('3', '456')), 'cooldown');
  assert.equal(await bot.handle(chat('4', '789')), 'created');
  advance(60000);
  assert.equal(await bot.handle(chat('5')), 'created');
});
test('concurrent requests are blocked even with zero cooldown', async () => {
  const { bot, api } = fixture({ globalCooldownSeconds: 0, userCooldownSeconds: 0 });
  let release;
  api.createClip = () => new Promise(resolve => { release = resolve; });
  const first = bot.handle(chat('1'));
  assert.equal(await bot.handle(chat('2')), 'cooldown');
  release({ id: 'abc', url: 'https://clips.twitch.tv/abc' });
  assert.equal(await first, 'created');
});
test('failed clip reports failure and never records success', async () => {
  const { bot, api, calls, records } = fixture({ language: 'de' });
  api.createClip = async () => { throw new Error('offline'); };
  assert.equal(await bot.handle(chat()), 'failed');
  assert.equal(records.length, 0);
  assert.match(calls[0][3], /konnte nicht bestätigt/);
});
test('failed chat response does not misreport a created clip', async () => {
  const { bot, api, records } = fixture();
  api.sendChat = async () => { throw new Error('chat blocked'); };
  assert.equal(await bot.handle(chat()), 'created-no-chat');
  assert.equal(records.length, 1);
});
test('configuration normalization and invalid values', () => {
  const good = { clientId: '0123456789abc', channel: 'TestChan', command: '!CLIP' };
  const config = normalizeConfig(good);
  assert.equal(config.channel, 'testchan');
  assert.equal(config.command, '!clip');
  assert.throws(() => normalizeConfig({ ...good, userCooldownSeconds: -1 }));
  assert.throws(() => normalizeConfig({ ...good, role: 'vip-only' }));
  assert.throws(() => normalizeConfig({ ...good, channel: 'https://twitch.tv/test' }));
});
