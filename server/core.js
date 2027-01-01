/**
 * Traide Markets API: accounts, sign-in sessions and the app's data, stored in Postgres (Neon).
 *
 * createApi({ db, adminEmails, secureCookies }) returns handle(request) -> response, with
 *   request  = { method, path, query, headers, body }   (path without the /api prefix)
 *   response = { status, headers, body }
 * db(text, params) must run one parameterized query and resolve to its rows.
 *
 * Every rule the browser used to enforce (owner-only, admin-only, read-open) is enforced here.
 */
import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import TABLES from './tables.js';
import { calculateTradeDerivedFields } from './tradeCalculations.js';
import { createMarket, TF_SECONDS } from './market.js';
import { createBriefing } from './briefing.js';
import { createNews } from './news.js';
import { createInstrumentNews } from './instrumentNews.js';
import { verifyGoogleIdToken } from './google.js';
import { createLessonDrafter } from './lessonDraft.js';
import { createTradeParser } from './tradeParser.js';

const scrypt = promisify(scryptCb);
const COOKIE = 'traide_session';
const SESSION_DAYS = 30;
const SHORT_SESSION_HOURS = 24; // "Remember me" unticked: browser-session cookie, server session ends within a day
const MAX_FAILED = 5;
const LOCK_MINUTES = 15;
const MAX_LIMIT = 1000;
const MAX_BULK = 500;
const SYSTEM = new Set(['id', 'created_date', 'updated_date', 'created_by', 'extra']);
const PROFILE_COLUMNS = ['full_name', 'username', 'bio', 'profile_picture'];
const PROTECTED_PROFILE = new Set(['id', 'email', 'role', 'password', 'password_hash', 'google_sub', 'has_password', 'google', 'created_date', 'updated_date', 'failed_logins', 'locked_until', 'settings']);
const GOOGLE_RECENT_S = 10 * 60; // deleting an account with Google needs a sign-in from the last 10 minutes
// Fields a non-admin may not set to someone else's email.
const IDENTITY_FIELD = { SocialNotification: 'actor_email', Follow: 'follower_email', Report: 'reporter_email', SocialRoom: 'creator_email' };
// Counters any signed-in user may change on open rows they do not own (likes, comments, views...).
const COUNTER = /^[a-z_]+_count$/;
const ADMIN_WRITE_ONLY = new Set(['SocialRoom', 'ResearchSource', 'CourseTrack', 'Lesson']);
// Course content: non-admins only ever get published rows, and cannot write at all (not even counters).
const PUBLISHED_ONLY = new Set(['CourseTrack', 'Lesson']);

export class HttpError extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code; }
}
const fail = (status, message, code) => { throw new HttpError(status, message, code); };
const ident = (s) => `"${s.replace(/"/g, '""')}"`;
const sha256 = (s) => createHash('sha256').update(s).digest('hex');
const isEmail = (s) => typeof s === 'string' && s.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$${salt.toString('base64')}$${key.toString('base64')}`;
}
async function checkPassword(password, stored) {
  const [kind, n, salt, hash] = String(stored).split('$');
  if (kind !== 'scrypt') return false;
  const expected = Buffer.from(hash, 'base64');
  const key = await scrypt(password, Buffer.from(salt, 'base64'), expected.length, { N: Number(n), r: 8, p: 1 });
  return timingSafeEqual(key, expected);
}
// Used when the email is unknown, so a wrong email takes as long as a wrong password.
const DUMMY_HASH = hashPassword(randomBytes(12).toString('hex'));

function parseCookies(header = '') {
  return Object.fromEntries(header.split(';').map((p) => p.trim().split('=')).filter(([k, v]) => k && v).map(([k, v]) => [k, decodeURIComponent(v)]));
}

export function createApi({ db, adminEmails = [], secureCookies = true, market: marketOptions, ai = {}, googleClientId = null, fetchImpl = fetch, lessonDrafter = null, tradeParser = null }) {
  const drafter = lessonDrafter || createLessonDrafter({ ai });
  const parser = tradeParser || createTradeParser({ ai });
  // Crypto prices need no key (public exchanges), so the market exists even without any price keys.
  const market = marketOptions?.market || (marketOptions ? createMarket({ db, ...marketOptions }) : null);
  // Calendar and news need no key of their own (free sources), so they exist even without price keys.
  const news = marketOptions?.news || createNews({
    db, finnhubKey: marketOptions?.finnhubKey || null, fetchImpl: marketOptions?.fetchImpl, cachePrefix: marketOptions?.cachePrefix, feeds: marketOptions?.feeds,
  });
  const briefing = market ? createBriefing({ db, market, ai, news }) : null;
  const myNews = marketOptions?.myNews || createInstrumentNews({ db, news, market, ai });
  const admins = new Set(adminEmails.map((e) => e.trim().toLowerCase()).filter(Boolean));
  const columnCache = new Map();

  // maxAge null = no Max-Age: the browser drops the cookie when it closes.
  const cookie = (value, maxAge) =>
    `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax${maxAge == null ? '' : `; Max-Age=${maxAge}`}${secureCookies ? '; Secure' : ''}`;

  async function columns(table) {
    if (!columnCache.has(table)) {
      const rows = await db(
        `select column_name, data_type from information_schema.columns where table_schema = 'public' and table_name = $1`, [table]);
      if (!rows.length) fail(500, `Table ${table} is missing. Run "npm run migrate" first.`);
      columnCache.set(table, new Map(rows.map((r) => [r.column_name, r.data_type])));
    }
    return columnCache.get(table);
  }

  // ---- users & sessions ---------------------------------------------------
  const publicUser = (u) => ({
    ...(u.settings || {}),
    id: u.id, email: u.email, role: u.role, full_name: u.full_name, username: u.username,
    bio: u.bio, profile_picture: u.profile_picture, created_date: u.created_date,
    has_password: !!u.password_hash, google: !!u.google_sub,
  });

  const google = (credential) => verifyGoogleIdToken(credential, { clientId: googleClientId, fetchImpl }).catch((e) => fail(401, e.message));

  async function startSession(user, remember = true) {
    const token = randomBytes(32).toString('base64url');
    const lifetime = remember ? `${SESSION_DAYS} days` : `${SHORT_SESSION_HOURS} hours`;
    await db(`insert into app_session (token_hash, user_id, expires_at) values ($1, $2, now() + interval '${lifetime}')`, [sha256(token), user.id]);
    db(`delete from app_session where expires_at < now()`, []).catch(() => {});
    return cookie(token, remember ? SESSION_DAYS * 86400 : null);
  }

  async function currentUser(headers) {
    const token = parseCookies(headers.cookie)[COOKIE];
    if (!token) return null;
    const rows = await db(
      `select u.* from app_session s join app_user u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()`, [sha256(token)]);
    return rows[0] || null;
  }

  async function signup(body) {
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');
    if (!isEmail(email)) fail(400, 'Enter a valid email address.');
    if (password.length < 10) fail(400, 'Use a password of at least 10 characters.');
    if (password.length > 200) fail(400, 'That password is too long.');
    const full_name = String(body?.full_name || '').trim().slice(0, 120) || null;
    const role = admins.has(email) ? 'admin' : 'user';
    const rows = await db(
      `insert into app_user (email, password_hash, full_name, role) values ($1, $2, $3, $4) on conflict (email) do nothing returning *`,
      [email, await hashPassword(password), full_name, role]);
    if (!rows.length) fail(409, 'An account with this email already exists. Sign in instead.');
    return { status: 201, headers: { 'Set-Cookie': await startSession(rows[0]) }, body: publicUser(rows[0]) };
  }

  async function login(body) {
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '').slice(0, 200);
    const [user] = await db(`select * from app_user where email = $1`, [email]);
    if (!user) { await checkPassword(password, await DUMMY_HASH); fail(401, 'Wrong email or password.'); }
    if (user.locked_until && new Date(user.locked_until) > new Date()) fail(429, `Too many failed attempts. Try again in ${LOCK_MINUTES} minutes.`);
    if (!user.password_hash) fail(401, 'This account uses Google sign-in. Use the Google button below.');
    if (!(await checkPassword(password, user.password_hash))) {
      await db(
        `update app_user set failed_logins = failed_logins + 1,
           locked_until = case when failed_logins + 1 >= ${MAX_FAILED} then now() + interval '${LOCK_MINUTES} minutes' else null end
         where id = $1`, [user.id]);
      fail(401, 'Wrong email or password.');
    }
    // Promote listed admins; keep everyone else's role as stored.
    const role = admins.has(email) ? 'admin' : user.role;
    const [fresh] = await db(`update app_user set failed_logins = 0, locked_until = null, role = $2 where id = $1 returning *`, [user.id, role]);
    return { status: 200, headers: { 'Set-Cookie': await startSession(fresh, body?.remember !== false) }, body: publicUser(fresh) };
  }

  async function logout(headers) {
    const token = parseCookies(headers.cookie)[COOKIE];
    if (token) await db(`delete from app_session where token_hash = $1`, [sha256(token)]);
    return { status: 200, headers: { 'Set-Cookie': cookie('', 0) }, body: { ok: true } };
  }

  /**
   * Sign in with Google. Matches the account on Google's permanent ID. Failing that, if an account with
   * the same email exists, links Google to it, but only with that account's password: sign-up does not
   * verify emails, so someone else could have registered this address first (account pre-hijacking).
   * Failing both, creates a new account with no password.
   */
  async function googleSignIn(body) {
    const g = await google(body?.credential);
    const email = String(g.email).trim().toLowerCase();
    if (!isEmail(email)) fail(400, 'Your Google account has no usable email address.');
    let [user] = await db(`select * from app_user where google_sub = $1`, [g.sub]);
    if (!user) {
      const [byEmail] = await db(`select * from app_user where email = $1`, [email]);
      if (byEmail?.google_sub) fail(409, 'This email is already linked to a different Google account.');
      if (byEmail) {
        if (byEmail.locked_until && new Date(byEmail.locked_until) > new Date()) fail(429, `Too many failed attempts. Try again in ${LOCK_MINUTES} minutes.`);
        const password = String(body?.password || '').slice(0, 200);
        if (!password) fail(409, `You already have an account with ${email}. Enter its password once to link Google to it.`, 'link_password');
        if (!(await checkPassword(password, byEmail.password_hash))) {
          await db(
            `update app_user set failed_logins = failed_logins + 1,
               locked_until = case when failed_logins + 1 >= ${MAX_FAILED} then now() + interval '${LOCK_MINUTES} minutes' else null end
             where id = $1`, [byEmail.id]);
          fail(401, 'That password is not right.', 'link_password');
        }
        [user] = await db(`update app_user set google_sub = $2 where id = $1 and google_sub is null returning *`, [byEmail.id, g.sub]);
        if (!user) fail(409, 'This email is already linked to a different Google account.');
      }
    }
    if (!user) {
      const full_name = String(g.name || '').trim().slice(0, 120) || null;
      const picture = /^https:\/\/[^\s]+$/.test(g.picture || '') ? g.picture.slice(0, 2000) : null;
      [user] = await db(
        `insert into app_user (email, password_hash, full_name, role, google_sub, profile_picture) values ($1, null, $2, $3, $4, $5)
         on conflict do nothing returning *`, [email, full_name, admins.has(email) ? 'admin' : 'user', g.sub, picture]);
      if (!user) fail(409, 'That account was just created. Try again.');
    }
    const role = admins.has(user.email) ? 'admin' : user.role;
    const [fresh] = await db(`update app_user set failed_logins = 0, locked_until = null, role = $2 where id = $1 returning *`, [user.id, role]);
    return { status: 200, headers: { 'Set-Cookie': await startSession(fresh, body?.remember !== false) }, body: publicUser(fresh) };
  }

  async function updateMe(user, patch) {
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) fail(400, 'Send an object.');
    const cols = {};
    const settings = { ...(user.settings || {}) };
    for (const [k, v] of Object.entries(patch)) {
      if (PROTECTED_PROFILE.has(k)) continue;
      if (PROFILE_COLUMNS.includes(k)) cols[k] = v == null ? null : String(v);
      else settings[k] = v;
    }
    if (JSON.stringify(settings).length > 50_000) fail(413, 'Profile settings are too large.');
    if (cols.profile_picture && cols.profile_picture.length > 2_100_000) fail(413, 'Profile picture is too large.');
    const keys = Object.keys(cols);
    const sets = [...keys.map((k, i) => `${ident(k)} = $${i + 2}`), `settings = $${keys.length + 2}`];
    try {
      const [fresh] = await db(`update app_user set ${sets.join(', ')} where id = $1 returning *`, [user.id, ...keys.map((k) => cols[k]), JSON.stringify(settings)]);
      return publicUser(fresh);
    } catch (e) {
      if (/username/.test(e.message) && /unique|duplicate/i.test(e.message)) fail(409, 'That username is taken.');
      throw e;
    }
  }

  /**
   * Deletes the account and everything it created (every table cascades on created_by), plus the rows
   * other people hold that point at this user: follows of them, notifications to them, mutes of them.
   * Needs the current password, so a borrowed signed-in phone cannot do it.
   */
  async function deleteAccount(user, body) {
    const password = String(body?.password || '').slice(0, 200);
    if (body?.confirm !== 'DELETE') fail(400, 'Type DELETE to confirm.');
    if (body?.google_credential) {
      // Confirm with Google instead of a password (accounts created with Google have none).
      const g = await google(body.google_credential);
      if (!user.google_sub || g.sub !== user.google_sub) fail(403, 'That is not the Google account linked to this account.');
      if (!(g.iat > Date.now() / 1000 - GOOGLE_RECENT_S)) fail(403, 'Confirm with Google again.');
    } else if (user.locked_until && new Date(user.locked_until) > new Date()) {
      fail(429, `Too many failed attempts. Try again in ${LOCK_MINUTES} minutes.`);
    } else if (!password || !(await checkPassword(password, user.password_hash))) {
      // Same counter as sign-in, so a stolen session cannot guess the password here.
      await db(
        `update app_user set failed_logins = failed_logins + 1,
           locked_until = case when failed_logins + 1 >= ${MAX_FAILED} then now() + interval '${LOCK_MINUTES} minutes' else null end
         where id = $1`, [user.id]);
      fail(403, 'That password is not right.');
    }
    await db(`delete from follow where following_email = $1 or follower_email = $1`, [user.email]);
    await db(`delete from social_notification where user_email = $1 or actor_email = $1`, [user.email]);
    await db(`delete from muted_user where muted_email = $1`, [user.email]);
    await db(`delete from app_user where id = $1`, [user.id]);
    return { status: 200, headers: { 'Set-Cookie': cookie('', 0) }, body: { deleted: true } };
  }

  // ---- entities -----------------------------------------------------------
  function entity(name) {
    const def = Object.hasOwn(TABLES, name) ? TABLES[name] : null;
    if (!def) fail(404, `Unknown entity ${name}`);
    return { name, ...def };
  }

  function readScope(ent, user) {
    const admin = user.role === 'admin';
    if (ent.access === 'admin' && !admin) fail(403, `${ent.name}: admin access required`);
    if (ent.access === 'owner' || (ent.name === 'Report' && !admin)) return { sql: 'created_by = $1', params: [user.email] };
    if (PUBLISHED_ONLY.has(ent.name) && !admin) return { sql: `status = 'published'`, params: [] };
    return { sql: 'true', params: [] };
  }

  const toRow = (cols) => (r) => {
    const { extra, ...rest } = r;
    for (const [k, v] of Object.entries(rest)) {
      if (cols.get(k) === 'date' && v instanceof Date) rest[k] = v.toISOString().slice(0, 10);
    }
    return { ...(extra || {}), ...rest };
  };

  function coerce(type, v) {
    if (v === undefined) return undefined;
    if (v === null) return null;
    if (type === 'double precision') {
      if (v === '') return null;
      const n = Number(v);
      if (!Number.isFinite(n)) fail(400, `Expected a number, got ${JSON.stringify(v)}`);
      return n;
    }
    if (type === 'boolean') return v === true || v === 'true' || v === 1;
    if (type === 'ARRAY') return (Array.isArray(v) ? v : [v]).map((x) => (typeof x === 'string' ? x : JSON.stringify(x)));
    if (type === 'jsonb') return JSON.stringify(v);
    if ((type === 'date' || type.startsWith('timestamp')) && v === '') return null;
    return typeof v === 'string' ? v : JSON.stringify(v);
  }

  // Split client data into real columns and the extra bag.
  function split(cols, data) {
    const set = {};
    const extra = {};
    for (const [k, v] of Object.entries(data)) {
      if (SYSTEM.has(k)) continue;
      if (cols.has(k)) set[k] = coerce(cols.get(k), v);
      else extra[k] = v;
    }
    return { set, extra };
  }

  async function prepareTradeWrite(ent, data, existing = null) {
    if (ent.name !== 'Trade') return data;
    const merged = existing ? { ...existing, ...data } : data;
    let accountSize = finiteAccountSize(merged.account_size);
    if (accountSize == null && merged.account_id) {
      const [account] = await db(`select size from account where id = $1`, [merged.account_id]);
      accountSize = finiteAccountSize(account?.size);
    }
    const derived = calculateTradeDerivedFields(merged, accountSize);
    return {
      ...data,
      account_size: derived.account_size,
      risk_amount: derived.risk_amount,
      reward_risk: derived.reward_risk,
      rr_ratio: derived.rr_ratio,
      lot_size: finiteAccountSize(data.quantity ?? merged.quantity),
    };
  }

  function finiteAccountSize(value) {
    if (value === '' || value == null) return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  function whereFor(cols, query, params) {
    const parts = [];
    const p = (v) => { params.push(v); return `$${params.length}`; };
    for (const [k, v] of Object.entries(query || {})) {
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)) fail(400, `Bad filter field ${k}`);
      const real = cols.has(k) && k !== 'extra';
      const type = cols.get(k);
      const col = real ? ident(k) : `(extra ->> ${p(k)})`;
      const val = (x) => (real ? coerce(type, x) : x == null ? null : String(x));
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        if ('$in' in v) { if (!Array.isArray(v.$in)) fail(400, '$in needs a list'); parts.push(`${col} = any(${p(v.$in.map(val))})`); }
        if ('$gte' in v) parts.push(`${col} >= ${p(val(v.$gte))}`);
        if ('$lte' in v) parts.push(`${col} <= ${p(val(v.$lte))}`);
        if ('$ne' in v) parts.push(`${col} is distinct from ${p(val(v.$ne))}`);
      } else if (real && type === 'ARRAY') {
        parts.push(`${p(String(v))} = any(${col})`);
      } else if (v === null) {
        parts.push(`${col} is null`);
      } else {
        parts.push(`${col} = ${p(val(v))}`);
      }
    }
    return parts;
  }

  async function list(ent, user, { q, sort, limit }) {
    const cols = await columns(ent.table);
    const scope = readScope(ent, user);
    const params = [...scope.params];
    const filter = q ? (() => { try { return JSON.parse(q); } catch { fail(400, 'Bad filter'); } })() : {};
    const where = [scope.sql, ...whereFor(cols, filter, params)];
    const s = String(sort || '-created_date');
    const desc = s.startsWith('-');
    const key = desc ? s.slice(1) : s;
    const order = cols.has(key) && key !== 'extra' ? ident(key) : 'created_date';
    const lim = Math.min(Math.max(Number(limit) || MAX_LIMIT, 1), MAX_LIMIT);
    const rows = await db(`select * from ${ident(ent.table)} where ${where.join(' and ')} order by ${order} ${desc ? 'desc' : 'asc'} nulls last, id limit ${lim}`, params);
    return rows.map(toRow(cols));
  }

  async function getOne(ent, user, id) {
    const cols = await columns(ent.table);
    const scope = readScope(ent, user);
    const rows = await db(`select * from ${ident(ent.table)} where ${scope.sql} and id = $${scope.params.length + 1}`, [...scope.params, id]);
    if (!rows.length) fail(404, `${ent.name} ${id} not found`);
    return toRow(cols)(rows[0]);
  }

  // A past created_date is kept (imports and demo data carry their real history);
  // anything unreadable or in the future is replaced by the server's clock.
  const pastDate = (v) => {
    const t = typeof v === 'string' ? Date.parse(v) : NaN;
    return Number.isFinite(t) && t <= Date.now() + 60_000 ? new Date(t).toISOString() : undefined;
  };

  // trusted: only for the seed command, never reachable over HTTP. Keeps created_by as given.
  async function create(ent, user, items, { trusted = false } = {}) {
    const admin = user.role === 'admin';
    if ((ent.access === 'admin' || ADMIN_WRITE_ONLY.has(ent.name)) && !admin) fail(403, `${ent.name}: admin access required`);
    const cols = await columns(ent.table);
    const out = [];
    for (const input of items) {
      const data = await prepareTradeWrite(ent, input);
      if (!data || typeof data !== 'object' || Array.isArray(data)) fail(400, 'Each record must be an object.');
      const { set, extra } = split(cols, data);
      // Who did this: forced for normal users, filled in when missing for admins.
      const who = trusted && isEmail(data.created_by) ? data.created_by : user.email;
      const own = (field) => { if (!admin || !set[field]) set[field] = who; };
      if (cols.has('user_email') && ent.name !== 'SocialNotification') own('user_email');
      if (IDENTITY_FIELD[ent.name]) own(IDENTITY_FIELD[ent.name]);
      if (typeof data.id === 'string' && /^[A-Za-z0-9_-]{6,64}$/.test(data.id)) set.id = data.id;
      set.created_by = who;
      const when = pastDate(data.created_date);
      if (when) set.created_date = when;
      set.extra = JSON.stringify(extra);
      const keys = Object.keys(set);
      const rows = await db(
        `insert into ${ident(ent.table)} (${keys.map(ident).join(', ')}) values (${keys.map((_, i) => `$${i + 1}`).join(', ')}) on conflict (id) do nothing returning *`,
        keys.map((k) => set[k]));
      if (rows[0]) out.push(toRow(cols)(rows[0]));
    }
    return out;
  }

  async function writable(ent, user, id) {
    const [row] = await db(`select * from ${ident(ent.table)} where id = $1`, [id]);
    const admin = user.role === 'admin';
    if (!row || (ent.access === 'owner' && row.created_by !== user.email && !admin)) fail(404, `${ent.name} ${id} not found`);
    if (admin) return { row, full: true };
    if (ent.access === 'admin' || PUBLISHED_ONLY.has(ent.name)) fail(403, `${ent.name}: admin access required`);
    if (row.created_by === user.email && !ADMIN_WRITE_ONLY.has(ent.name)) return { row, full: true };
    if (ent.access === 'open') return { row, full: false };
    fail(403, `${ent.name}: not permitted`);
  }

  async function update(ent, user, id, patch) {
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) fail(400, 'Send an object.');
    const cols = await columns(ent.table);
    const { row, full } = await writable(ent, user, id);
    if (!full && !Object.keys(patch).every((k) => COUNTER.test(k))) fail(403, `${ent.name}: not permitted`);
    const prepared = await prepareTradeWrite(ent, patch, toRow(cols)(row));
    const { set, extra } = split(cols, prepared);
    if (user.role !== 'admin') {
      delete set.user_email;
      if (IDENTITY_FIELD[ent.name]) delete set[IDENTITY_FIELD[ent.name]];
    }
    set.extra = JSON.stringify({ ...(row.extra || {}), ...extra });
    const keys = Object.keys(set);
    const [fresh] = await db(
      `update ${ident(ent.table)} set ${keys.map((k, i) => `${ident(k)} = $${i + 2}`).join(', ')} where id = $1 returning *`,
      [id, ...keys.map((k) => set[k])]);
    return toRow(cols)(fresh);
  }

  async function remove(ent, user, id) {
    const { full } = await writable(ent, user, id);
    if (!full) fail(403, `${ent.name}: not permitted`);
    await db(`delete from ${ident(ent.table)} where id = $1`, [id]);
    return { id };
  }

  /** Deletes the user's own rows in every owner-only table ("Reset to demo data"). Nobody else's. */
  async function resetOwnData(user) {
    const deleted = {};
    for (const [name, def] of Object.entries(TABLES)) {
      // Guide progress is not trading data: a reset keeps the tours the user already finished.
      if (def.access !== 'owner' || name === 'UserOnboarding') continue;
      const rows = await db(`delete from ${ident(def.table)} where created_by = $1 returning id`, [user.email]);
      if (rows.length) deleted[name] = rows.length;
    }
    return { deleted };
  }

  // ---- router -------------------------------------------------------------
  async function handle({ method, path, query = {}, headers = {}, body }) {
    try {
      headers = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
      const seg = String(path || '').split('/').filter(Boolean).map(decodeURIComponent);
      // Blocks cross-site form posts: browsers cannot add this header from another site without CORS.
      if (method !== 'GET' && headers['x-traide'] !== '1') fail(403, 'Missing request header.');
      if (typeof body === 'string' && body) { try { body = JSON.parse(body); } catch { fail(400, 'Body must be JSON.'); } }

      if (seg[0] === 'auth') {
        if (seg[1] === 'signup' && method === 'POST') return await signup(body);
        if (seg[1] === 'login' && method === 'POST') return await login(body);
        if (seg[1] === 'google' && method === 'POST') return await googleSignIn(body);
        if (seg[1] === 'providers' && method === 'GET') return { status: 200, body: { google: googleClientId || null } };
        if (seg[1] === 'logout' && method === 'POST') return await logout(headers);
        if (seg[1] === 'delete' && method === 'POST') {
          const user = await currentUser(headers);
          if (!user) fail(401, 'Not signed in.');
          return await deleteAccount(user, body);
        }
        if (seg[1] === 'me') {
          const user = await currentUser(headers);
          if (!user) fail(401, 'Not signed in.');
          if (method === 'GET') return { status: 200, body: publicUser(user) };
          if (method === 'PATCH') return { status: 200, body: await updateMe(user, body) };
        }
        fail(404, 'Not found');
      }

      if (seg[0] === 'me' && seg[1] === 'reset' && method === 'POST') {
        const user = await currentUser(headers);
        if (!user) fail(401, 'Not signed in.');
        return { status: 200, body: await resetOwnData(user) };
      }

      if (seg[0] === 'entities' && seg[1]) {
        const user = await currentUser(headers);
        if (!user) fail(401, 'Not signed in.');
        const ent = entity(seg[1]);
        const id = seg[2];
        if (!id && method === 'GET') return { status: 200, body: await list(ent, user, query) };
        if (!id && method === 'POST') {
          const items = Array.isArray(body) ? body : [body];
          if (items.length > MAX_BULK) fail(413, `Send at most ${MAX_BULK} records at a time.`);
          const rows = await create(ent, user, items);
          return { status: 201, body: Array.isArray(body) ? rows : rows[0] ?? null };
        }
        if (id && method === 'GET') return { status: 200, body: await getOne(ent, user, id) };
        if (id && method === 'PATCH') return { status: 200, body: await update(ent, user, id, body) };
        if (id && method === 'DELETE') return { status: 200, body: await remove(ent, user, id) };
      }
      if (seg[0] === 'users' && seg[1] === 'profiles' && method === 'GET') {
        // Public display names for authors shown in Community. Never returns anything private.
        const user = await currentUser(headers);
        if (!user) fail(401, 'Not signed in.');
        const emails = [...new Set(String(query.emails || '').split(',').map((e) => e.trim().toLowerCase()).filter(isEmail))].slice(0, 200);
        if (!emails.length) return { status: 200, body: {} };
        const rows = await db(`select email, full_name, username, profile_picture from app_user where email = any($1)`, [emails]);
        return { status: 200, body: Object.fromEntries(rows.map((r) => [r.email, { full_name: r.full_name || r.username || r.email.split('@')[0], username: r.username || r.email.split('@')[0], profile_picture: r.profile_picture }])) };
      }
      if (seg[0] === 'market' && ['calendar', 'news', 'my-news'].includes(seg[1]) && method === 'GET') {
        // Economic calendar and headlines (server/news.js), and news about the user's own instruments
        // (server/instrumentNews.js). Signed-in users only, like prices.
        const user = await currentUser(headers);
        if (!user) fail(401, 'Not signed in.');
        if (seg[1] === 'my-news') return { status: 200, body: await myNews(user) };
        return { status: 200, body: seg[1] === 'calendar' ? await news.calendar() : await news.headlines() };
      }
      if (seg[0] === 'market' && ['quotes', 'history', 'live', 'candles', 'search', 'briefing'].includes(seg[1]) && method === 'GET') {
        // Real prices (server/market.js). Signed-in users only, so nobody else spends the API keys' quota.
        const user = await currentUser(headers);
        if (!user) fail(401, 'Not signed in.');
        if (!market) fail(503, 'Market data is not set up on this server.');
        // Extra symbols (a watchlist) on top of the built-in instruments; unknown ones are ignored.
        const symbols = String(query.symbols || '').split(',').map((s) => s.trim()).filter((s) => s && s.length <= 90).slice(0, 50);
        if (seg[1] === 'quotes') return { status: 200, body: await market.quotes(symbols) };
        if (seg[1] === 'history') return { status: 200, body: await market.history(symbols) };
        // Ticks for the chart on screen: only real-time prices, only the few symbols asked for.
        if (seg[1] === 'live') return { status: 200, body: await market.live(symbols.slice(0, 5)) };
        // Intraday candles for one chart: ?symbol=BTCUSD&tf=15m
        if (seg[1] === 'candles') {
          const tf = String(query.tf || '');
          if (!TF_SECONDS[tf]) fail(400, `tf must be one of ${Object.keys(TF_SECONDS).join(', ')}.`);
          const symbol = String(query.symbol || '').trim().slice(0, 90);
          if (!symbol) fail(400, 'symbol is required.');
          return { status: 200, body: await market.intraday(symbol, tf) };
        }
        if (seg[1] === 'search') return { status: 200, body: await market.search(String(query.q || '')) };
        return { status: 200, body: await briefing(user, { tz: String(query.tz || '').slice(0, 64) || null }) };
      }
      if (seg[0] === 'ai' && seg[1] === 'lesson-draft' && method === 'POST') {
        // Trading University "Draft from my notes": admins only; the result is always a draft.
        const user = await currentUser(headers);
        if (!user) fail(401, 'Not signed in.');
        if (user.role !== 'admin') fail(403, 'Lesson drafting is for admins.');
        if (!drafter.available()) fail(503, 'AI drafting is not set up on the server.', 'ai_unavailable');
        try {
          return { status: 200, body: await drafter.draft({ notes: body?.notes, track: String(body?.track || '').slice(0, 64), trackTitle: String(body?.trackTitle || '').slice(0, 200) }) };
        } catch (e) {
          if (e?.status) fail(e.status, e.message, e.status === 503 ? 'ai_unavailable' : undefined);
          throw e;
        }
      }
      if (seg[0] === 'ai' && seg[1] === 'trade-parse' && method === 'POST') {
        const user = await currentUser(headers);
        if (!user) fail(401, 'Not signed in.');
        if (!parser.available()) fail(503, 'AI trade parsing is not set up on this server.', 'ai_unavailable');
        try {
          return { status: 200, body: await parser.parse({
            transcript: body?.transcript,
            symbols: body?.symbols,
            accounts: body?.accounts,
            today: body?.today,
          }) };
        } catch (e) {
          if (e?.status) fail(e.status, e.message, e.status === 503 ? 'ai_unavailable' : undefined);
          throw e;
        }
      }
      if (seg[0] === 'health') return { status: 200, body: { ok: true } };
      fail(404, 'Not found');
    } catch (e) {
      if (e instanceof HttpError) return { status: e.status, body: e.code ? { error: e.message, code: e.code } : { error: e.message } };
      // Postgres "bad value" errors (for example a date the database cannot read) are the caller's mistake.
      if (typeof e?.code === 'string' && e.code.startsWith('22')) return { status: 400, body: { error: `Invalid value: ${e.message}` } };
      if (e?.code === '23505') return { status: 409, body: { error: 'That is already saved.', code: 'duplicate' } };
      console.error('[api]', e);
      return { status: 500, body: { error: 'Server error. Please try again.' } };
    }
  }

  /** For the seed command only: inserts rows as written, created_by included. Not an HTTP route. */
  handle.seedInsert = (name, rows) => create(entity(name), { email: 'seed@traide.local', role: 'admin' }, rows, { trusted: true });
  return handle;
}
