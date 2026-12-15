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

const dist = path.join(ROOT, 'dist');
const server = createAppServer({
  handle: createApi({ db, adminEmails: [ADMIN], secureCookies: false, googleClientId: GOOGLE_CLIENT, fetchImpl: googleFetch }),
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
  check('demo members cannot sign in', (await client()('POST', 'auth/login', { email: 'wanjiru@demo.traide', password: 'disabled' })).status === 401);
  const again = await runNode(['server/seed.js', '--email', seedEmail], process.env);
  check('seeding twice does not duplicate', again.status === 0 && (await s('GET', 'entities/NSETrade')).body.length === seeded.length);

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
  server.close();
  await pool.end();
  console.log(`\n${passed} passed, ${failed} failed (test accounts removed)`);
  process.exitCode = failed ? 1 : 0;
}
