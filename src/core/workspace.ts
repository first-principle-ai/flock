import path from 'node:path';
import fs from 'node:fs';

/**
 * Walk up from `startDir` until we find a directory containing `.flock/`.
 * Returns the absolute path of the `.flock/` directory, or null if not found.
 */
export function findFlockDir(startDir: string = process.cwd()): string | null {
  let dir = path.resolve(startDir);
  while (true) {
    const candidate = path.join(dir, '.flock');
    if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
      return candidate;
    }
    const parent = path.dirname(dir);
    if (parent === dir) return null; // reached filesystem root
    dir = parent;
  }
}

/**
 * Like findFlockDir but throws if not found.
 */
export function requireFlockDir(startDir?: string): string {
  const d = findFlockDir(startDir);
  if (!d) {
    throw new Error(
      'No flock workspace found. Run `flock init` to create one.'
    );
  }
  return d;
}

// ─── Path helpers ─────────────────────────────────────────────────────────────

export function configPath(flockDir: string): string {
  return path.join(flockDir, 'config.json');
}

export function agentsPath(flockDir: string): string {
  return path.join(flockDir, 'agents.json');
}

export function channelsDir(flockDir: string): string {
  return path.join(flockDir, 'channels');
}

export function channelDir(flockDir: string, channel: string): string {
  return path.join(flockDir, 'channels', channel);
}

export function channelMetaPath(flockDir: string, channel: string): string {
  return path.join(channelDir(flockDir, channel), 'meta.json');
}

export function stateDir(flockDir: string, participant: string): string {
  return path.join(flockDir, 'state', participant);
}

export function lastReadPath(flockDir: string, participant: string): string {
  return path.join(stateDir(flockDir, participant), 'last-read.json');
}

export function sessionsPath(flockDir: string, participant: string): string {
  return path.join(stateDir(flockDir, participant), 'sessions.json');
}
