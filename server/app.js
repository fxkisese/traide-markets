// Plain Node HTTP server: /api/* goes to the API (server/core.js); with serveDist, every other
// path serves the built app from dist/ (single-page app: unknown paths get index.html).
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import path from 'node:path';

const MAX_BODY = 10 * 1024 * 1024; // imports send up to 500 records at a time

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.map': 'application/json; charset=utf-8',
};

function securityHeaders(res, https) {
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (https) res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains');
}

class TooLarge extends Error {}

async function readBody(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new TooLarge();
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function sendJson(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(body));
}

function serveStatic(req, res, distDir) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, { error: 'Method not allowed' });
  let rel;
  try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { return sendJson(res, 400, { error: 'Bad path' }); }
  const file = path.resolve(distDir, `.${rel}`);
  const inside = file === distDir || file.startsWith(distDir + path.sep);
  let target = inside && existsSync(file) && statSync(file).isFile() ? file : null;
  // Missing files that look like assets are real 404s; everything else is an app route.
  if (!target && path.extname(rel)) return sendJson(res, 404, { error: 'Not found' });
  target ||= path.join(distDir, 'index.html');
  const hashed = target.includes(`${path.sep}assets${path.sep}`);
  res.writeHead(200, {
    'Content-Type': TYPES[path.extname(target).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
  });
  if (req.method === 'HEAD') return res.end();
  createReadStream(target).pipe(res);
}

/**
 * handle: the API from createApi(). distDir: absolute path to dist/, or null to serve only /api.
 * https: send HSTS (only when the site is served over HTTPS).
 */
export function createAppServer({ handle, distDir = null, https = false }) {
  if (distDir && !existsSync(path.join(distDir, 'index.html'))) {
    throw new Error(`${distDir} has no index.html. Run "npm run build" first.`);
  }
  return createServer(async (req, res) => {
    securityHeaders(res, https);
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
        let body;
        try { body = await readBody(req); } catch (e) {
          if (e instanceof TooLarge) return sendJson(res, 413, { error: 'Request is too large.' });
          throw e;
        }
        const out = await handle({
          method: req.method,
          path: url.pathname.replace(/^\/api\/?/, ''),
          query: Object.fromEntries(url.searchParams),
          headers: req.headers,
          body,
        });
        return sendJson(res, out.status, out.body, out.headers);
      }
      if (distDir) return serveStatic(req, res, distDir);
      sendJson(res, 404, { error: 'Not found. In development, open the Vite address (http://localhost:5173).' });
    } catch (e) {
      console.error('[server]', e);
      if (!res.headersSent) sendJson(res, 500, { error: 'Server error. Please try again.' });
      else res.destroy();
    }
  });
}
