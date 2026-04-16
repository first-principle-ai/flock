import { requireFlockDir } from '../core/workspace.js';
import { listChannels } from '../core/channels.js';
import { readMessages } from '../core/messages.js';

export function runParticipants(): void {
  const flockDir = requireFlockDir();
  const channels = listChannels(flockDir);
  const seen = new Map<string, { name: string; type: string }>();

  for (const ch of channels) {
    const msgs = readMessages({ flockDir, channel: ch });
    for (const msg of msgs) {
      if (!seen.has(msg.sender.name)) {
        seen.set(msg.sender.name, msg.sender);
      }
    }
  }

  const participants = [...seen.values()].sort((a, b) =>
    a.name.localeCompare(b.name)
  );

  process.stdout.write(JSON.stringify(participants, null, 2) + '\n');
}
