import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';

const CONFIG_DIR = path.join(os.homedir(), '.v0-cli');
const CONFIG_FILE = path.join(CONFIG_DIR, 'config.json');

async function ensureConfigDir() {
  await fs.mkdir(CONFIG_DIR, { recursive: true });
}

export async function readConfig() {
  try {
    const raw = await fs.readFile(CONFIG_FILE, 'utf-8');
    return JSON.parse(raw);
  } catch (error) {
    if (error.code === 'ENOENT') {
      return {};
    }
    throw error;
  }
}

export async function writeConfig(data) {
  await ensureConfigDir();
  await fs.writeFile(CONFIG_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

export async function setApiKey(apiKey) {
  const config = await readConfig();
  config.apiKey = apiKey;
  await writeConfig(config);
}

export async function getApiKey() {
  const config = await readConfig();
  return config.apiKey;
}

export async function requireApiKey() {
  const apiKey = await getApiKey();
  if (!apiKey) {
    throw new Error(
      'No v0 API key found. Run `v0-cli login` to save your credentials.',
    );
  }
  return apiKey;
}

export async function setLastChatId(chatId) {
  const config = await readConfig();
  config.lastChatId = chatId;
  await writeConfig(config);
}

export async function getLastChatId() {
  const config = await readConfig();
  return config.lastChatId;
}
