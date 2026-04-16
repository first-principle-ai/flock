import os from 'node:os';
import { readJson } from './fs.js';
import { findFlockDir, configPath } from './workspace.js';
import type { WorkspaceConfig } from '../types.js';

/**
 * Resolve the active identity using priority order:
 *   1. explicit `--as` value
 *   2. FLOCK_IDENTITY env var
 *   3. default_identity in .flock/config.json
 *   4. OS username
 */
export function resolveIdentity(asFlag?: string): string {
  if (asFlag) return asFlag;
  if (process.env.FLOCK_IDENTITY) return process.env.FLOCK_IDENTITY;

  const flockDir = findFlockDir();
  if (flockDir) {
    const cfg = readJson<WorkspaceConfig>(configPath(flockDir));
    if (cfg?.default_identity) return cfg.default_identity;
  }

  return os.userInfo().username;
}
