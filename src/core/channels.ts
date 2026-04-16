import fs from 'node:fs';
import path from 'node:path';
import { writeJson, readJson, ensureDir } from './fs.js';
import { channelDir, channelMetaPath, channelsDir } from './workspace.js';
import type { ChannelMeta } from '../types.js';

export async function createChannel(
  flockDir: string,
  name: string,
  description = ''
): Promise<void> {
  const dir = channelDir(flockDir, name);
  ensureDir(dir);

  const meta: ChannelMeta = {
    name,
    description,
    created_at: new Date().toISOString(),
  };
  await writeJson(channelMetaPath(flockDir, name), meta);
}

export function listChannels(flockDir: string): string[] {
  const dir = channelsDir(flockDir);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => {
    const full = path.join(dir, f);
    return fs.statSync(full).isDirectory();
  }).sort();
}

export function channelExists(flockDir: string, name: string): boolean {
  return fs.existsSync(channelDir(flockDir, name));
}

export function getChannelMeta(flockDir: string, name: string): ChannelMeta | null {
  return readJson<ChannelMeta>(channelMetaPath(flockDir, name));
}
