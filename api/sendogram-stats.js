import { createHmac } from 'node:crypto';

const HASH_RE = /^[a-f0-9]{64}$/;
const LIVE_ORIGINS = new Set([
  'https://sendogram-app.vercel.app',
  'https://owpengram-client.vercel.app',
]);

async function query(sql, params = []) {
  const connection = process.env.SENDOGRAM_STATS_DATABASE_URL;
  if (!connection) throw new Error('Missing configuration');
  const host = new URL(connection).hostname;
  if (!host.endsWith('.neon.tech')) throw new Error('Invalid database host');
  const endpoint = 'https://' + host.replace(/^[^.]+\./, 'api.') + '/sql';
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Neon-Connection-String': connection,
      'Neon-Raw-Text-Output': 'true',
      'Neon-Array-Mode': 'true',
    },
    body: JSON.stringify({ query: sql, params }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error('Database query failed');
  return response.json();
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  try {
    if (req.method === 'GET') {
      const result = await query('SELECT count(*)::text AS total FROM public.connected_accounts');
      const totalUsers = Number(result.rows?.[0]?.[0]);
      if (!Number.isSafeInteger(totalUsers) || totalUsers < 0) throw new Error('Invalid count');
      return res.status(200).json({ totalUsers });
    }
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST');
      return res.status(405).json({ error: 'Method not allowed' });
    }
    // This is an opt-in client-reported statistic, not an authentication endpoint.
    // Same-origin checks protect ordinary browsers; they are not Telegram identity proof.
    const origin = req.headers.origin;
    if (process.env.VERCEL_ENV !== 'production' || !LIVE_ORIGINS.has(origin)
      || origin !== 'https://' + req.headers.host || req.headers['sec-fetch-site'] === 'cross-site') {
      return res.status(403).json({ error: 'Registration is available on the live app only' });
    }
    if (!String(req.headers['content-type'] || '').startsWith('application/json')) {
      return res.status(415).json({ error: 'Expected JSON' });
    }
    if (Number(req.headers['content-length'] || 0) > 512) {
      return res.status(413).json({ error: 'Request too large' });
    }
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    if (!body || typeof body !== 'object' || Object.keys(body).length !== 2
      || body.consent !== true || typeof body.accountHash !== 'string' || !HASH_RE.test(body.accountHash)) {
      return res.status(400).json({ error: 'Invalid registration' });
    }
    const key = process.env.SENDOGRAM_STATS_HMAC_KEY;
    if (!key || key.length < 32) throw new Error('Missing configuration');
    const hash = createHmac('sha256', key).update(body.accountHash).digest('hex');
    await query('INSERT INTO public.connected_accounts (account_hash) VALUES ($1) ON CONFLICT (account_hash) DO NOTHING', [hash]);
    return res.status(200).json({ ok: true });
  } catch {
    // Do not log account identifiers, request payloads or database credentials.
    return res.status(503).json({ error: 'Statistics temporarily unavailable' });
  }
}
