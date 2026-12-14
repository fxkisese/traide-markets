// Local API server for development: npm run dev:api (reads DATABASE_URL from .env).
// Vite forwards /api requests here (see vite.config.js).
import { createServer } from 'node:http';
import { neon } from '@neondatabase/serverless';
import { createApi } from './core.js';

if (!process.env.DATABASE_URL) { console.error('Set DATABASE_URL in .env first.'); process.exit(1); }
const sql = neon(process.env.DATABASE_URL);
const handle = createApi({
  db: (text, params) => sql.query(text, params),
  adminEmails: (process.env.ADMIN_EMAILS || '').split(','),
  secureCookies: false,
});

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  let body = '';
  for await (const chunk of req) body += chunk;
  const out = await handle({
    method: req.method,
    path: url.pathname.replace(/^\/api\/?/, ''),
    query: Object.fromEntries(url.searchParams),
    headers: req.headers,
    body,
  });
  res.writeHead(out.status, { 'Content-Type': 'application/json', ...(out.headers || {}) });
  res.end(JSON.stringify(out.body));
}).listen(8787, () => console.log('API on http://localhost:8787'));
