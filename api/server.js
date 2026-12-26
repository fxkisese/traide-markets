// Vercel serverless function: every /api/* request is rewritten here (see vercel.json).
import { neon } from '@neondatabase/serverless';
import { createApi } from '../server/core.js';

let handle;
function getHandler() {
  if (!handle) {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
    const sql = neon(process.env.DATABASE_URL);
    handle = createApi({
      db: (text, params) => sql.query(text, params),
      adminEmails: (process.env.ADMIN_EMAILS || '').split(','),
      secureCookies: process.env.NODE_ENV !== 'development',
      googleClientId: process.env.GOOGLE_CLIENT_ID || null,
      market: { apiKey: process.env.EODHD_API_KEY, pythKey: process.env.PYTH_API_KEY, twelveKey: process.env.TWELVEDATA_API_KEY || null, finnhubKey: process.env.FINNHUB_API_KEY || null, liveSeconds: process.env.MARKET_LIVE_SECONDS },
      ai: { anthropicKey: process.env.ANTHROPIC_API_KEY || null, gatewayUrl: process.env.NEON_AI_GATEWAY_BASE_URL || null, gatewayToken: process.env.NEON_AI_GATEWAY_TOKEN || null, model: process.env.BRIEFING_MODEL || null },
    });
  }
  return handle;
}

export default async function handler(req, res) {
  let out;
  try {
    const { __path = '', ...query } = req.query || {};
    out = await getHandler()({
      method: req.method,
      path: Array.isArray(__path) ? __path.join('/') : __path,
      query,
      headers: req.headers,
      body: req.body,
    });
  } catch (e) {
    console.error('[api]', e);
    out = { status: 500, body: { error: 'Server is not configured.' } };
  }
  for (const [k, v] of Object.entries(out.headers || {})) res.setHeader(k, v);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.status(out.status).json(out.body);
}
