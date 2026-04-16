import fs from 'node:fs';
import path from 'node:path';
import { requireFlockDir } from '../core/workspace.js';
import { setLastRead } from '../core/state.js';
import { resolveIdentity } from '../core/identity.js';
import { channelDir } from '../core/workspace.js';
import { channelExists } from '../core/channels.js';

export async function runMarkRead(
  channel: string,
  opts: { as?: string }
): Promise<void> {
  const flockDir = requireFlockDir();
  const participant = resolveIdentity(opts.as);

  if (!channelExists(flockDir, channel)) {
    console.error(`Channel "${channel}" does not exist.`);
    process.exit(1);
  }

  const dir = channelDir(flockDir, channel);
  const files = fs.readdirSync(dir)
    .filter(f => f.endsWith('.json') && f !== 'meta.json')
    .sort();

  if (files.length === 0) {
    console.log(`No messages in #${channel}.`);
    return;
  }

  const lastFile = files[files.length - 1];
  const lastId = path.basename(lastFile, '.json');
  await setLastRead(flockDir, participant, channel, lastId);
  console.log(`Marked #${channel} as read (cursor: ${lastId})`);
}
