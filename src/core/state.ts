import { readJson, writeJson } from './fs.js';
import { lastReadPath, sessionsPath } from './workspace.js';
import type { LastRead, Sessions } from '../types.js';

// ─── Last-read cursors ────────────────────────────────────────────────────────

export function getLastRead(flockDir: string, participant: string): LastRead {
  return readJson<LastRead>(lastReadPath(flockDir, participant)) ?? {};
}

export async function setLastRead(
  flockDir: string,
  participant: string,
  channel: string,
  messageId: string
): Promise<void> {
  const current = getLastRead(flockDir, participant);
  current[channel] = messageId;
  await writeJson(lastReadPath(flockDir, participant), current);
}

// ─── Agent sessions ───────────────────────────────────────────────────────────

export function getSessions(flockDir: string, agentName: string): Sessions {
  return readJson<Sessions>(sessionsPath(flockDir, agentName)) ?? {};
}

export async function setSessions(
  flockDir: string,
  agentName: string,
  sessions: Sessions
): Promise<void> {
  await writeJson(sessionsPath(flockDir, agentName), sessions);
}

/**
 * Persist a single session ID for a channel (or thread).
 * @param key  e.g. "general" or "general/01HXYZ..."
 */
export async function upsertSession(
  flockDir: string,
  agentName: string,
  key: string,
  sessionId: string
): Promise<void> {
  const sessions = getSessions(flockDir, agentName);
  sessions[key] = sessionId;
  await setSessions(flockDir, agentName, sessions);
}
