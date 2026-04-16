/**
 * ULID — Universally Unique Lexicographically Sortable Identifier
 * 48-bit millisecond timestamp + 80-bit cryptographic randomness
 * Encoded in Crockford Base32 (10 + 16 = 26 chars)
 */

const ENCODING = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ENCODING_LEN = ENCODING.length;
const TIME_LEN = 10;
const RANDOM_LEN = 16;

function encodeTime(now: number, len: number): string {
  let str = '';
  for (let i = len - 1; i >= 0; i--) {
    str = ENCODING[now % ENCODING_LEN] + str;
    now = Math.floor(now / ENCODING_LEN);
  }
  return str;
}

function encodeRandom(len: number): string {
  let str = '';
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  for (let i = 0; i < len; i++) {
    str += ENCODING[bytes[i] % ENCODING_LEN];
  }
  return str;
}

export function ulid(): string {
  const now = Date.now();
  return encodeTime(now, TIME_LEN) + encodeRandom(RANDOM_LEN);
}

/**
 * Extract the timestamp from a ULID string.
 */
export function ulidToDate(id: string): Date {
  let t = 0;
  for (let i = 0; i < TIME_LEN; i++) {
    t = t * ENCODING_LEN + ENCODING.indexOf(id[i]);
  }
  return new Date(t);
}

/**
 * Produce a ULID-like string from an ISO 8601 timestamp,
 * with zero random bits. Useful as a `--since` lower bound.
 */
export function ulidFromDate(ts: Date): string {
  return encodeTime(ts.getTime(), TIME_LEN) + '0'.repeat(RANDOM_LEN);
}
