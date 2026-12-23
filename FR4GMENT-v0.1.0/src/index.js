import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { rm } from 'node:fs/promises';
import { Twitch } from './api.js';
import { ClipBot } from './bot.js';
import { EventSub } from './eventsub.js';
import { configPath, dataDir, defaults, normalizeConfig, readJson, saveJson, tokenPath } from './config.js';

const action = process.argv[2] || 'run';
async function setup() {
  const prior = await readJson(configPath) || defaults;
  const rl = createInterface({ input: stdin, output: stdout });
  let config;
  try {
    console.log('FR4GMENT // Twitch setup');
    console.log('Register a PUBLIC application at https://dev.twitch.tv/console/apps');
    console.log('Only its Client ID is required. Never paste a client secret or OAuth token.');
    const ask = async (label, current) => (await rl.question(label + ' [' + current + ']: ')).trim() || current;
    config = normalizeConfig({
      ...prior,
      clientId: await ask('Public Client ID', prior.clientId),
      channel: await ask('Channel login (blank = authenticated account)', prior.channel),
      role: await ask('Allowed role: everyone/subscribers/moderators/broadcaster', prior.role),
      language: await ask('Chat language: en/de', prior.language)
    });
  } finally { rl.close(); }
  const api = new Twitch(config.clientId);
  await api.authorize();
  const identity = await api.validate();
  const channel = config.channel || identity.login;
  await api.getUser(channel);
  await saveJson(configPath, config);
  console.log('Authorized as ' + identity.login + ' for #' + channel);
  console.log('Settings: ' + configPath);
  console.log('Run: node src/index.js run');
}
async function run() {
  const saved = await readJson(configPath);
  if (!saved) throw new Error('No configuration. Run node src/index.js setup first.');
  const config = normalizeConfig(saved);
  const api = new Twitch(config.clientId);
  await api.load();
  const identity = await api.validate();
  const channel = await api.getUser(config.channel || identity.login);
  const bot = new ClipBot(api, config, channel.id, identity.user_id);
  let hourly;
  let stopped = false;
  const shutdown = (error) => {
    if (stopped) return;
    stopped = true;
    clearInterval(hourly);
    eventSub.stop();
    if (error) { console.error('[FR4GMENT] ' + error.message); process.exitCode = 1; }
    else console.log('\nFR4GMENT // Offline');
  };
  const eventSub = new EventSub({
    subscribe: sessionId => api.subscribe(sessionId, channel.id, identity.user_id),
    onEvent: event => bot.handle(event),
    onFatal: shutdown
  });
  hourly = setInterval(async () => {
    try {
      const current = await api.validate();
      if (current.user_id !== identity.user_id) shutdown(new Error('Authenticated user changed. Restart FR4GMENT.'));
    } catch (e) { shutdown(e); }
  }, 3600000);
  process.once('SIGINT', () => shutdown());
  process.once('SIGTERM', () => shutdown());
  console.log('FR4GMENT v0.1.0 // #' + channel.login + ' // ' + config.command + ' // ' + config.role);
  console.log('Signed in as ' + identity.login + '. Local data: ' + dataDir);
  eventSub.start();
}
try {
  if (Number(process.versions.node.split('.')[0]) < 22) throw new Error('Node.js 22.15+ is required.');
  if (action === 'setup') await setup();
  else if (action === 'run') await run();
  else if (action === 'logout') {
    await rm(tokenPath, { force: true });
    console.log('Local login removed. To revoke access, use https://www.twitch.tv/settings/connections');
  } else if (action === 'config-path') console.log(configPath);
  else if (['--help', '-h', 'help'].includes(action)) console.log('Usage: node src/index.js [setup|run|logout|config-path]');
  else throw new Error('Unknown command. Use --help.');
} catch (error) {
  console.error('[FR4GMENT] ' + error.message);
  process.exitCode = 1;
}
