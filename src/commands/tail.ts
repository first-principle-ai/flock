import { requireFlockDir } from '../core/workspace.js';
import { readMessages } from '../core/messages.js';
import { channelExists } from '../core/channels.js';
import type { Message } from '../types.js';

function formatMessage(msg: Message): string {
  const d = new Date(msg.timestamp);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  const prefix = msg.thread_root ? '  ↳' : '';
  return `[${hh}:${mm}:${ss}]${prefix} ${msg.sender.name}: ${msg.content}`;
}

export async function runTail(
  channel: string,
  opts: { interval?: string }
): Promise<void> {
  const flockDir = requireFlockDir();
  const intervalMs = opts.interval ? parseInt(opts.interval, 10) : 1000;

  if (!channelExists(flockDir, channel)) {
    console.error(`Channel "${channel}" does not exist.`);
    process.exit(1);
  }

  let lastId: string | undefined;

  // Print existing messages
  const initial = readMessages({ flockDir, channel });
  for (const msg of initial) {
    console.log(formatMessage(msg));
    lastId = msg.id;
  }

  // Poll for new messages
  const timer = setInterval(() => {
    const newMsgs = readMessages({
      flockDir,
      channel,
      since: lastId ?? undefined,
    }).filter(m => m.id !== lastId);

    for (const msg of newMsgs) {
      console.log(formatMessage(msg));
      lastId = msg.id;
    }
  }, intervalMs);

  process.on('SIGINT', () => {
    clearInterval(timer);
    process.exit(0);
  });
}
