import { requireFlockDir } from '../core/workspace.js';
import { resolveIdentity } from '../core/identity.js';
import { createMessage } from '../core/messages.js';
import { channelExists } from '../core/channels.js';
import { getAgent } from '../core/agents.js';

export async function runPost(
  channel: string,
  content: string,
  opts: { as?: string; tag?: string[] }
): Promise<void> {
  const flockDir = requireFlockDir();

  if (!channelExists(flockDir, channel)) {
    console.error(`Channel "${channel}" does not exist. Create it with: flock channel create ${channel}`);
    process.exit(1);
  }

  const name = resolveIdentity(opts.as);
  const isAgent = !!getAgent(flockDir, name);
  const msg = await createMessage({
    flockDir,
    channel,
    sender: { name, type: isAgent ? 'agent' : 'human' },
    content,
    tags: opts.tag ?? [],
  });

  process.stdout.write(msg.id + '\n');
}
