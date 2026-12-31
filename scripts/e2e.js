// End-to-end test of the API against a real database: npm run test:e2e
//
// Runs only against a Neon DEV branch whose connection string is in .env.test.local
// (or the file named by ENV_FILE). It refuses to run when that database is the one in .env.local
// or a branch called production. It creates throwaway accounts and deletes them at the end.
// Nothing secret is printed.
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { randomBytes, generateKeyPairSync, createSign } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.env.ENV_FILE ||= '.env.test.local';
const testFile = path.resolve(ROOT, process.env.ENV_FILE);
if (!existsSync(testFile)) {
  console.error(`${process.env.ENV_FILE} not found. Put a Neon dev branch connection string in it as DATABASE_URL=...`);
  process.exit(1);
}
const testEnv = parseEnv(readFileSync(testFile, 'utf8'));
const host = (u) => { try { return new URL(u).host; } catch { return null; } };
if (!host(testEnv.DATABASE_URL)) { console.error(`${process.env.ENV_FILE} has no valid DATABASE_URL.`); process.exit(1); }
const localFile = path.resolve(ROOT, '.env.local');
const localUrl = existsSync(localFile) ? parseEnv(readFileSync(localFile, 'utf8')).DATABASE_URL : null;
if ((localUrl && host(localUrl) === host(testEnv.DATABASE_URL)) || /^prod/i.test(testEnv.NEON_BRANCH || '')) {
  console.error('Refusing to run: the test database looks like the one in .env.local / production. Use a Neon dev branch.');
  process.exit(1);
}
delete process.env.DATABASE_URL; // only the test file's value may be used

const { loadEnv } = await import('../server/env.js');
loadEnv();
const { createPool, queryFn } = await import('../server/db.js');
const { migrate } = await import('../server/migrate.js');
const { createApi } = await import('../server/core.js');
const { createAppServer } = await import('../server/app.js');

const pool = createPool(process.env.DATABASE_URL);
const db = queryFn(pool);
const tag = randomBytes(4).toString('hex');
const mail = (who) => `e2e-${tag}-${who}@example.test`;
const ADMIN = mail('admin');
const created = new Set();
let passed = 0, failed = 0;

function check(name, ok, detail = '') {
  if (ok) { passed++; console.log(`  ok   ${name}`); }
  else { failed++; console.log(`  FAIL ${name}${detail ? ` (${detail})` : ''}`); }
}

// Sign in with Google, without Google: tokens are signed with a throwaway key, and the API is given
// that key's public half in place of Google's (fetchImpl answers the certs request).
const GOOGLE_CLIENT = 'e2e-client.apps.googleusercontent.com';
const gKey = generateKeyPairSync('rsa', { modulusLength: 2048 });
const gOther = generateKeyPairSync('rsa', { modulusLength: 2048 });
const gJwks = { keys: [{ ...gKey.publicKey.export({ format: 'jwk' }), kid: 'e2e', alg: 'RS256', use: 'sig' }] };
const googleFetch = async (url) => {
  if (url !== 'https://www.googleapis.com/oauth2/v3/certs') throw new Error(`unexpected fetch ${url}`);
  return new Response(JSON.stringify(gJwks), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=3600' } });
};
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function googleToken(claims = {}, { key = gKey.privateKey, kid = 'e2e' } = {}) {
  const t = Math.floor(Date.now() / 1000);
  const body = `${b64({ alg: 'RS256', kid, typ: 'JWT' })}.${b64({
    iss: 'https://accounts.google.com', aud: GOOGLE_CLIENT, iat: t, exp: t + 3600, email_verified: true, ...claims })}`;
  return `${body}.${createSign('RSA-SHA256').update(body).sign(key).toString('base64url')}`;
}

// A stand-in for Pyth and EODHD: the key may read BTC (feed 1) and EUR/USD (327) only; EODHD has
// a delayed USD/KES price and Safaricom daily closes. No real provider is called.
const MARKET_CACHE = `e2e-${tag}:`;
const marketCalls = { eodhd: 0, pythProbes: 0 };
const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const reply = (status, body) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const marketFetch = async (url, opts = {}) => {
  const u = new URL(url);
  if (u.host === 'pyth-lazer.dourolabs.app') {
    const { priceFeedIds } = JSON.parse(opts.body);
    if (priceFeedIds.length === 1) marketCalls.pythProbes++;
    const refused = priceFeedIds.find((id) => ![1, 327].includes(id));
    if (refused) return reply(403, `Not entitled: feed ${refused} (no grant accepts this feed)`);
    const now = Date.now() * 1000;
    return reply(200, { parsed: { timestampUs: String(now), priceFeeds: priceFeedIds.map((id) => ({ priceFeedId: id, price: id === 1 ? '4500000000000' : '108000', exponent: id === 1 ? -8 : -5, feedUpdateTimestamp: now, publisherCount: 5 })) } });
  }
  if (u.host === 'pyth.dourolabs.app' && u.pathname === '/v1/symbols') {
    return reply(200, [
      { pyth_lazer_id: 1, symbol: 'Crypto.BTC/USD', description: 'Bitcoin', asset_type: 'crypto', exponent: -8, state: 'stable' },
      { pyth_lazer_id: 327, symbol: 'FX.EUR/USD', description: 'Euro / US Dollar', asset_type: 'fx', exponent: -5, state: 'stable' },
      { pyth_lazer_id: 922, symbol: 'Equity.US.AAPL/USD', description: 'Apple', asset_type: 'equity', exponent: -5, state: 'stable' },
      { pyth_lazer_id: 9001, symbol: 'Equity.US.AMD/USD', description: 'Advanced Micro Devices', asset_type: 'equity', exponent: -5, state: 'stable' },
    ]);
  }
  if (u.host === 'pyth.dourolabs.app' && u.pathname.endsWith('/history')) {
    const t = [2, 1, 0].map((n) => Date.parse(`${day(n)}T00:00:00Z`) / 1000);
    const c = u.searchParams.get('symbol') === 'Crypto.BTC/USD' ? [44000, 44500, 45100] : [1.07, 1.075, 1.08];
    return reply(200, { s: 'ok', t, o: c, h: c, l: c, c, v: [0, 0, 0] });
  }
  if (u.host === 'eodhd.com') {
    if (u.pathname === '/api/user') return reply(200, { subscriptionType: 'e2e', dailyRateLimit: 100000, apiRequests: marketCalls.eodhd, apiRequestsDate: day(0) });
    marketCalls.eodhd++;
    if (u.pathname.startsWith('/api/real-time/')) {
      const codes = [decodeURIComponent(u.pathname.split('/').pop()), ...(u.searchParams.get('s') || '').split(',').filter(Boolean)];
      return reply(200, codes.map((code) => (code === 'USDKES.FOREX'
        ? { code, timestamp: Math.floor(Date.now() / 1000) - 60, close: 129.5, previousClose: 129, change: 0.5, change_p: 0.3876 }
        : { code, timestamp: 'NA', close: 'NA' })));
    }
    if (u.pathname === '/api/eod/SAFARI.XNAI') return reply(200, [{ date: day(3), open: 30, high: 31, low: 29, close: 30, volume: 1 }, { date: day(2), open: 30, high: 32, low: 30, close: 31.5, volume: 1 }]);
    if (u.pathname.startsWith('/api/eod/')) return reply(200, []);
  }
  if (u.host === 'finnhub.io') {
    const nowSec = Math.floor(Date.now() / 1000);
    if (u.pathname === '/api/v1/calendar/economic') return reply(200, { economicCalendar: E2E_EVENTS });
    if (u.pathname === '/api/v1/news') return reply(200, u.searchParams.get('category') === 'crypto' ? [{ headline: 'Bitcoin climbs past record', url: 'https://example.test/btc', source: 'E2E Wire', datetime: nowSec - 600 }] : []);
    if (u.pathname === '/api/v1/company-news') return reply(200, u.searchParams.get('symbol') === 'NVDA' ? [{ headline: 'Chipmaker unveils new data-centre part', url: 'https://example.test/nv', source: 'E2E Wire', datetime: nowSec - 1200, related: 'NVDA' }] : []);
  }
  if (u.host === 'feeds.e2e.test') return new Response(E2E_RSS(), { status: 200, headers: { 'Content-Type': 'application/rss+xml' } });
  if (u.host === 'nfs.faireconomy.media') return reply(200, FF_ROWS);
  return reply(404, { error: 'not stubbed' });
};

// Calendar and news stand-ins: Finnhub (calendar with actuals, market + company news), one RSS feed
// and the Forex Factory weekly feed. Event times are kept inside today (UTC) for the briefing test.
const dayStart = Date.parse(`${day(0)}T00:00:00Z`);
const tUp = Date.now() + Math.min(2 * 3600_000, (dayStart + 864e5 - Date.now()) / 2);
const tDone = Date.now() - Math.min(30 * 60_000, (Date.now() - dayStart) / 2);
const fhTime = (ms) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
const E2E_EVENTS = [
  { country: 'US', event: 'CPI y/y', time: fhTime(tDone), impact: 'high', actual: 3.1, estimate: 3.0, prev: 2.9, unit: '%' },
  { country: 'US', event: 'Fed Chair Powell Speaks', time: fhTime(tUp), impact: 'high', actual: null, estimate: null, prev: null, unit: '' },
  { country: 'JP', event: 'Tertiary Industry Activity m/m', time: fhTime(tUp), impact: 'low', actual: null, estimate: 0.2, prev: -0.1, unit: '%' },
  // Released a few minutes ago, actual not published yet: the service should look again every 2 minutes.
  { country: 'DE', event: 'German Ifo Business Climate', time: fhTime(Date.now() - Math.min(5 * 60_000, (Date.now() - dayStart) / 2)), impact: 'high', actual: null, estimate: 88.5, prev: 87.6, unit: '' },
];
const FF_ROWS = [
  { title: 'Unemployment Rate', country: 'GBP', date: new Date(tUp).toISOString(), impact: 'High', forecast: '4.6%', previous: '4.6%' },
  { title: 'Bank Holiday', country: 'JPY', date: new Date(tUp).toISOString(), impact: 'Holiday', forecast: '', previous: '' },
];
const E2E_RSS = () => `<?xml version="1.0"?><rss><channel>
  <item><title><![CDATA[Gold steadies as the dollar slips &amp; yields ease]]></title><link>https://example.test/gold</link><pubDate>${new Date(Date.now() - 300_000).toUTCString()}</pubDate></item>
  <item><title>EUR/USD rises after ECB comments</title><link>https://example.test/eur</link><pubDate>${new Date(Date.now() - 900_000).toUTCString()}</pubDate></item>
  <item><title>Bitcoin climbs past record</title><link>https://example.test/btc-copy</link><pubDate>${new Date(Date.now() - 700_000).toUTCString()}</pubDate></item>
  <item><title>Item with no date</title><link>https://example.test/nodate</link></item>
</channel></rss>`;

const dist = path.join(ROOT, 'dist');
let tradeParseRequest;
const server = createAppServer({
  handle: createApi({
    db, adminEmails: [ADMIN], secureCookies: false, googleClientId: GOOGLE_CLIENT, fetchImpl: googleFetch,
    market: {
      apiKey: 'e2e-eodhd-key', pythKey: 'e2e-pyth-key', finnhubKey: 'e2e-finnhub-key', fetchImpl: marketFetch, cachePrefix: MARKET_CACHE,
      feeds: [{ url: 'https://feeds.e2e.test/rss', source: 'E2E Feed', hint: 'forex' }],
    },
    // Stands in for Claude: the route, the admin rule and the draft-only result are what is tested.
    lessonDrafter: {
      available: () => true,
      draft: async ({ notes, track }) => ({ lesson: { title: 'E2E draft', track, status: 'draft', sections: [{ h: 'Notes', blocks: [{ type: 'text', text: notes }] }], quiz: [], sources: [] }, warnings: [], model: 'stub' }),
    },
    tradeParser: {
      available: () => true,
      parse: async (input) => {
        tradeParseRequest = input;
        return { fields: { symbol: input.symbols[0] ?? null }, confidence: { symbol: 'high' } };
      },
    },
  }),
  distDir: existsSync(path.join(dist, 'index.html')) ? dist : null,
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

/** A browser stand-in: keeps its session cookie and sends the app's header. */
function client() {
  let cookie = '';
  return async (method, p, body, { header = true } = {}) => {
    const res = await fetch(`${base}/api/${p}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(header ? { 'X-Traide': '1' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0].endsWith('=') ? '' : set.split(';')[0];
    return { status: res.status, body: await res.json().catch(() => null) };
  };
}
/** Runs a node script without blocking this process (the test server lives in it). */
function runNode(args, env) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, { cwd: ROOT, env });
    let stdout = '', stderr = '';
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('close', (status) => resolve({ status, stdout, stderr }));
  });
}
const PASSWORD = `pw-${randomBytes(9).toString('hex')}`;
async function signup(c, who) {
  created.add(mail(who));
  return c('POST', 'auth/signup', { email: mail(who), password: PASSWORD, full_name: `E2E ${who}` });
}

try {
  console.log('migrations');
  await migrate(pool, { log: (m) => console.log(`  ${m}`) });

  console.log('accounts');
  const a = client();
  let r = await signup(a, 'alice');
  check('sign up', r.status === 201 && r.body.email === mail('alice') && r.body.role === 'user', r.status);
  check('password is stored hashed', (await db('select password_hash from app_user where email = $1', [mail('alice')]))[0].password_hash.startsWith('scrypt$'));
  check('duplicate sign-up refused', (await a('POST', 'auth/signup', { email: mail('alice'), password: PASSWORD })).status === 409);
  check('short password refused', (await client()('POST', 'auth/signup', { email: mail('x'), password: 'short' })).status === 400);
  r = await a('GET', 'auth/me');
  check('auth.me after sign-up', r.status === 200 && r.body.email === mail('alice'));
  const tradeParseBody = { transcript: 'Buy gold at 4500', symbols: ['XAUUSD'], accounts: ['demo'], today: '2026-12-31' };
  check('trade parsing: signed out refused', (await client()('POST', 'ai/trade-parse', tradeParseBody)).status === 401);
  r = await a('POST', 'ai/trade-parse', tradeParseBody);
  check('trade parsing: signed-in request forwards options and transcript',
    r.status === 200 && r.body.fields.symbol === 'XAUUSD'
      && tradeParseRequest?.transcript === tradeParseBody.transcript
      && tradeParseRequest?.accounts[0] === 'demo');
  r = await a('PATCH', 'auth/me', { full_name: 'Alice Wanjiku', max_risk_per_trade: 1.5, role: 'admin' });
  check('updateMe saves profile + settings', r.status === 200 && r.body.full_name === 'Alice Wanjiku' && r.body.max_risk_per_trade === 1.5);
  check('updateMe cannot change role', r.body.role === 'user');

  console.log('trade: create, edit, delete');
  r = await a('POST', 'entities/NSETrade', { ticker: 'SCOM', action: 'buy', quantity: 1000, price_kes: 27.5, trade_date: '2026-03-02', status: 'open', my_custom_field: 'kept' });
  const trade = r.body;
  check('create', r.status === 201 && trade.id && trade.created_by === mail('alice'));
  check('date column keeps its day', trade.trade_date === '2026-03-02', trade.trade_date);
  check('unknown field kept (extra)', trade.my_custom_field === 'kept');
  r = await a('GET', 'entities/NSETrade');
  check('list shows it', r.status === 200 && r.body.some((t) => t.id === trade.id));
  r = await a('GET', `entities/NSETrade?q=${encodeURIComponent(JSON.stringify({ ticker: 'SCOM', status: 'open' }))}&sort=-trade_date`);
  check('filter + sort', r.status === 200 && r.body.length === 1);
  r = await a('PATCH', `entities/NSETrade/${trade.id}`, { status: 'closed', exit_price_kes: 29, pnl_kes: 1500 });
  check('edit', r.status === 200 && r.body.status === 'closed' && r.body.pnl_kes === 1500 && r.body.my_custom_field === 'kept');
  check('get', (await a('GET', `entities/NSETrade/${trade.id}`)).body?.exit_price_kes === 29);
  check('delete', (await a('DELETE', `entities/NSETrade/${trade.id}`)).status === 200);
  check('deleted is gone', (await a('GET', `entities/NSETrade/${trade.id}`)).status === 404);
  const keep = (await a('POST', 'entities/Trade', { symbol: 'EURUSD', direction: 'Long', entry_price: 1.08, created_date: '2025-11-01T10:00:00Z' })).body;
  check('past created_date kept', keep.created_date?.startsWith?.('2025-11-01') || String(keep.created_date).includes('2025'));
  const future = (await a('POST', 'entities/Note', { title: 'x', created_date: '2099-01-01T00:00:00Z' })).body;
  check('future created_date ignored', !String(future.created_date).startsWith('2099'));

  console.log('log out, log back in');
  check('log out', (await a('POST', 'auth/logout')).status === 200);
  check('signed out: auth.me is 401', (await a('GET', 'auth/me')).status === 401);
  check('signed out: data is 401', (await a('GET', 'entities/Trade')).status === 401);
  check('wrong password refused', (await a('POST', 'auth/login', { email: mail('alice'), password: 'not-the-password' })).status === 401);
  r = await a('POST', 'auth/login', { email: mail('alice'), password: PASSWORD });
  check('log in', r.status === 200 && r.body.email === mail('alice'));
  check('data still there', (await a('GET', 'entities/Trade')).body?.some((t) => t.id === keep.id));

  console.log('second user cannot see the first user\'s data');
  const b = client();
  await signup(b, 'bob');
  r = await b('GET', 'entities/Trade');
  check('list: none of alice\'s trades', r.status === 200 && !r.body.some((t) => t.created_by === mail('alice')));
  check('get by id: 404', (await b('GET', `entities/Trade/${keep.id}`)).status === 404);
  check('filter by her email: nothing', (await b('GET', `entities/Trade?q=${encodeURIComponent(JSON.stringify({ created_by: mail('alice') }))}`)).body?.length === 0);
  check('edit: refused', (await b('PATCH', `entities/Trade/${keep.id}`, { pnl: 1 })).status === 404);
  check('delete: refused', (await b('DELETE', `entities/Trade/${keep.id}`)).status === 404);
  check('alice\'s trade unchanged', (await a('GET', `entities/Trade/${keep.id}`)).body?.pnl == null);
  const bobRow = (await b('POST', 'entities/Trade', { symbol: 'GBPUSD', created_by: mail('alice'), user_email: mail('alice') })).body;
  check('cannot write as someone else', bobRow.created_by === mail('bob'));

  console.log('open and admin tables');
  const post = (await a('POST', 'entities/SocialPost', { content: 'e2e post', likes_count: 0 })).body;
  check('open: others can read', (await b('GET', `entities/SocialPost/${post.id}`)).status === 200);
  check('open: others cannot edit content', (await b('PATCH', `entities/SocialPost/${post.id}`, { content: 'hacked' })).status === 403);
  check('open: others can bump counters', (await b('PATCH', `entities/SocialPost/${post.id}`, { likes_count: 1 })).body?.likes_count === 1);
  check('open: others cannot delete', (await b('DELETE', `entities/SocialPost/${post.id}`)).status === 403);
  check('admin table: user refused', (await b('GET', 'entities/BotRun')).status === 403);
  check('admin table: user cannot write', (await b('POST', 'entities/StrategyConfig', { name: 'x' })).status === 403);
  const adm = client();
  r = await signup(adm, 'admin');
  check('ADMIN_EMAILS gets admin role', r.body?.role === 'admin');
  check('admin table: admin allowed', (await adm('GET', 'entities/BotRun')).status === 200);
  check('request without app header refused', (await a('POST', 'entities/Note', { title: 'x' }, { header: false })).status === 403);
  check('unknown entity 404', (await a('GET', 'entities/Nope')).status === 404);
  check('rooms: user cannot create', (await b('POST', 'entities/SocialRoom', { name: 'x' })).status === 403);
  const room = (await adm('POST', 'entities/SocialRoom', { name: `e2e room ${tag}` })).body;
  check('rooms: admin can create', !!room?.id);
  if (room?.id) await adm('DELETE', `entities/SocialRoom/${room.id}`);

  console.log('trading university content');
  {
    const slug = (n) => `e2e-${tag}-${n}`;
    const lessonBody = (n, status) => ({ slug: slug(n), track: `e2e-${tag}`, title: `E2E lesson ${n}`, status, sort_order: n,
      sections: [{ h: 'One', blocks: [{ type: 'text', text: 'Hello' }, { type: 'video', url: 'https://youtu.be/dQw4w9WgXcQ' }] }],
      quiz: [{ q: 'Q?', options: ['a', 'b'], answer: 1, explanation: 'b' }], sources: [] });
    check('lessons: user cannot create', (await b('POST', 'entities/Lesson', lessonBody(0, 'published'))).status === 403);
    check('tracks: user cannot create', (await b('POST', 'entities/CourseTrack', { slug: slug('t'), title: 'x', status: 'published' })).status === 403);
    const track = (await adm('POST', 'entities/CourseTrack', { slug: `e2e-${tag}`, title: 'E2E track', path: 'both', status: 'draft' })).body;
    const pub = (await adm('POST', 'entities/Lesson', lessonBody(1, 'published'))).body;
    const draft = (await adm('POST', 'entities/Lesson', lessonBody(2, 'draft'))).body;
    check('lessons: admin creates draft and published', !!pub?.id && !!draft?.id && Array.isArray(pub.sections) && pub.sections[0].blocks[1].type === 'video');
    const seen = (await b('GET', 'entities/Lesson?sort=sort_order')).body || [];
    check('lessons: user sees published', seen.some((l) => l.id === pub?.id));
    check('lessons: user never sees drafts in lists', !seen.some((l) => l.status !== 'published'));
    check('lessons: user cannot filter for drafts', (await b('GET', `entities/Lesson?q=${encodeURIComponent(JSON.stringify({ status: 'draft' }))}`)).body?.length === 0);
    check('lessons: user cannot open a draft by id', (await b('GET', `entities/Lesson/${draft?.id}`)).status === 404);
    check('tracks: user cannot see a draft track', !((await b('GET', 'entities/CourseTrack')).body || []).some((t) => t.id === track?.id));
    check('lessons: user cannot edit', (await b('PATCH', `entities/Lesson/${pub?.id}`, { title: 'hacked' })).status === 403);
    check('lessons: user cannot bump counters either', (await b('PATCH', `entities/Lesson/${pub?.id}`, { views_count: 1 })).status === 403);
    check('lessons: user cannot delete', (await b('DELETE', `entities/Lesson/${pub?.id}`)).status === 403);
    check('lessons: admin sees drafts', ((await adm('GET', 'entities/Lesson')).body || []).some((l) => l.id === draft?.id));
    check('lessons: duplicate slug refused', (await adm('POST', 'entities/Lesson', lessonBody(1, 'draft'))).status === 409);
    r = await adm('PATCH', `entities/Lesson/${draft?.id}`, { status: 'published' });
    check('lessons: publishing makes it visible', r.status === 200 && (await b('GET', `entities/Lesson/${draft?.id}`)).status === 200);
    check('lesson draft AI: users refused', (await b('POST', 'ai/lesson-draft', { notes: 'some notes about risk and sizing' })).status === 403);
    r = await adm('POST', 'ai/lesson-draft', { notes: 'some notes about risk and sizing', track: `e2e-${tag}` });
    check('lesson draft AI: admin gets a draft', r.status === 200 && r.body?.lesson?.status === 'draft' && r.body.lesson.track === `e2e-${tag}`);
    const { createLessonDrafter } = await import('../server/lessonDraft.js');
    check('lesson draft AI: off without a model key', createLessonDrafter({ ai: {} }).available() === false);
    // Course rows are not removed with their author's account (created_by goes to null), so clean up here.
    await db('delete from lesson where slug like $1', [`e2e-${tag}-%`]);
    await db('delete from course_track where slug = $1', [`e2e-${tag}`]);
  }

  console.log('reset to demo data only touches the caller');
  const bobTrades = (await b('GET', 'entities/Trade')).body.length;
  r = await a('POST', 'me/reset');
  check('reset', r.status === 200 && r.body.deleted?.Trade >= 1);
  check('alice\'s own data cleared', (await a('GET', 'entities/Trade')).body.length === 0);
  check('bob\'s data untouched', (await b('GET', 'entities/Trade')).body.length === bobTrades);
  check('alice\'s community post untouched', (await b('GET', `entities/SocialPost/${post.id}`)).status === 200);

  console.log('seed command');
  const seedEmail = mail('seed');
  created.add(seedEmail);
  const run = await runNode(['server/seed.js', '--email', seedEmail, '--create'], { ...process.env, SEED_PASSWORD: PASSWORD });
  check('npm run seed', run.status === 0, run.status ? run.stderr.trim().split('\n').pop() : '');
  console.log(`       ${run.stdout.trim().split('\n').pop()}`);
  const s = client();
  r = await s('POST', 'auth/login', { email: seedEmail, password: PASSWORD });
  const seeded = (await s('GET', 'entities/NSETrade')).body || [];
  check('seeded account has demo trades', r.status === 200 && seeded.length > 0, seeded.length);
  check('demo trades not visible to others', !(await b('GET', 'entities/NSETrade')).body.some((t) => t.created_by === seedEmail));
  // 429 once repeated test runs have locked the shared demo account: still no way in.
  check('demo members cannot sign in', [401, 429].includes((await client()('POST', 'auth/login', { email: 'wanjiru@demo.traide', password: 'disabled' })).status));
  const again = await runNode(['server/seed.js', '--email', seedEmail], process.env);
  check('seeding twice does not duplicate', again.status === 0 && (await s('GET', 'entities/NSETrade')).body.length === seeded.length);

  console.log('seed:university');
  {
    const { LESSONS, TRACKS } = await import('../src/components/university/curriculum.js');
    const ids = LESSONS.map((l) => l.id);
    const u1 = await runNode(['server/seedUniversity.js'], process.env);
    check('npm run seed:university', u1.status === 0, u1.status ? u1.stderr.trim().split('\n').pop() : '');
    console.log(`       ${u1.stdout.trim().split('\n').pop()}`);
    const u2 = await runNode(['server/seedUniversity.js'], process.env);
    check('seed:university twice adds nothing', u2.status === 0 && /0 of \d+ tracks and 0 of \d+ lessons/.test(u2.stdout), u2.stdout.trim());
    const [{ n }] = await db('select count(*)::int as n from lesson where slug = any($1)', [ids]);
    const [{ t }] = await db('select count(*)::int as t from course_track where slug = any($1)', [TRACKS.map((x) => x.id)]);
    check('built-in lessons present once, old ids kept', n === ids.length && t === TRACKS.length, `${n} lessons, ${t} tracks`);
    const seenByUser = (await b('GET', 'entities/Lesson?sort=sort_order')).body || [];
    check('built-in lessons are published with blocks', ids.every((id) => seenByUser.some((l) => l.slug === id && l.sections?.[0]?.blocks?.[0]?.type === 'text')));
  }

  console.log('sign in with Google');
  {
    const gsub = (n) => `e2e-${tag}-${n}`;
    check('providers lists Google', (await client()('GET', 'auth/providers')).body?.google === GOOGLE_CLIENT);
    created.add(mail('gnew'));
    const g = client();
    r = await g('POST', 'auth/google', { credential: googleToken({ sub: gsub(1), email: mail('gnew'), name: 'G New' }) });
    check('new Google account', r.status === 200 && r.body.email === mail('gnew') && r.body.full_name === 'G New' && r.body.google === true && r.body.has_password === false, r.status);
    const gid = r.body.id;
    check('signed in after Google', (await g('GET', 'auth/me')).body?.id === gid);
    r = await client()('POST', 'auth/google', { credential: googleToken({ sub: gsub(1), email: mail('gnew') }) });
    check('same Google account, same user', r.status === 200 && r.body.id === gid);
    r = await client()('POST', 'auth/login', { email: mail('gnew'), password: PASSWORD });
    check('password sign-in refused for Google-only account', r.status === 401 && /Google/.test(r.body.error));
    const bad = async (name, credential) => check(name, (await client()('POST', 'auth/google', { credential })).status === 401);
    await bad('Google: wrong audience refused', googleToken({ sub: gsub(1), email: mail('gnew'), aud: 'someone-else' }));
    await bad('Google: expired token refused', googleToken({ sub: gsub(1), email: mail('gnew'), exp: Math.floor(Date.now() / 1000) - 600 }));
    await bad('Google: forged signature refused', googleToken({ sub: gsub(1), email: mail('gnew') }, { key: gOther.privateKey }));
    await bad('Google: wrong issuer refused', googleToken({ sub: gsub(1), email: mail('gnew'), iss: 'https://evil.example' }));
    await bad('Google: unverified email refused', googleToken({ sub: gsub(9), email: mail('gunverified'), email_verified: false }));
    await bad('Google: garbage refused', 'not-a-token');

    // Linking Google to an existing password account needs that account's password.
    const p = client();
    await signup(p, 'glink');
    const pid = (await p('GET', 'auth/me')).body.id;
    const linkTok = googleToken({ sub: gsub(2), email: mail('glink') });
    r = await client()('POST', 'auth/google', { credential: linkTok });
    check('link: asks for the password', r.status === 409 && r.body.code === 'link_password', r.status);
    r = await client()('POST', 'auth/google', { credential: linkTok, password: 'wrong-password-123' });
    check('link: wrong password refused', r.status === 401 && r.body.code === 'link_password');
    r = await client()('POST', 'auth/google', { credential: linkTok, password: PASSWORD });
    check('link: right password links', r.status === 200 && r.body.id === pid && r.body.google === true && r.body.has_password === true);
    r = await client()('POST', 'auth/google', { credential: googleToken({ sub: gsub(2), email: mail('glink') }) });
    check('linked: Google signs straight in', r.status === 200 && r.body.id === pid);
    check('linked: password still works', (await client()('POST', 'auth/login', { email: mail('glink'), password: PASSWORD })).status === 200);
    r = await client()('POST', 'auth/google', { credential: googleToken({ sub: gsub(3), email: mail('glink') }) });
    check('another Google account for the same email refused', r.status === 409);

    // Deleting a Google-only account: a recent Google sign-in replaces the password.
    const old = Math.floor(Date.now() / 1000) - 20 * 60;
    r = await g('POST', 'auth/delete', { confirm: 'DELETE', google_credential: googleToken({ sub: gsub(2), email: mail('glink') }) });
    check('delete via Google: other Google account refused', r.status === 403);
    r = await g('POST', 'auth/delete', { confirm: 'DELETE', google_credential: googleToken({ sub: gsub(1), email: mail('gnew'), iat: old }) });
    check('delete via Google: old sign-in refused', r.status === 403);
    check('delete via Google: no password, no Google refused', (await g('POST', 'auth/delete', { confirm: 'DELETE' })).status === 403);
    r = await g('POST', 'auth/delete', { confirm: 'DELETE', google_credential: googleToken({ sub: gsub(1), email: mail('gnew') }) });
    check('delete via Google: account deleted', r.status === 200 && !(await db('select 1 from app_user where id = $1', [gid])).length);
  }

  console.log('delete my account');
  const c = client();
  await signup(c, 'carol');
  const carolTrade = (await c('POST', 'entities/Trade', { symbol: 'SCOM', pnl: 10 })).body;
  const carolPost = (await c('POST', 'entities/SocialPost', { content: 'bye' })).body;
  await b('POST', 'entities/Follow', { following_email: mail('carol') });
  const bobBefore = (await b('GET', 'entities/Trade')).body.length;
  check('delete: wrong password refused', (await c('POST', 'auth/delete', { password: 'not-the-password', confirm: 'DELETE' })).status === 403);
  check('delete: needs typed confirmation', (await c('POST', 'auth/delete', { password: PASSWORD })).status === 400);
  check('delete: signed out refused', (await client()('POST', 'auth/delete', { password: PASSWORD, confirm: 'DELETE' })).status === 401);
  r = await c('POST', 'auth/delete', { password: PASSWORD, confirm: 'DELETE' });
  check('delete: account deleted', r.status === 200 && r.body.deleted === true, r.status);
  check('delete: session ended', (await c('GET', 'auth/me')).status === 401);
  check('delete: cannot sign in again', (await client()('POST', 'auth/login', { email: mail('carol'), password: PASSWORD })).status === 401);
  check('delete: her trade is gone', (await db('select 1 from trade where id = $1', [carolTrade.id])).length === 0);
  check('delete: her community post is gone', (await b('GET', `entities/SocialPost/${carolPost.id}`)).status === 404);
  check('delete: follows of her are gone', (await db('select 1 from follow where following_email = $1', [mail('carol')])).length === 0);
  check('delete: nothing left with her email', (await db('select count(*)::int n from app_session s join app_user u on u.id = s.user_id where u.email = $1', [mail('carol')]))[0].n === 0);
  check('delete: other users untouched', (await b('GET', 'entities/Trade')).body.length === bobBefore && (await b('GET', 'auth/me')).status === 200);

  console.log('market data, watchlist, briefing');
  {
    const m = client();
    await signup(m, 'market');
    check('quotes: signed out refused', (await client()('GET', 'market/quotes')).status === 401);
    r = await m('GET', `market/quotes?symbols=${encodeURIComponent('P:Equity.US.AMD/USD,NOPE')}`);
    const q = r.body?.quotes || {};
    check('quotes: served', r.status === 200 && r.body.source === 'Pyth + EODHD', r.status);
    check('quotes: BTC real-time from Pyth', q.BTCUSD?.price === 45000 && q.BTCUSD.status === 'live' && q.BTCUSD.source === 'Pyth', JSON.stringify(q.BTCUSD));
    check('quotes: change vs previous daily close', Math.abs(q.BTCUSD?.changePct - ((45000 - 44500) / 44500) * 100) < 1e-9 && q.BTCUSD.spark.length === 3);
    check('quotes: USD/KES delayed from EODHD', q.USDKES?.price === 129.5 && q.USDKES.status === 'delayed' && q.USDKES.change === 0.5);
    check('quotes: Nairobi stock from daily closes', q.SCOM?.price === 31.5 && q.SCOM.status === 'close' && q.SCOM.prevClose === 30);
    check('quotes: no data means unavailable, not invented', !q.AAPL && r.body.unavailable.includes('AAPL') && r.body.unavailable.includes('US500'));
    check('quotes: names and asset classes sent', r.body.instruments.US500?.label === 'S&P 500' && r.body.instruments.EURUSD?.cls === 'forex' && r.body.instruments.SCOM?.market === 'NSE');
    check('quotes: watchlist symbol added, unknown one ignored', r.body.unavailable.includes('P:Equity.US.AMD/USD') && !r.body.instruments.NOPE);
    check('quotes: refresh every 15 s while real-time', r.body.refreshSeconds === 15);
    const saved = (await db('select data from market_cache where key = $1', [`${MARKET_CACHE}pyth:access`]))[0]?.data || {};
    check('pyth: entitlements found per feed and saved', saved['1']?.ok === true && saved['922']?.ok === false && saved['9001']?.ok === false);
    const probes = marketCalls.pythProbes;
    await m('GET', 'market/quotes');
    check('pyth: entitlements not re-checked on every request', marketCalls.pythProbes === probes);
    r = await m('GET', 'market/history');
    check('history: Pyth and EODHD candles', r.status === 200 && r.body.history.BTCUSD?.length === 3 && r.body.history.SCOM?.length === 2);
    const eurHist = r.body.history.EURUSD || [];
    check('history: forex candles are trading sessions (no Saturday or Sunday, no tick volume)', eurHist.length > 0 && eurHist.every((c) => ![0, 6].includes(new Date(`${c.date}T12:00:00Z`).getUTCDay()) && c.volume == null), JSON.stringify(eurHist));
    check('live: signed out refused', (await client()('GET', 'market/live?symbols=BTCUSD')).status === 401);
    r = await m('GET', 'market/live?symbols=BTCUSD,SCOM');
    check('live: real-time ticks, only for the symbols asked that have them', r.status === 200 && r.body.quotes.BTCUSD?.price === 45000 && r.body.quotes.BTCUSD.realtime === true && !r.body.quotes.SCOM, JSON.stringify(r.body));
    {
      // A rate limit (429) is not a refusal: no feed may be saved as "not entitled" because of one.
      const { createMarket } = await import('../server/market.js');
      const limited = (url, opts) => (new URL(url).host === 'pyth-lazer.dourolabs.app' ? Promise.resolve(reply(429, '/v1/latest_price is rate limited')) : marketFetch(url, opts));
      const rl = createMarket({ db, apiKey: 'e2e-eodhd-key', pythKey: 'e2e-pyth-key', fetchImpl: limited, cachePrefix: `${MARKET_CACHE}rl:` });
      const out = await rl.quotes();
      const acc = (await db('select data from market_cache where key = $1', [`${MARKET_CACHE}rl:pyth:access`]))[0]?.data || {};
      check('pyth: a 429 never marks feeds as not entitled', !Object.values(acc).some((a) => a.ok === false) && /429/.test(out.error || ''), JSON.stringify({ acc, error: out.error }));
    }
    {
      // Every source at once: per instrument the freshest real-time price wins (Pyth first), and the
      // candles of the source the price comes from are drawn first.
      //   Coinbase: SOL (Pyth refuses feed 6); ETH is not listed there, so Binance serves it
      //   Twelve Data (free plan, 8 credits a minute): gold; Finnhub: Apple
      const { createMarket } = await import('../server/market.js');
      const { tradedSession, sessionOf, marketOpenAt } = await import('../src/lib/candles.js');
      const nowS = Math.floor(Date.now() / 1000);
      const twelveCalls = [];
      const coinbaseIntraday = [];
      const hour = Math.floor(Date.now() / 3600e3);
      const goldHours = Array.from({ length: 240 }, (_, i) => ({ datetime: new Date((hour - 240 + i) * 3600e3).toISOString().slice(0, 19).replace('T', ' '), open: String(2600 + i), high: String(2601 + i), low: String(2599 + i), close: String(2600.5 + i) })).reverse();
      const dayS = (n) => Date.parse(`${day(n)}T00:00:00Z`) / 1000;
      const chainFetch = async (url, opts) => {
        const u = new URL(url);
        if (u.host === 'api.exchange.coinbase.com') {
          if (u.pathname === '/products/SOL-USD/ticker') return reply(200, { price: '150.25', bid: '150.2', ask: '150.3', time: new Date().toISOString(), volume: '1000' });
          const g = Number(u.searchParams.get('granularity'));
          if (u.pathname === '/products/SOL-USD/candles' && g !== 86400) {
            // intraday: every bucket of the window asked, newest first, as Coinbase sends them
            coinbaseIntraday.push(g);
            const end = Math.floor(Date.parse(u.searchParams.get('end')) / 1000 / g) * g;
            const start = Date.parse(u.searchParams.get('start')) / 1000;
            const rows = [];
            for (let t = Math.min(end, Math.floor(nowS / g) * g); t >= start && rows.length < 300; t -= g) rows.push([t, 149, 151 + (t % 7), 150, 150.5, 2]);
            return reply(200, rows);
          }
          if (u.pathname === '/products/SOL-USD/candles') return reply(200, [2, 1, 0].map((n) => [dayS(n), 140 + n, 155 + n, 145 + n, 150 - n, 5000 + n]));
          return reply(404, { message: 'NotFound' });
        }
        if (u.host === 'data-api.binance.vision') {
          const eth = u.searchParams.get('symbol') === 'ETHUSDT';
          if (eth && u.pathname === '/api/v3/ticker/24hr') return reply(200, { lastPrice: '3000.5', bidPrice: '3000.4', askPrice: '3000.6', closeTime: Date.now() });
          if (eth && u.pathname === '/api/v3/klines' && u.searchParams.get('interval') !== '1d') {
            const sec = { '1m': 60, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400 }[u.searchParams.get('interval')];
            const last = Math.floor(nowS / sec) * sec;
            return reply(200, [2, 1, 0].map((n) => [(last - n * sec) * 1000, '3000', '3010', '2990', String(3000 + n), '7', (last - n * sec + sec) * 1000 - 1]));
          }
          if (eth && u.pathname === '/api/v3/klines') return reply(200, [1, 0].map((n) => [dayS(n) * 1000, '2950', '3050', '2900', String(2990 + n), '700', dayS(n) * 1000 + 864e5 - 1]));
          return reply(400, { code: -1121, msg: 'Invalid symbol.' });
        }
        if (u.host === 'api.twelvedata.com') {
          const syms = (u.searchParams.get('symbol') || '').split(',').filter(Boolean);
          twelveCalls.push({ path: u.pathname, syms, credits: syms.length, minute: Math.floor(Date.now() / 60_000) });
          if (u.pathname === '/api_usage') return reply(200, { timestamp: '', current_usage: 0, plan_limit: 8, daily_usage: 0, plan_daily_limit: 800, plan_category: 'basic' });
          const missing = { code: 404, message: 'symbol not found', status: 'error' };
          if (u.pathname === '/quote') {
            const one = (s) => (s === 'XAU/USD' ? { symbol: s, close: '2650.5', previous_close: '2600', open: '2640', high: '2660', low: '2630', last_quote_at: nowS - 20, is_market_open: true } : missing);
            return reply(200, syms.length === 1 ? one(syms[0]) : Object.fromEntries(syms.map((s) => [s, one(s)])));
          }
          if (u.pathname === '/time_series' && syms[0] === 'XAU/USD' && u.searchParams.get('interval') === '15min') {
            // the last 400 quarter hours, the forex weekend break included (providers send flat quotes there)
            const q = Math.floor(nowS / 900) * 900;
            return reply(200, { meta: { symbol: 'XAU/USD' }, values: Array.from({ length: 400 }, (_, i) => ({ datetime: new Date((q - i * 900) * 1000).toISOString().slice(0, 19).replace('T', ' '), open: '2650', high: '2651', low: '2649', close: '2650.5', volume: '12' })) });
          }
          if (u.pathname === '/time_series') return reply(200, syms[0] === 'XAU/USD' && u.searchParams.get('interval') === '1h' ? { meta: { symbol: 'XAU/USD' }, values: goldHours } : missing);
        }
        if (u.host === 'finnhub.io' && u.pathname === '/api/v1/quote') {
          return reply(200, u.searchParams.get('symbol') === 'AAPL' ? { c: 201.5, d: 1.5, dp: 0.75, h: 202, l: 199, o: 200, pc: 200, t: nowS - 30 } : { c: 0, d: null, dp: null, h: 0, l: 0, o: 0, pc: 0, t: 0 });
        }
        return marketFetch(url, opts);
      };
      const opts = { db, apiKey: 'e2e-eodhd-key', pythKey: 'e2e-pyth-key', twelveKey: 'e2e-twelve-key', finnhubKey: 'e2e-finnhub-key', fetchImpl: chainFetch, cachePrefix: `${MARKET_CACHE}chain:` };
      const chain = createMarket(opts);
      // The chart on screen first: its price and its candles get Twelve Data's credits before anything else.
      const ticks = await chain.live(['XAUUSD', 'SOLUSD', 'ETHUSD', 'AAPL', 'BTCUSD']);
      const t = ticks.quotes;
      check('sources: chart ticks from the best source of each', t.BTCUSD?.source === 'Pyth' && t.SOLUSD?.source === 'Coinbase' && t.SOLUSD.price === 150.25 && t.ETHUSD?.source === 'Binance' && t.AAPL?.source === 'Finnhub' && t.XAUUSD?.source === 'Twelve Data' && t.XAUUSD.price === 2650.5, JSON.stringify(t));
      check('sources: each says how often it may be asked (Twelve Data free plan: a minute)', t.SOLUSD.tick === 2500 && t.XAUUSD.tick === 60_000 && t.XAUUSD.status === 'live', JSON.stringify(t.XAUUSD));
      check('sources: the chart is told its candles are ready', ticks.candlesAt?.XAUUSD > 0, JSON.stringify(ticks.candlesAt));
      const out = await chain.quotes();
      const q2 = out.quotes;
      const hist = (await chain.history()).history;
      const gold = hist.XAUUSD || [];
      const goldDay = tradedSession(q2.XAUUSD?.asOf, sessionOf({ cls: 'commodities' }));
      check('sources: gold from Twelve Data, change against the last 17:00 New York session', q2.XAUUSD?.source === 'Twelve Data' && q2.XAUUSD.prevClose === gold.filter((c) => c.date < goldDay).at(-1)?.close && q2.XAUUSD.open == null, JSON.stringify(q2.XAUUSD));
      check('sources: gold candles built from hourly bars (no weekend, no tick volume)', gold.length >= 5 && gold.every((c) => ![0, 6].includes(new Date(`${c.date}T12:00:00Z`).getUTCDay()) && c.volume == null), JSON.stringify(gold.slice(-3)));
      check('sources: US stock from Finnhub with the exchange\'s own previous close and open', q2.AAPL?.source === 'Finnhub' && q2.AAPL.prevClose === 200 && q2.AAPL.open === 200 && q2.AAPL.high === 202 && q2.AAPL.status === 'live', JSON.stringify(q2.AAPL));
      check('sources: crypto from Coinbase, Binance when Coinbase does not list it', q2.SOLUSD?.source === 'Coinbase' && q2.ETHUSD?.source === 'Binance' && q2.BTCUSD?.source === 'Pyth', JSON.stringify([q2.SOLUSD?.source, q2.ETHUSD?.source, q2.BTCUSD?.source]));
      check('sources: crypto candles with the exchange\'s volume', hist.SOLUSD?.length === 3 && hist.SOLUSD.every((c) => c.volume > 0) && hist.SOLUSD.at(-1).close === 150 && hist.ETHUSD?.length === 2, JSON.stringify(hist.SOLUSD));
      const fx = sessionOf({ cls: 'forex' });
      check('sessions: the forex weekend break is a closed market, crypto never closes', marketOpenAt('2026-12-26T12:00:00Z', fx) === false && marketOpenAt('2026-12-25T23:00:00Z', fx) === false
        && marketOpenAt('2026-12-27T23:00:00Z', fx) === true && marketOpenAt('2026-12-23T12:00:00Z', fx) === true && marketOpenAt('2026-12-26T12:00:00Z', sessionOf({ cls: 'crypto' })) === true);
      check('sources: quotes say whether the market is open, where that is known', typeof q2.EURUSD?.marketOpen === 'boolean' && q2.SOLUSD.marketOpen === true && q2.AAPL.marketOpen === null, JSON.stringify([q2.EURUSD?.marketOpen, q2.SOLUSD?.marketOpen, q2.AAPL?.marketOpen]));
      const spentByMinute = {};
      for (const c of twelveCalls) if (c.path !== '/api_usage') spentByMinute[c.minute] = (spentByMinute[c.minute] || 0) + c.credits;
      check('twelve data: never more than the plan\'s 8 credits a minute', Object.values(spentByMinute).every((n) => n <= 8) && Object.keys(spentByMinute).length > 0, JSON.stringify(spentByMinute));
      const saved = (await db('select data from market_cache where key = $1', [`${MARKET_CACHE}chain:twelve:quotes`]))[0]?.data || {};
      const asked = [...new Set(twelveCalls.flatMap((c) => c.syms))].filter((s) => s !== 'XAU/USD');
      check('twelve data: symbols it does not have are not asked again for a week', asked.length > 0 && asked.every((s) => saved.bad?.[s] > Date.now() + 6 * 864e5), JSON.stringify({ asked, bad: saved.bad }));
      check('twelve data: credits counted and saved', saved.usage?.used >= Object.values(spentByMinute).reduce((a, b) => a + b, 0), JSON.stringify(saved.usage));
      // Another server instance shares the saved prices and credits instead of spending its own.
      const before = twelveCalls.length;
      const other = await createMarket(opts).quotes();
      check('twelve data: a second instance uses the saved gold price', other.quotes.XAUUSD?.source === 'Twelve Data' && !twelveCalls.slice(before).some((c) => c.syms.includes('XAU/USD')), JSON.stringify(twelveCalls.slice(before)));

      // Intraday candles for the chart's 1m â€¦ 4h timeframes.
      const spaced = (list, sec) => list.length > 1 && list.every((b, i) => i === 0 || b.t - list[i - 1].t === sec);
      let c1 = await chain.intraday('SOLUSD', '1h');
      check('intraday: crypto hours from Coinbase, in seconds, with volume', c1.source === 'Coinbase' && c1.candles.length > 100 && spaced(c1.candles, 3600) && c1.candles.every((b) => b.volume === 2 && b.t % 3600 === 0), JSON.stringify(c1.candles.slice(-2)));
      check('intraday: several pages of history asked at once', coinbaseIntraday.filter((g) => g === 3600).length === 3, JSON.stringify(coinbaseIntraday));
      c1 = await chain.intraday('SOLUSD', '30m');
      check('intraday: 30 minutes built from 15-minute candles', coinbaseIntraday.includes(900) && c1.candles.length > 100 && spaced(c1.candles, 1800) && c1.candles.every((b) => b.t % 1800 === 0) && c1.candles.slice(0, -1).every((b) => b.volume === 4), JSON.stringify(c1.candles.slice(-2)));
      c1 = await chain.intraday('SOLUSD', '4h');
      check('intraday: 4 hours built from hourly candles, a partial first one left out', c1.candles.length > 50 && spaced(c1.candles, 14400) && c1.candles.slice(0, -1).every((b) => b.volume === 8), JSON.stringify(c1.candles.slice(0, 2)));
      const askedCb = coinbaseIntraday.length;
      await chain.intraday('SOLUSD', '1h');
      check('intraday: kept for a few seconds, not asked again at once', coinbaseIntraday.length === askedCb);
      const eth = await chain.intraday('ETHUSD', '5m');
      check('intraday: Binance when Coinbase does not list it', eth.source === 'Binance' && eth.candles.length === 3 && spaced(eth.candles, 300), JSON.stringify(eth));
      // Twelve Data: one credit for 1000 bars, saved for every instance; weekend-break quotes left out.
      const fresh = { ...opts, cachePrefix: `${MARKET_CACHE}chain2:` };
      const tw = createMarket(fresh);
      const before15 = twelveCalls.filter((c) => c.path === '/time_series').length;
      const g15 = await tw.intraday('XAUUSD', '15m');
      check('intraday: gold from Twelve Data, no weekend-break bars, no tick volume', g15.source === 'Twelve Data' && g15.candles.length > 100 && g15.candles.every((b) => marketOpenAt(b.t * 1000, fx) !== false && b.volume === null), JSON.stringify(g15).slice(0, 300));
      await createMarket(fresh).intraday('XAUUSD', '15m');
      check('intraday: a second instance uses the saved Twelve Data candles', twelveCalls.filter((c) => c.path === '/time_series').length === before15 + 1);
      // Out of credits for today: nothing is spent, the chart is told why.
      const spentPrefix = `${MARKET_CACHE}chain3:`;
      await db(`insert into market_cache (key, data) values ($1, $2)`, [`${spentPrefix}twelve:quotes`, JSON.stringify({ quotes: {}, bad: {}, usage: { day: new Date().toISOString().slice(0, 10), used: 800, minute: Math.floor(Date.now() / 60_000), minuteUsed: 0, limitDay: 800, limitMin: 8, plan: 'basic', at: Date.now() } })]);
      const broke = await createMarket({ ...opts, cachePrefix: spentPrefix }).intraday('XAUUSD', '1h');
      check('intraday: no credits left means reason "budget" and no request', broke.candles.length === 0 && broke.reason === 'budget' && twelveCalls.filter((c) => c.path === '/time_series').length === before15 + 1, JSON.stringify(broke));
      const nse = await chain.intraday('SCOM', '1h');
      check('intraday: nothing on this server for Nairobi stocks', nse.candles.length === 0 && nse.reason === 'no-source');
    }
    check('candles: signed out refused', (await client()('GET', 'market/candles?symbol=BTCUSD&tf=1h')).status === 401);
    check('candles: unknown timeframe refused', (await m('GET', 'market/candles?symbol=BTCUSD&tf=2h')).status === 400);
    check('candles: symbol required', (await m('GET', 'market/candles?tf=1h')).status === 400);
    r = await m('GET', 'market/candles?symbol=BTCUSD&tf=1h');
    check('candles: Pyth bars where the key may read the feed', r.status === 200 && r.body.source === 'Pyth' && r.body.tf === '1h' && r.body.candles.length === 3 && Number.isInteger(r.body.candles[0].t), JSON.stringify(r.body));
    r = await m('GET', 'market/candles?symbol=EURUSD&tf=15m');
    {
      const { sessionOf, marketOpenAt } = await import('../src/lib/candles.js');
      const fxs = sessionOf({ cls: 'forex' });
      check('candles: forex bars outside the weekend break only, no volume', r.status === 200 && r.body.candles.every((b) => marketOpenAt(b.t * 1000, fxs) !== false && b.volume === null), JSON.stringify(r.body));
    }
    r = await m('GET', 'market/search?q=amd');
    check('search: Pyth catalogue', r.status === 200 && r.body.results.some((x) => x.symbol === 'P:Equity.US.AMD/USD' && x.cls === 'stocks' && x.available === false));
    r = await m('GET', 'market/search?q=safari');
    check('search: Nairobi stocks by name', r.body.results[0]?.symbol === 'SCOM' && r.body.results[0].market === 'NSE');
    r = await m('GET', 'market/search?q=gold');
    check('search: built-in instruments by name', r.body.results[0]?.symbol === 'XAUUSD');

    r = await m('GET', 'market/briefing');
    check('briefing: global overview with no watchlist or trades', r.status === 200 && r.body.personalized === false && /Market summary/.test(r.body.text) && /first trade/.test(r.body.text), r.status);
    check('briefing: falls back to the fact template without a model', r.body.generatedBy === 'template');
    check('briefing: market mood from the markets with prices', !!r.body.mood?.label && r.body.mood.signals.some((s) => s.key === 'crypto' && s.symbol === 'BTCUSD') && typeof r.body.mood.explain === 'string' && r.body.mood.explain.length > 10, JSON.stringify(r.body.mood));
    check('briefing: no main instrument without a watchlist or trades', r.body.main === null);
    check('briefing: what to keep an eye on, including what would change the mood', Array.isArray(r.body.watch) && r.body.watch.some((w) => w.kind === 'warning'), JSON.stringify(r.body.watch));
    r = await m('POST', 'entities/WatchlistItem', { symbol: 'BTCUSD', name: 'Bitcoin', label: 'BTC', asset_class: 'crypto', market: 'Crypto' });
    check('watchlist: add any instrument', r.status === 201 && r.body.symbol === 'BTCUSD', r.status);
    check('watchlist: same symbol twice refused', (await m('POST', 'entities/WatchlistItem', { symbol: 'BTCUSD' })).status === 409);
    check('watchlist: private to its owner', !(await b('GET', 'entities/WatchlistItem')).body.some((w) => w.symbol === 'BTCUSD' && w.created_by === mail('market')));
    await m('POST', 'entities/Trade', { symbol: 'EURUSD', status: 'closed', pnl: 120, entry_date: new Date().toISOString(), exit_date: new Date().toISOString() });
    r = await m('GET', 'market/briefing');
    check('briefing: personalised to watchlist and trades', r.body.personalized === true && r.body.focus.includes('BTCUSD') && r.body.focus.includes('EURUSD') && /1 closed trade/.test(r.body.text), JSON.stringify(r.body.focus));
    check('briefing: main instrument is the first watched, with a note', r.body.main?.symbol === 'BTCUSD' && r.body.main.price === 45000 && /today/.test(r.body.main.note) && 'support' in r.body.main && 'resistance' in r.body.main, JSON.stringify(r.body.main));
    check('briefing: the user\'s markets marked in the mood table', r.body.mood?.signals.find((s) => s.key === 'crypto')?.yours === true);

    console.log('economic calendar and news');
    check('calendar: signed out refused', (await client()('GET', 'market/calendar')).status === 401);
    r = await m('GET', 'market/calendar');
    const cpi = r.body?.events?.find((e) => e.title === 'CPI y/y');
    check('calendar: served from Finnhub with actual values', r.status === 200 && r.body.source === 'Finnhub' && r.body.hasActuals === true, JSON.stringify(r.body).slice(0, 200));
    check('calendar: event normalised (currency, flag, impact, A/F/P)', cpi?.currency === 'USD' && cpi.country === 'US' && cpi.impact === 'high' && cpi.actual === '3.1%' && cpi.forecast === '3%' && cpi.previous === '2.9%', JSON.stringify(cpi));
    check('calendar: low-impact events kept for the filter', r.body.events.some((e) => e.currency === 'JPY' && e.impact === 'low'));
    check('calendar: euro-area country mapped to EUR', r.body.events.some((e) => e.title === 'German Ifo Business Climate' && e.currency === 'EUR' && e.country === 'DE' && e.actual === null && e.forecast === '88.5'));
    check('calendar: refreshes every 2 minutes around a release', r.body.refreshSeconds === 120, r.body.refreshSeconds);

    r = await m('GET', 'market/news');
    const items = r.body?.items || [];
    const gold = items.find((h) => h.url === 'https://example.test/gold');
    check('news: RSS and Finnhub headlines served', r.status === 200 && r.body.sources.includes('Finnhub') && r.body.sources.includes('E2E Feed'), JSON.stringify(r.body?.sources));
    check('news: entities decoded, tagged with gold and USD', gold?.title === 'Gold steadies as the dollar slips & yields ease' && gold.tags.symbols.includes('XAUUSD') && gold.tags.currencies.includes('USD'), JSON.stringify(gold));
    check('news: FX pair tagged', items.find((h) => h.url === 'https://example.test/eur')?.tags.symbols.includes('EURUSD'));
    check('news: company news tagged with its stock', items.find((h) => h.url === 'https://example.test/nv')?.tags.symbols.includes('NVDA'));
    check('news: same story from two sources shown once', items.filter((h) => h.title === 'Bitcoin climbs past record').length === 1);
    check('news: items without a date dropped', !items.some((h) => h.url === 'https://example.test/nodate'));
    check('news: newest first', items.every((h, i) => i === 0 || Date.parse(items[i - 1].publishedAt) >= Date.parse(h.publishedAt)));

    r = await m('GET', 'market/briefing?tz=UTC');
    check('briefing: mentions today\'s high-impact events', /Today's calendar/.test(r.body.text) && /came in at 3\.1% vs 3% forecast \(beat\)/.test(r.body.text) && /Fed Chair Powell Speaks at \d\d:\d\d/.test(r.body.text), r.body.text);
    check('briefing: released result and next event in Keep an eye on', r.body.watch.some((w) => w.kind === 'result' && /CPI y\/y/.test(w.title) && /3\.1% vs 3% forecast \(beat\)/.test(w.text)) && r.body.watch.some((w) => w.kind === 'event' && /Fed Chair Powell Speaks/.test(w.title) && /^\d\d:\d\d$/.test(w.time)), JSON.stringify(r.body.watch));
    {
      const { createBriefing } = await import('../server/briefing.js');
      let calls = 0;
      let sent = null;
      let answer = () => ({ stop_reason: 'end_turn', model: 'stub-model', content: [{ type: 'text', text: JSON.stringify({ explain: 'Investors are buying bitcoin.', focus_note: 'Bitcoin is higher today.' }) }] });
      const stub = { beta: { messages: { create: async (p) => { calls++; sent = p; return answer(p); } } } };
      const { createMarket } = await import('../server/market.js');
      const sameMarket = createMarket({ db, apiKey: 'e2e-eodhd-key', pythKey: 'e2e-pyth-key', fetchImpl: marketFetch, cachePrefix: MARKET_CACHE });
      const brief = createBriefing({ db, market: sameMarket, client: stub });
      const out = await brief({ email: mail('market') }, { tz: 'UTC' });
      check('briefing AI: explanations from Claude, JSON schema output, fallback on', out?.generatedBy === 'claude' && out.mood.explain === 'Investors are buying bitcoin.' && out.main.note === 'Bitcoin is higher today.'
        && sent?.output_config?.format?.type === 'json_schema' && sent.fallbacks === 'default', JSON.stringify(out?.mood?.explain));
      await brief({ email: mail('market') }, { tz: 'UTC' });
      check('briefing AI: kept while the mood is unchanged', calls === 1, calls);
      answer = () => ({ stop_reason: 'refusal', content: [] });
      const refused = await createBriefing({ db, market: sameMarket, client: stub })({ email: mail('market') }, { tz: 'UTC' });
      check('briefing AI: a declined request falls back to the template', refused.generatedBy === 'template' && refused.mood.explain.length > 10);
    }

    console.log('news about the user\'s instruments');
    check('my-news: signed out refused', (await client()('GET', 'market/my-news')).status === 401);
    r = await m('GET', 'market/my-news');
    const mine = r.body?.instruments || [];
    const btc = mine.find((i) => i.symbol === 'BTCUSD');
    const eur = mine.find((i) => i.symbol === 'EURUSD');
    check('my-news: watchlist first, then journaled instruments', r.status === 200 && mine[0]?.symbol === 'BTCUSD' && btc?.from === 'watchlist' && eur?.from === 'journal' && eur.journaled === true, JSON.stringify(mine.map((i) => [i.symbol, i.from])));
    check('my-news: headlines matched to each instrument', btc?.headlines.some((h) => h.title === 'Bitcoin climbs past record' && h.direct) && eur?.headlines[0]?.url === 'https://example.test/eur' && eur.headlines[0].direct
      && !btc.headlines.some((h) => h.url === 'https://example.test/eur'), JSON.stringify({ btc: btc?.headlines, eur: eur?.headlines }));
    check('my-news: template summary without a model, citing its source', btc?.summary?.by === 'template' && /\[1\]/.test(btc.summary.text) && btc.summary.sources[0]?.url === btc.headlines[0].url && !Number.isNaN(Date.parse(btc.summary.at)), JSON.stringify(btc?.summary));

    {
      const { createNews } = await import('../server/news.js');
      const { createInstrumentNews } = await import('../server/instrumentNews.js');
      const sameNews = createNews({ db, finnhubKey: 'e2e-finnhub-key', fetchImpl: marketFetch, cachePrefix: MARKET_CACHE, feeds: [{ url: 'https://feeds.e2e.test/rss', source: 'E2E Feed', hint: 'forex' }] });
      let calls = 0;
      let sent = null;
      let answer = (p) => ({ stop_reason: 'end_turn', model: 'stub-model', content: [{ type: 'text', text: JSON.stringify({ summaries: p.messages[0].content.includes('BTCUSD') ? [{ symbol: 'BTCUSD', summary: 'Bitcoin set a record [1][9].' }, { symbol: 'EURUSD', summary: 'The euro rose after ECB comments [1].' }] : [] }) }] });
      const stub = { beta: { messages: { create: async (p) => { calls++; sent = p; return answer(p); } } } };
      const ai = createInstrumentNews({ db, news: sameNews, client: stub });
      const out = await ai({ email: mail('market') });
      const b2 = out.instruments.find((i) => i.symbol === 'BTCUSD');
      check('my-news AI: one call for all instruments, JSON schema output, fallback on', calls === 1 && sent?.output_config?.format?.type === 'json_schema' && sent.fallbacks === 'default' && sent.betas?.includes('server-side-fallback-2026-07-01'));
      check('my-news AI: summary kept, citation to a missing headline removed', b2?.summary?.by === 'claude' && b2.summary.text === 'Bitcoin set a record [1].' && b2.summary.model === 'stub-model', JSON.stringify(b2?.summary));
      await ai({ email: mail('market') });
      check('my-news AI: summaries cached, not rewritten on every request', calls === 1, calls);
      answer = () => ({ stop_reason: 'refusal', content: [] });
      const ai2 = createInstrumentNews({ db, news: sameNews, client: stub });
      const refused = await ai2({ email: mail('market') });
      check('my-news AI: a declined request falls back to the template', refused.instruments.find((i) => i.symbol === 'BTCUSD')?.summary?.by === 'template');
    }

    const { createNews } = await import('../server/news.js');
    const ffOnly = createNews({
      db, finnhubKey: 'no-calendar-plan', cachePrefix: `${MARKET_CACHE}ff:`, feeds: [],
      fetchImpl: async (url) => { const h = new URL(url).host; return h === 'finnhub.io' ? reply(403, { error: 'You don\'t have access to this resource.' }) : h === 'nfs.faireconomy.media' ? reply(200, FF_ROWS) : reply(404, {}); },
    });
    const ff = await ffOnly.calendar();
    check('calendar: Forex Factory when the Finnhub plan has no calendar', ff.source === 'Forex Factory' && ff.hasActuals === false && /Finnhub plan/.test(ff.note || '')
      && ff.events.some((e) => e.currency === 'GBP' && e.country === 'GB' && e.impact === 'high' && e.forecast === '4.6%' && e.actual === null)
      && ff.events.some((e) => e.impact === 'holiday'), JSON.stringify(ff).slice(0, 300));

    await db(`insert into market_cache (key, data) values ($1, $2)`, [`${MARKET_CACHE}down:news:calendar:v1`, JSON.stringify({ source: 'Forex Factory', fetchedAt: Date.now() - 3 * 3600_000, events: [{ id: 'x', time: new Date(tUp).toISOString(), currency: 'USD', country: 'US', title: 'Saved event', impact: 'high', actual: null, forecast: null, previous: null, source: 'Forex Factory' }] })]);
    const down = createNews({ db, cachePrefix: `${MARKET_CACHE}down:`, feeds: [{ url: 'https://feeds.e2e.test/down', source: 'Down', hint: null }], fetchImpl: async () => { throw new Error('network down'); } });
    const dc = await down.calendar();
    check('calendar: provider down, last saved events shown as delayed', dc.events.length === 1 && dc.stale === true && /network down/.test(dc.error || ''), JSON.stringify(dc).slice(0, 200));
    const dn = await down.headlines();
    check('news: provider down, no crash and the error is reported', dn.items.length === 0 && /network down/.test(dn.error || ''));

    // The EODHD budget: with 18 of 20 daily calls used, nothing more is spent.
    const { createEodhd } = await import('../server/eodhd.js');
    let spent = 0;
    const tight = createEodhd({ apiKey: 'x', fetchImpl: async (url) => (new URL(url).pathname === '/api/user' ? reply(200, { dailyRateLimit: 20, apiRequests: 18, apiRequestsDate: day(0) }) : (spent++, reply(200, []))) });
    await tight.refresh([{ symbol: 'USDKES', code: 'USDKES.FOREX', priority: 1, live: true }, { symbol: 'SCOM', code: 'SAFARI.XNAI', priority: 3, live: false }]);
    check('eodhd: stays inside the daily budget', spent === 0 && tight.quote('USDKES') === null);
  }

  if (existsSync(path.join(dist, 'index.html'))) {
    console.log('built app (dist/)');
    const page = await fetch(`${base}/Journal`);
    check('app route serves index.html', page.status === 200 && (await page.text()).includes('<div id="root">'));
    check('missing asset is 404', (await fetch(`${base}/assets/nope.js`)).status === 404);
    const sneaky = await fetch(`${base}/..%2f.env.local`);
    check('cannot read files outside dist', !(await sneaky.text()).includes('DATABASE_URL'));
  }
} catch (e) {
  failed++;
  console.log(`  FAIL crashed: ${e.message}`);
} finally {
  await db('delete from app_user where email = any($1)', [[...created]]).catch((e) => console.log('cleanup failed:', e.message));
  await db('delete from market_cache where key like $1', [`${MARKET_CACHE}%`]).catch(() => {});
  server.close();
  await pool.end();
  console.log(`\n${passed} passed, ${failed} failed (test accounts removed)`);
  process.exitCode = failed ? 1 : 0;
}
