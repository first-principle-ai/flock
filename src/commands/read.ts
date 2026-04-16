import { requireFlockDir } from '../core/workspace.js';
import { readMessages } from '../core/messages.js';
import { channelExists } from '../core/channels.js';

export function runRead(
  channel: string,
  opts: { since?: string; limit?: string; thread?: string }
): void {
  const flockDir = requireFlockDir();

  if (!channelExists(flockDir, channel)) {
    console.error(`Channel "${channel}" does not exist.`);
    process.exit(1);
  }

  const messages = readMessages({
    flockDir,
    channel,
    since: opts.since,
    limit: opts.limit ? parseInt(opts.limit, 10) : undefined,
    threadRoot: opts.thread ?? undefined,
  });

  process.stdout.write(JSON.stringify(messages, null, 2) + '\n');
}
