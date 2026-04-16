import chalk from 'chalk';
import { requireFlockDir } from '../core/workspace.js';
import {
  createAgent,
  listAgents,
  getAgent,
  loadAgentRegistry,
} from '../core/agents.js';
import { listChannels, channelExists } from '../core/channels.js';
import { runInbox } from './inbox.js';
import { runMarkRead } from './markRead.js';
import { readMessages } from '../core/messages.js';
import { getLastRead } from '../core/state.js';
import { invokeAgent } from './dispatch.js';
import type { Message } from '../types.js';

// ─── agent create ─────────────────────────────────────────────────────────────

export async function runAgentCreate(
  name: string,
  opts: { prompt?: string; cmd?: string; channel?: string[] }
): Promise<void> {
  const flockDir = requireFlockDir();

  if (!opts.prompt && !opts.cmd) {
    console.error('Either --prompt or --cmd is required.');
    process.exit(1);
  }

  await createAgent(flockDir, name, {
    ...(opts.prompt ? { prompt: opts.prompt } : {}),
    ...(opts.cmd ? { cmd: opts.cmd } : {}),
    ...(opts.channel?.length ? { channels: opts.channel } : {}),
  });

  console.log(`Agent ${chalk.cyan(name)} created.`);
}

// ─── agent list ──────────────────────────────────────────────────────────────

export function runAgentList(): void {
  const flockDir = requireFlockDir();
  const registry = loadAgentRegistry(flockDir);
  const names = Object.keys(registry).sort();

  if (names.length === 0) {
    console.log('No agents registered. Use: flock agent create <name> --prompt "..."');
    return;
  }

  for (const name of names) {
    const def = registry[name];
    const kind = def.cmd ? chalk.yellow('cmd') : chalk.green('claude');
    const channels = def.channels?.length
      ? chalk.gray(' [' + def.channels.join(', ') + ']')
      : '';
    console.log(`${chalk.cyan(name)} ${kind}${channels}`);
  }
}

// ─── agent run ───────────────────────────────────────────────────────────────

export async function runAgentRun(
  agentName: string,
  opts: { interval?: string }
): Promise<void> {
  const flockDir = requireFlockDir();
  const intervalMs = opts.interval ? parseInt(opts.interval, 10) : 2000;

  const agent = getAgent(flockDir, agentName);
  if (!agent) {
    console.error(`Agent "${agentName}" not found. Use: flock agent create ${agentName} --prompt "..."`);
    process.exit(1);
  }

  console.log(chalk.cyan(`[flock] Starting agent ${agentName} (polling every ${intervalMs}ms)`));

  let running = false;

  const poll = async () => {
    if (running) return;
    running = true;

    try {
      const triggers = collectTriggers(flockDir, agentName, agent.channels);

      for (const msg of triggers) {
        console.log(
          chalk.gray(`[flock] Dispatching to ${agentName}: ${msg.id} in #${msg.channel}`)
        );
        await invokeAgent(flockDir, agentName, agent, msg);

        // Mark channel (or thread's channel) as read
        await runMarkRead(msg.channel, { as: agentName });
      }
    } catch (err) {
      console.error(chalk.red('[flock] Poll error:'), err);
    } finally {
      running = false;
    }
  };

  // Immediate first poll
  await poll();
  const timer = setInterval(poll, intervalMs);

  process.on('SIGINT', () => {
    clearInterval(timer);
    console.log(chalk.cyan(`\n[flock] Agent ${agentName} stopped.`));
    process.exit(0);
  });
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Collect messages that should trigger the agent:
 * - Messages mentioning @agentName newer than the agent's cursor
 * - Messages in the agent's subscribed channels newer than the cursor
 */
function collectTriggers(
  flockDir: string,
  agentName: string,
  subscribedChannels: string[] = []
): Message[] {
  const channels = listChannels(flockDir);
  const cursors = getLastRead(flockDir, agentName);
  const results: Message[] = [];

  for (const ch of channels) {
    const since = cursors[ch];
    const msgs = readMessages({ flockDir, channel: ch, since });

    for (const msg of msgs) {
      if (since && msg.id <= since) continue;
      // Don't react to own messages
      if (msg.sender.name === agentName) continue;

      const mentioned = msg.mentions.includes('@' + agentName);
      const subscribed = subscribedChannels.includes(ch);

      if (mentioned || subscribed) {
        results.push(msg);
      }
    }
  }

  // Chronological order
  results.sort((a, b) => (a.id < b.id ? -1 : 1));
  return results;
}
