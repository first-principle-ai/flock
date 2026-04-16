import chalk from 'chalk';
import { requireFlockDir } from '../core/workspace.js';
import { createChannel, listChannels, getChannelMeta } from '../core/channels.js';

export async function runChannelCreate(
  name: string,
  opts: { desc?: string }
): Promise<void> {
  const flockDir = requireFlockDir();
  await createChannel(flockDir, name, opts.desc ?? '');
  console.log(`Created channel ${chalk.cyan('#' + name)}`);
}

export function runChannelList(): void {
  const flockDir = requireFlockDir();
  const channels = listChannels(flockDir);
  if (channels.length === 0) {
    console.log('No channels. Create one with: flock channel create <name>');
    return;
  }
  for (const ch of channels) {
    const meta = getChannelMeta(flockDir, ch);
    const desc = meta?.description ? chalk.gray('  ' + meta.description) : '';
    console.log(chalk.cyan('#' + ch) + desc);
  }
}
