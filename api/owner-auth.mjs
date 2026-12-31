import {
  OWNER_COOKIE_NAME,
  createOwnerSessionToken,
  evaluateOwnerAccess,
  isOwnerLockEnabled,
  safeEqual,
} from '../server/owner-guard.mjs';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method === 'GET') {
    const status = evaluateOwnerAccess({ cookieHeader: req.headers.cookie || '' });
    return res.status(status.reason === 'misconfigured_fail_closed' ? 503 : 200).json(status);
  }

  if (req.method === 'DELETE') {
    res.setHeader(
      'Set-Cookie',
      `${OWNER_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Secure; Max-Age=0`,
    );
    return res.status(200).json({ ok: true });
  }

  if (req.method === 'POST') {
    if (!isOwnerLockEnabled(process.env)) {
      return res.status(200).json({ allowed: true, locked: false });
    }

    const expectedKey = process.env.OWNER_ACCESS_KEY;
    const sessionSecret = process.env.OWNER_SESSION_SECRET;
    if (!expectedKey || !sessionSecret || sessionSecret.length < 16) {
      return res.status(503).json({
        allowed: false,
        locked: true,
        error: 'Server owner lock is enabled but OWNER_ACCESS_KEY / OWNER_SESSION_SECRET is missing.',
      });
    }

    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        return res.status(400).json({ allowed: false, error: 'Invalid JSON body.' });
      }
    }

    const candidate = typeof body?.accessKey === 'string' ? body.accessKey : '';
    if (!safeEqual(candidate, expectedKey)) {
      return res.status(401).json({ allowed: false, locked: true, error: 'Invalid owner key.' });
    }

    const token = createOwnerSessionToken(sessionSecret);
    const maxAgeSeconds = 60 * 60 * 24 * 7;
    res.setHeader(
      'Set-Cookie',
      `${OWNER_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Secure; Max-Age=${maxAgeSeconds}`,
    );
    return res.status(200).json({ allowed: true, locked: true });
  }

  res.setHeader('Allow', 'GET, POST, DELETE');
  return res.status(405).json({ error: 'Method not allowed' });
}
