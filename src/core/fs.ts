import fs from 'node:fs';
import path from 'node:path';

/**
 * Atomically write `content` to `filePath` using a sibling `.tmp` file
 * and POSIX `rename()`.
 */
export async function atomicWrite(filePath: string, content: string): Promise<void> {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, content, 'utf8');
  fs.renameSync(tmp, filePath);
}

/**
 * Read and JSON-parse a file. Returns `null` if the file does not exist.
 */
export function readJson<T>(filePath: string): T | null {
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/**
 * Write a value as pretty-printed JSON (atomic).
 */
export async function writeJson(filePath: string, value: unknown): Promise<void> {
  await atomicWrite(filePath, JSON.stringify(value, null, 2) + '\n');
}

/**
 * Ensure a directory exists.
 */
export function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true });
}
