import crypto from 'node:crypto';
import type { Request, Response } from 'express';

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPasswordScrypt(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hashHex] = parts;
  if (!salt || !hashHex || hashHex.length !== 128) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(hashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

/**
 * Verifies a user account password against either a modern scrypt hash
 * or a legacy SHA-256 hash (signaling transparent upgrade on success).
 */
export function verifyUserPassword(
  rawPassword: string,
  storedHash: unknown
): { valid: boolean; needsUpgrade: boolean } {
  if (typeof storedHash !== 'string' || !storedHash) {
    return { valid: false, needsUpgrade: false };
  }
  if (storedHash.startsWith('scrypt$')) {
    return {
      valid: verifyPasswordScrypt(rawPassword, storedHash),
      needsUpgrade: false,
    };
  }
  if (/^[a-f0-9]{64}$/i.test(storedHash)) {
    const candidate = sha256Hex(rawPassword);
    const valid = timingSafeStringEqual(candidate.toLowerCase(), storedHash.toLowerCase());
    return { valid, needsUpgrade: valid };
  }
  return { valid: false, needsUpgrade: false };
}

const TRUSTED_FRONTEND_PROXY_HOSTS = new Set([
  'dmxclub.site',
  'www.dmxclub.site',
]);

export function verifySameOriginOrCustomHeader(req: Request): boolean {
  const customHeader = String(req.headers['x-requested-with'] || '').trim();
  if (customHeader.length > 0) return true;

  const origin = String(req.headers.origin || '').trim();
  if (!origin) return false;

  const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase();

  try {
    const parsedOrigin = new URL(origin);
    const originHost = parsedOrigin.host.toLowerCase();
    const originHostname = parsedOrigin.hostname.toLowerCase();
    if (expectedHost && originHost === expectedHost) {
      return true;
    }
    if (
      parsedOrigin.protocol === 'https:' &&
      (TRUSTED_FRONTEND_PROXY_HOSTS.has(originHostname) ||
        originHostname.endsWith('.pages.dev') ||
        originHostname.endsWith('.workers.dev'))
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function setStrictNoCacheHeaders(res: Response): void {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
}
