import { requireFlockDir } from '../core/workspace.js';
import { listChannels } from '../core/channels.js';
import { readMessages } from '../core/messages.js';
import { getLastRead } from '../core/state.js';
import { resolveIdentity } from '../core/identity.js';
import type { Message } from '../types.js';

export function runInbox(opts: { unread?: boolean; as?: string }): void {
  const flockDir = requireFlockDir();
  const participant = resolveIdentity(opts.as);
  const channels = listChannels(flockDir);
  const cursors = getLastRead(flockDir, participant);

  const results: Message[] = [];

  for (const ch of channels) {
    const since = opts.unread ? cursors[ch] : undefined;
    const msgs = readMessages({ flockDir, channel: ch, since });

    for (const msg of msgs) {
      // Skip the cursor message itself (we want strictly newer)
      if (since && msg.id === since) continue;
      // Include if: mentions this participant, OR channel is subscribed
      const mentioned = msg.mentions.includes('@' + participant);
      if (mentioned) {
        results.push(msg);
      }
    }
  }

  // Sort by timestamp (ULID ordering == timestamp ordering)
  results.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

  process.stdout.write(JSON.stringify(results, null, 2) + '\n');
}
