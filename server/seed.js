// Fills the database with demo data. Runs only when you ask for it; real sign-ups always start empty.
//
//   npm run seed -- --email you@example.com              demo data for an account that already exists
//   npm run seed -- --email demo@example.com --create    also create that account (asks for SEED_PASSWORD)
//   npm run seed -- --email you@example.com --replace    delete that account's own data first
//
// What it writes:
//   * that account's private journal: trades, accounts, notes, watchlist, emotions, learning...
//   * shared community content from six fictional members (accounts that cannot sign in), only once
//   * shared tables (rooms, research sources, strategy engine) only while they are empty
import { createServer } from 'vite';
import { ROOT, loadEnv, requireDatabaseUrl } from './env.js';
import { createPool, queryFn } from './db.js';
import { createApi } from './core.js';
import TABLES from './tables.js';

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const opt = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };

loadEnv();
const email = String(opt('email') || process.env.SEED_EMAIL || '').trim().toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Usage: npm run seed -- --email you@example.com [--create] [--replace]');
  process.exit(1);
}

const pool = createPool(requireDatabaseUrl());
const db = queryFn(pool);
const api = createApi({ db, adminEmails: [] });
const SHARED_ONCE = new Set(['SocialPost', 'SocialComment', 'Report']); // inserted together, linked by post id

async function main() {
  // The account to seed.
  let [user] = await db('select id, email from app_user where email = $1', [email]);
  if (!user) {
    if (!flag('create')) throw new Error(`No account for ${email}. Sign up in the app first, or add --create.`);
    const password = process.env.SEED_PASSWORD;
    if (!password || password.length < 10) throw new Error('With --create, set SEED_PASSWORD (10+ characters) in the environment or .env.local.');
    const res = await api({ method: 'POST', path: 'auth/signup', headers: { 'x-traide': '1' }, body: { email, password, full_name: 'Demo Trader' } });
    if (res.status !== 201) throw new Error(res.body.error);
    console.log(`created account ${email}`);
  }

  // Demo data, built by the same code the app uses (src/api/demoData.js).
  // configFile: false skips the React plugin, which only matters for pages (and is noisy here).
  const vite = await createServer({ configFile: false, root: ROOT, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] } });
  let data, members;
  try {
    ({ buildDemoData: data } = await vite.ssrLoadModule('/src/api/demoData.js'));
    ({ COMMUNITY_USERS: members } = await vite.ssrLoadModule('/src/api/communityUsers.js'));
  } finally {
    await vite.close();
  }
  data = data({ userEmail: email });

  // Fictional community members. 'disabled' is not a valid password hash, so nobody can sign in as them.
  for (const m of members) {
    await db(
      `insert into app_user (email, password_hash, full_name, username, bio) values ($1, 'disabled', $2, $3, $4)
       on conflict (email) do nothing`, [m.email, m.full_name, m.username, m.bio]);
  }

  // The account's own data.
  const owner = Object.keys(data).filter((n) => TABLES[n].access === 'owner');
  const existing = await db(`select (select count(*) from nse_trade where created_by = $1)::int + (select count(*) from trade where created_by = $1)::int as n`, [email]);
  if (flag('replace')) {
    for (const n of owner) await db(`delete from ${TABLES[n].table} where created_by = $1`, [email]);
  } else if (existing[0].n > 0) {
    console.log(`${email} already has trades, so their own data was left alone (add --replace to swap it for demo data).`);
    owner.length = 0;
  }
  const counts = {};
  for (const n of owner) counts[n] = (await api.seedInsert(n, data[n])).length;

  // Shared content.
  const demoPosts = await db(`select 1 from social_post where created_by like '%@demo.traide' limit 1`);
  for (const n of Object.keys(data).filter((x) => TABLES[x].access !== 'owner')) {
    if (SHARED_ONCE.has(n)) { if (demoPosts.length) continue; }
    else if ((await db(`select 1 from ${TABLES[n].table} limit 1`)).length) continue;
    counts[n] = (await api.seedInsert(n, data[n])).length;
  }

  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  console.log(`seeded ${total} records:`, Object.entries(counts).filter(([, c]) => c).map(([n, c]) => `${n} ${c}`).join(', ') || 'nothing new');
}

main()
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => pool.end());
