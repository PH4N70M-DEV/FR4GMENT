import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const dataDir = join(process.env.LOCALAPPDATA || process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'FR4GMENT');
export const configPath = join(dataDir, 'config.json');
export const tokenPath = join(dataDir, 'tokens.json');
export const historyPath = join(dataDir, 'clips.jsonl');
export const defaults = {
  clientId: '', channel: '', command: '!clip', role: 'everyone',
  globalCooldownSeconds: 30, userCooldownSeconds: 90, hasDelay: false, language: 'en'
};
export async function readJson(path) {
  try { return JSON.parse(await readFile(path, 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}
export async function saveJson(path, value) {
  await mkdir(dataDir, { recursive: true, mode: 0o700 });
  const temp = path + '.tmp';
  await writeFile(temp, JSON.stringify(value, null, 2) + '\n', { mode: 0o600 });
  await rename(temp, path);
}
export function normalizeConfig(input) {
  const c = { ...defaults, ...input };
  if (typeof c.clientId !== 'string' || !/^[a-zA-Z0-9]{10,100}$/.test(c.clientId))
    throw new Error('Set a valid public Twitch Client ID using the setup command.');
  if (typeof c.channel !== 'string' || (c.channel && !/^[a-zA-Z0-9_]{1,25}$/.test(c.channel)))
    throw new Error('Channel must be a Twitch login, not a URL.');
  if (typeof c.command !== 'string' || !/^![a-zA-Z0-9_-]{1,32}$/.test(c.command))
    throw new Error('Invalid command. Example: !clip');
  if (!['everyone', 'subscribers', 'moderators', 'broadcaster'].includes(c.role))
    throw new Error('Invalid role.');
  for (const key of ['globalCooldownSeconds', 'userCooldownSeconds']) {
    if (!Number.isInteger(c[key]) || c[key] < 0 || c[key] > 86400) throw new Error('Invalid cooldown: ' + key);
  }
  if (typeof c.hasDelay !== 'boolean') throw new Error('hasDelay must be true or false.');
  if (!['en', 'de'].includes(c.language)) throw new Error('Language must be en or de.');
  c.channel = c.channel.toLowerCase();
  c.command = c.command.toLowerCase();
  return c;
}
