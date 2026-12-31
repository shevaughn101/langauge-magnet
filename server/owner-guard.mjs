import crypto from 'node:crypto';

export const OWNER_COOKIE_NAME = 'owner_session';

/**
 * Parses a Cookie header string into a key-value map.
 */
export function parseCookies(cookieHeader) {
  const result = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) result[key] = decodeURIComponent(val);
  }
  return result;
}

/**
 * Constant-time string comparison to avoid timing side channels.
 */
export function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Returns true when OWNER_ONLY_LOCK is explicitly enabled via env.
 */
export function isOwnerLockEnabled(env = process.env) {
  return String(env.OWNER_ONLY_LOCK || '').toLowerCase() === 'true';
}

/**
 * Creates an HMAC-SHA256 signed owner session token with an expiration timestamp.
 */
export function createOwnerSessionToken(secret, ttlMs = 1000 * 60 * 60 * 24 * 7, nowMs = Date.now()) {
  if (!secret || secret.length < 16) {
    throw new Error('OWNER_SESSION_SECRET must be at least 16 characters long');
  }
  const expiresAt = String(nowMs + ttlMs);
  const payload = `owner.${expiresAt}`;
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

/**
 * Verifies an owner session token signature and expiration.
 */
export function verifyOwnerSessionToken(token, secret, nowMs = Date.now()) {
  if (!token || !secret || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'owner') return false;
  const expiresAt = Number(parts[1]);
  if (!Number.isFinite(expiresAt) || expiresAt <= nowMs) return false;
  const payload = `${parts[0]}.${parts[1]}`;
  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  return safeEqual(parts[2], expectedSig);
}

/**
 * Evaluates whether a request is allowed under the optional OWNER_ONLY_LOCK gate.
 * Fails closed when OWNER_ONLY_LOCK=true and required server secrets are missing.
 */
export function evaluateOwnerAccess({ cookieHeader = '', env = process.env, nowMs = Date.now() } = {}) {
  if (!isOwnerLockEnabled(env)) {
    return { allowed: true, locked: false, reason: 'lock_disabled' };
  }

  const accessKey = env.OWNER_ACCESS_KEY;
  const sessionSecret = env.OWNER_SESSION_SECRET;
  if (!accessKey || !sessionSecret || sessionSecret.length < 16) {
    return { allowed: false, locked: true, reason: 'misconfigured_fail_closed' };
  }

  const cookies = parseCookies(cookieHeader);
  const token = cookies[OWNER_COOKIE_NAME];
  if (verifyOwnerSessionToken(token, sessionSecret, nowMs)) {
    return { allowed: true, locked: true, reason: 'valid_session' };
  }

  return { allowed: false, locked: true, reason: 'auth_required' };
}
