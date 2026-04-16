import fs from 'node:fs';
import path from 'node:path';
import { ulid, ulidFromDate } from './ulid.js';
import { atomicWrite } from './fs.js';
import { channelDir } from './workspace.js';
import type { Message, Sender } from '../types.js';

// ─── Parse mentions from content ─────────────────────────────────────────────

function parseMentions(content: string): string[] {
  const found = content.match(/@[\w-]+/g) ?? [];
  return [...new Set(found)];
}

// ─── Create ───────────────────────────────────────────────────────────────────

export interface CreateMessageOpts {
  flockDir: string;
  channel: string;
  sender: Sender;
  content: string;
  threadRoot?: string | null;
  tags?: string[];
  metadata?: Record<string, unknown>;
}

export async function createMessage(opts: CreateMessageOpts): Promise<Message> {
  const id = ulid();
  const msg: Message = {
    id,
    channel: opts.channel,
    sender: opts.sender,
    content: opts.content,
    timestamp: new Date().toISOString(),
    thread_root: opts.threadRoot ?? null,
    mentions: parseMentions(opts.content),
    tags: opts.tags ?? [],
    metadata: opts.metadata ?? {},
  };

  const dir = channelDir(opts.flockDir, opts.channel);
  const filePath = path.join(dir, `${id}.json`);
  await atomicWrite(filePath, JSON.stringify(msg, null, 2) + '\n');
  return msg;
}

// ─── Read ─────────────────────────────────────────────────────────────────────

export interface ReadMessagesOpts {
  flockDir: string;
  channel: string;
  /** ULID or ISO timestamp lower bound (inclusive) */
  since?: string;
  limit?: number;
  /** If set, only return messages where thread_root equals this value */
  threadRoot?: string | null;
}

export function readMessages(opts: ReadMessagesOpts): Message[] {
  const dir = channelDir(opts.flockDir, opts.channel);
  if (!fs.existsSync(dir)) return [];

  let files = fs.readdirSync(dir)
    .filter(f => f.endsWith('.json') && f !== 'meta.json')
    .sort(); // ULID lexicographic = chronological

  if (opts.since) {
    const bound = normaliseSince(opts.since);
    files = files.filter(f => path.basename(f, '.json') >= bound);
  }

  const filterByThread = opts.threadRoot !== undefined;
  const messages: Message[] = [];

  for (const file of files) {
    try {
      const raw = fs.readFileSync(path.join(dir, file), 'utf8');
      const msg: Message = JSON.parse(raw);
      if (filterByThread && msg.thread_root !== opts.threadRoot) continue;
      messages.push(msg);
    } catch {
      // skip corrupt files
    }
    if (opts.limit && messages.length >= opts.limit) break;
  }

  return messages;
}

/**
 * Return root messages only (thread_root === null).
 */
export function readRootMessages(opts: Omit<ReadMessagesOpts, 'threadRoot'>): Message[] {
  return readMessages({ ...opts, threadRoot: null });
}

/**
 * Count replies for a given root ULID in a channel.
 */
export function countReplies(flockDir: string, channel: string, rootId: string): number {
  return readMessages({ flockDir, channel, threadRoot: rootId }).length;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * If `since` looks like an ISO timestamp, convert it to a ULID lower-bound.
 * Otherwise treat it as a ULID prefix directly.
 */
function normaliseSince(since: string): string {
  if (/[-TZ:]/.test(since)) {
    const ts = new Date(since);
    if (!isNaN(ts.getTime())) {
      return ulidFromDate(ts);
    }
  }
  return since;
}
