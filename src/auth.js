import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
export const WEEK = 7 * 24 * 60 * 60 * 1000;
export const hashToken = (token) => createHash('sha256').update(token).digest('hex');
export const newToken = () => randomBytes(32).toString('base64url');

export async function hashPassword(password) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await derive(password, salt, 64)).toString('hex')}`;
}

// Takes as long for an unknown user as for a wrong password.
export async function passwordMatches(password, stored) {
  const [salt, hash] = (stored ?? `${'0'.repeat(32)}:${'0'.repeat(128)}`).split(':').map((h) => Buffer.from(h, 'hex'));
  const same = timingSafeEqual(await derive(password, salt, 64), hash);
  return Boolean(stored) && same;
}

// Allows `max` failed tries per key in 15 minutes.
export function createLimiter(max = 8, windowMs = 15 * 60 * 1000) {
  const tries = new Map();
  return {
    blocked: (key) => { const t = tries.get(key); return Boolean(t && t.until > Date.now() && t.count >= max); },
    fail(key) {
      const now = Date.now();
      if (tries.size > 5000) for (const [k, t] of tries) if (t.until <= now) tries.delete(k);
      const t = tries.get(key);
      if (t && t.until > now) t.count++; else tries.set(key, { count: 1, until: now + windowMs });
    },
    clear: (key) => tries.delete(key),
  };
}
