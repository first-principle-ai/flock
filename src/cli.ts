import { Command } from 'commander';
import { runInit } from './commands/init.js';
import { runChannelCreate, runChannelList } from './commands/channel.js';
import { runPost } from './commands/post.js';
import { runReply } from './commands/reply.js';
import { runRead } from './commands/read.js';
import { runTail } from './commands/tail.js';
import { runInbox } from './commands/inbox.js';
import { runMarkRead } from './commands/markRead.js';
import { runParticipants } from './commands/participants.js';
import { runDispatch } from './commands/dispatch.js';
import { runAgentCreate, runAgentList, runAgentRun } from './commands/agent.js';

export function buildCli(): Command {
  const program = new Command('flock');
  program
    .description('Local serverless messaging for human-agent collaboration')
    .version('0.1.0');

  // ── init ──────────────────────────────────────────────────────────────────
  program
    .command('init')
    .description('Initialize a flock workspace in the current directory')
    .option('--name <workspace-name>', 'Workspace name (defaults to directory name)')
    .action(async (opts: { name?: string }) => {
      await runInit(opts);
    });

  // ── channel ───────────────────────────────────────────────────────────────
  const channel = program.command('channel').description('Manage channels');

  channel
    .command('create <name>')
    .description('Create a new channel')
    .option('--desc <description>', 'Channel description')
    .action(async (name: string, opts: { desc?: string }) => {
      await runChannelCreate(name, opts);
    });

  channel
    .command('list')
    .description('List all channels')
    .action(() => runChannelList());

  // ── post ──────────────────────────────────────────────────────────────────
  program
    .command('post <channel> <message>')
    .description('Post a message to a channel (prints new message ID to stdout)')
    .option('--as <name>', 'Send as this identity')
    .option('--tag <tag...>', 'Add tags')
    .action(async (channel: string, message: string, opts: { as?: string; tag?: string[] }) => {
      await runPost(channel, message, opts);
    });

  // ── reply ─────────────────────────────────────────────────────────────────
  program
    .command('reply <channel> <message-id> <message>')
    .description('Reply to a message (prints new message ID to stdout)')
    .option('--as <name>', 'Send as this identity')
    .action(async (channel: string, messageId: string, message: string, opts: { as?: string }) => {
      await runReply(channel, messageId, message, opts);
    });

  // ── read ──────────────────────────────────────────────────────────────────
  program
    .command('read <channel>')
    .description('Read messages from a channel (JSON array)')
    .option('--since <ulid|timestamp>', 'Show messages after this point')
    .option('--limit <n>', 'Maximum number of messages')
    .option('--thread <id>', 'Filter to a specific thread')
    .action((channel: string, opts: { since?: string; limit?: string; thread?: string }) => {
      runRead(channel, opts);
    });

  // ── tail ──────────────────────────────────────────────────────────────────
  program
    .command('tail <channel>')
    .description('Stream messages in human-readable format')
    .option('--interval <ms>', 'Poll interval in milliseconds (default: 1000)')
    .action(async (channel: string, opts: { interval?: string }) => {
      await runTail(channel, opts);
    });

  // ── inbox ─────────────────────────────────────────────────────────────────
  program
    .command('inbox')
    .description('Show messages mentioning you (JSON array)')
    .option('--unread', 'Only show messages newer than your cursor')
    .option('--as <name>', 'Check inbox for this identity')
    .action((opts: { unread?: boolean; as?: string }) => {
      runInbox(opts);
    });

  // ── mark-read ─────────────────────────────────────────────────────────────
  program
    .command('mark-read <channel>')
    .description('Mark a channel as read (updates cursor to latest message)')
    .option('--as <name>', 'Update cursor for this identity')
    .action(async (channel: string, opts: { as?: string }) => {
      await runMarkRead(channel, opts);
    });

  // ── participants ──────────────────────────────────────────────────────────
  program
    .command('participants')
    .description('List all participants across all channels (JSON array)')
    .action(() => runParticipants());

  // ── dispatch ──────────────────────────────────────────────────────────────
  program
    .command('dispatch <agent> <channel> <message-id>')
    .description('Invoke an agent with a specific message')
    .action(async (agent: string, channel: string, messageId: string) => {
      await runDispatch(agent, channel, messageId);
    });

  // ── agent ─────────────────────────────────────────────────────────────────
  const agentCmd = program.command('agent').description('Manage agents');

  agentCmd
    .command('create <name>')
    .description('Register a new agent')
    .option('--prompt <system-prompt>', 'System prompt (use Claude Code runner)')
    .option('--cmd <executable>', 'Custom command to invoke')
    .option('--channel <channel...>', 'Channels this agent monitors proactively')
    .action(async (name: string, opts: { prompt?: string; cmd?: string; channel?: string[] }) => {
      await runAgentCreate(name, opts);
    });

  agentCmd
    .command('list')
    .description('List registered agents')
    .action(() => runAgentList());

  agentCmd
    .command('run <name>')
    .description('Run an agent (polling loop)')
    .option('--interval <ms>', 'Poll interval in milliseconds (default: 2000)')
    .action(async (name: string, opts: { interval?: string }) => {
      await runAgentRun(name, opts);
    });

  return program;
}
