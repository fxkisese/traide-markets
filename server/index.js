// The Traide Markets server: a normal, long-running Node process.
//   npm run dev:api  -> node --watch server/index.js --dev : API only, on 127.0.0.1 (Vite proxies /api here)
//   npm start        -> node server/index.js               : API + the built app in dist/
// Settings come from the environment or .env.local / .env (see .env.example).
import path from 'node:path';
import { ROOT, loadEnv, requireDatabaseUrl } from './env.js';
import { createPool, queryFn } from './db.js';
import { createApi } from './core.js';
import { createAppServer } from './app.js';

loadEnv();
const dev = process.argv.includes('--dev');
const pool = createPool(requireDatabaseUrl());
// Production defaults to HTTPS behaviour (Secure cookies + HSTS). Set USE_HTTPS=false only while
// testing over plain http on a server address; browsers drop Secure cookies there, so sign-in fails.
const https = dev ? false : process.env.USE_HTTPS !== 'false';

const handle = createApi({
  db: queryFn(pool),
  adminEmails: (process.env.ADMIN_EMAILS || '').split(','),
  secureCookies: https,
  googleClientId: process.env.GOOGLE_CLIENT_ID || null,
  market: { apiKey: process.env.EODHD_API_KEY, pythKey: process.env.PYTH_API_KEY, twelveKey: process.env.TWELVEDATA_API_KEY || null, finnhubKey: process.env.FINNHUB_API_KEY || null, liveSeconds: process.env.MARKET_LIVE_SECONDS },
  ai: { anthropicKey: process.env.ANTHROPIC_API_KEY || null, gatewayUrl: process.env.NEON_AI_GATEWAY_BASE_URL || null, gatewayToken: process.env.NEON_AI_GATEWAY_TOKEN || null, model: process.env.BRIEFING_MODEL || null },
});

const server = createAppServer({ handle, distDir: dev ? null : path.join(ROOT, 'dist'), https });
const port = Number(process.env.PORT) || 8787;
const host = process.env.HOST || (dev ? '127.0.0.1' : '0.0.0.0');
server.listen(port, host, () => {
  console.log(dev ? `API on http://localhost:${port} (open the app at http://localhost:5173)` : `Traide Markets on http://${host}:${port}`);
  if (!process.env.ADMIN_EMAILS) console.log('Note: ADMIN_EMAILS is not set, so nobody gets the admin role.');
  if (!process.env.EODHD_API_KEY) console.log('Note: EODHD_API_KEY is not set, so Nairobi prices and daily charts are unavailable.');
  if (!process.env.GOOGLE_CLIENT_ID) console.log('Note: GOOGLE_CLIENT_ID is not set, so the Sign in with Google button is hidden.');
  if (!process.env.FINNHUB_API_KEY) console.log('Note: FINNHUB_API_KEY is not set, so news comes from RSS feeds only, the calendar from Forex Factory (no actual values), and US stock prices are not real-time.');
  if (!process.env.PYTH_API_KEY && !process.env.TWELVEDATA_API_KEY) console.log('Note: neither PYTH_API_KEY nor TWELVEDATA_API_KEY is set, so forex, gold and oil prices are delayed (EODHD). Crypto is real-time without a key.');
});

const shutdown = () => server.close(() => pool.end().finally(() => process.exit(0)));
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
