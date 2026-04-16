import { requireFlockDir } from '../core/workspace.js';
import { resolveIdentity } from '../core/identity.js';
import { createMessage, readMessages } from '../core/messages.js';
import { channelExists } from '../core/channels.js';
import { getAgent } from '../core/agents.js';

export async function runReply(
  channel: string,
  messageId: string,
  content: string,
  opts: { as?: string }
): Promise<void> {
  const flockDir = requireFlockDir();

  if (!channelExists(flockDir, channel)) {
    console.error(`Channel "${channel}" does not exist.`);
    process.exit(1);
  }

  // Validate that the referenced message exists
  const msgs = readMessages({ flockDir, channel });
  const root = msgs.find(m => m.id === messageId || m.thread_root === null && m.id === messageId);
  if (!root) {
    // Check if messageId is itself a reply — reply anchors to its root
    const reply = msgs.find(m => m.id === messageId);
    if (!reply) {
      console.error(`Message "${messageId}" not found in #${channel}.`);
      process.exit(1);
    }
    // If replying to a reply, anchor to its thread_root (flat threading)
    const effectiveRoot = reply.thread_root ?? reply.id;
    return doReply(flockDir, channel, effectiveRoot, content, opts.as);
  }

  // messageId is a root message
  const effectiveRoot = root.thread_root ?? root.id;
  return doReply(flockDir, channel, effectiveRoot, content, opts.as);
}

async function doReply(
  flockDir: string,
  channel: string,
  threadRoot: string,
  content: string,
  asFlag?: string
): Promise<void> {
  const name = resolveIdentity(asFlag);
  const isAgent = !!getAgent(flockDir, name);
  const msg = await createMessage({
    flockDir,
    channel,
    sender: { name, type: isAgent ? 'agent' : 'human' },
    content,
    threadRoot,
  });
  process.stdout.write(msg.id + '\n');
}
