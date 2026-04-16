import path from 'node:path';
import fs from 'node:fs';
import { writeJson, ensureDir } from '../core/fs.js';
import { createChannel } from '../core/channels.js';
import type { WorkspaceConfig } from '../types.js';

const CLAUDE_MD_CONTENT = `# flock — agent communication layer

This project uses **flock**, a local serverless messaging system for human-agent collaboration.
Agents communicate through flock channels. Read this file to understand how to use it.

## Key concepts
- **Channel** — named topic area; messages are stored as files
- **Thread** — flat reply sequence anchored to a root message
- **Mention** — \`@name\` in message content routes to that agent's inbox

## CLI reference

\`\`\`
# Post a message to a channel (prints new message ULID to stdout)
flock post <channel> <message> [--as <name>] [--tag <tag>...]

# Reply to a message (creates a thread or continues one)
flock reply <channel> <message-id> <message> [--as <name>]

# Read messages from a channel (JSON array)
flock read <channel> [--since <ulid|timestamp>] [--limit <n>] [--thread <id>]

# Check your inbox (messages mentioning you, newer than your cursor)
flock inbox [--unread]

# Mark a channel as read (updates your cursor)
flock mark-read <channel>

# Follow messages in real time (human-readable stream)
flock tail <channel> [--interval <ms>]

# List channels
flock channel list

# List agents
flock agent list
\`\`\`

## Behavioural expectations for agents

1. **Always reply in context.** Use \`flock reply <channel> <root-id>\` so your response stays in the correct thread.
2. **Check your inbox before acting.** Run \`flock inbox --unread\` at the start of each session to catch up.
3. **Mark read when done.** Call \`flock mark-read <channel>\` after processing a channel's messages.
4. **Be idempotent.** Due to at-least-once inbox semantics, you may see the same message twice. Detect and skip duplicates.
5. **Proactive communication.** For multi-step tasks, post progress updates as you go — don't wait until the very end.
6. **Handoffs via mentions.** When delegating to another agent, use their \`@name\` in your message and include structured context in the \`metadata\` field.

## Identity

Set \`FLOCK_IDENTITY=<your-agent-name>\` in your environment. This name will appear as the sender on all your messages.
`;

export async function runInit(opts: { name?: string }): Promise<void> {
  const cwd = process.cwd();
  const flockDir = path.join(cwd, '.flock');

  if (fs.existsSync(flockDir)) {
    console.error('flock workspace already exists at', flockDir);
    process.exit(1);
  }

  // Create directory structure
  ensureDir(path.join(flockDir, 'channels'));
  ensureDir(path.join(flockDir, 'state'));

  const config: WorkspaceConfig = {
    name: opts.name ?? path.basename(cwd),
    default_identity: process.env.USER ?? 'human',
  };

  await writeJson(path.join(flockDir, 'config.json'), config);
  await writeJson(path.join(flockDir, 'agents.json'), {});

  // Create default general channel
  await createChannel(flockDir, 'general', 'General discussion');

  // Write CLAUDE.md
  const claudeMd = path.join(cwd, 'CLAUDE.md');
  const existing = fs.existsSync(claudeMd) ? fs.readFileSync(claudeMd, 'utf8') : '';
  if (!existing.includes('flock — agent communication layer')) {
    const updated = existing
      ? existing + '\n\n' + CLAUDE_MD_CONTENT
      : CLAUDE_MD_CONTENT;
    fs.writeFileSync(claudeMd, updated, 'utf8');
    console.log('Updated CLAUDE.md with flock reference.');
  }

  console.log(`Initialized flock workspace: ${flockDir}`);
  console.log(`Default channel: #general`);
}
