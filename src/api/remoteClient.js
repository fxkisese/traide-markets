/**
 * Server-backed client: same surface as localClient, but every record lives in the
 * Traide Markets API (server/core.js) and the Neon database behind it.
 * Sign-in uses an HttpOnly session cookie, so no token is ever readable by page scripts.
 */
import { runAI } from './aiEngine';
import { ENTITY_NAMES, ACCESS } from './localClient';

export { ENTITY_NAMES };

const listeners = new Set();
export const onDataChange = (fn) => (listeners.add(fn), () => listeners.delete(fn));
const notifyLocal = (entity) => listeners.forEach((fn) => fn(entity));
// Other tabs of this app hear about every write too, so an open dashboard updates at once.
// (Other devices pick changes up on their next poll or when the window regains focus.)
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('traide:data') : null;
channel?.addEventListener('message', (e) => { if (typeof e.data?.entity === 'string') notifyLocal(e.data.entity); });
const emit = (entity) => { notifyLocal(entity); try { channel?.postMessage({ entity }); } catch { /* ignore */ } };

export class ApiError extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code; }
}

async function request(method, path, { body, query } = {}) {
  const qs = query ? `?${new URLSearchParams(Object.entries(query).filter(([, v]) => v != null && v !== ''))}` : '';
  let res;
  try {
    res = await fetch(`/api/${path}${qs}`, {
      method,
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-Traide': '1' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || `Request failed (${res.status})`, data.code);
  return data;
}

function makeEntity(name) {
  const base = `entities/${encodeURIComponent(name)}`;
  return {
    name,
    list: (sort = '-created_date', limit) => request('GET', base, { query: { sort, limit } }),
    filter: (q = {}, sort = '-created_date', limit) => request('GET', base, { query: { q: JSON.stringify(q), sort, limit } }),
    get: (id) => request('GET', `${base}/${encodeURIComponent(id)}`),
    async create(data) { const row = await request('POST', base, { body: data }); emit(name); return row; },
    async bulkCreate(items, { silent = false } = {}) {
      const out = [];
      for (let i = 0; i < items.length; i += 500) out.push(...(await request('POST', base, { body: items.slice(i, i + 500) })));
      if (!silent) emit(name);
      return out;
    },
    async update(id, patch) { const row = await request('PATCH', `${base}/${encodeURIComponent(id)}`, { body: patch }); emit(name); return row; },
    async delete(id) { const row = await request('DELETE', `${base}/${encodeURIComponent(id)}`); emit(name); return row; },
  };
}

const entities = Object.fromEntries(ENTITY_NAMES.map((n) => [n, makeEntity(n)]));

/** Display names of other users (for posts and comments). */
export const getProfiles = (emails) => (emails.length ? request('GET', 'users/profiles', { query: { emails: emails.join(',') } }) : Promise.resolve({}));

export const base44 = {
  entities,
  auth: {
    async me() {
      try { return await request('GET', 'auth/me'); } catch (e) { if (e.status === 401) return null; throw e; }
    },
    async updateMe(patch) { const u = await request('PATCH', 'auth/me', { body: patch }); emit('User'); return u; },
    async login(email, password, { remember = true } = {}) { const u = await request('POST', 'auth/login', { body: { email, password, remember } }); emit('User'); return u; },
    /** Sign in with Google. password: only when linking Google to an existing password account. */
    async google(credential, { remember = true, password } = {}) { const u = await request('POST', 'auth/google', { body: { credential, remember, password } }); emit('User'); return u; },
    /** Which extra sign-in methods the server has set up: { google: clientId | null }. */
    providers: () => request('GET', 'auth/providers').catch(() => ({ google: null })),
    async signup(email, password, full_name) { const u = await request('POST', 'auth/signup', { body: { email, password, full_name } }); emit('User'); return u; },
    /** Permanently deletes the account and all its data. Needs the password (or a fresh Google sign-in); signs out on success. */
    async deleteAccount(password, { googleCredential } = {}) {
      await request('POST', 'auth/delete', { body: { password, google_credential: googleCredential, confirm: 'DELETE' } });
      window.location.href = '/';
    },
    isAuthenticated: async () => !!(await base44.auth.me()),
    async logout() {
      try { await request('POST', 'auth/logout'); } finally { window.location.href = '/'; }
    },
  },
  integrations: {
    Core: {
      async ParseTrade({ transcript, symbols, accounts, today } = {}) {
        return request('POST', 'ai/trade-parse', { body: { transcript, symbols, accounts, today } });
      },
      async InvokeLLM({ prompt, response_json_schema, task, context } = {}) {
        if (task === 'lesson_draft') {
          // Claude on the server writes the draft. Without a model configured there, the browser
          // builds a plain skeleton from the notes instead (aiEngine.js), marked as such.
          try {
            return await request('POST', 'ai/lesson-draft', { body: { notes: context?.notes, track: context?.track, trackTitle: context?.trackTitle } });
          } catch (e) {
            if (e.code !== 'ai_unavailable') throw e;
            const skeleton = await runAI(task, { prompt, schema: response_json_schema, ...context });
            return { ...skeleton, warnings: [`${e.message} You got a plain skeleton of your notes instead: rewrite the text in your own words and add 3 to 5 quiz questions.`] };
          }
        }
        await new Promise((r) => setTimeout(r, 450 + Math.random() * 650));
        return runAI(task, { prompt, schema: response_json_schema, ...context });
      },
      async UploadFile({ file }) {
        if (file.size > 1.5 * 1024 * 1024) throw new Error('Files over 1.5 MB cannot be uploaded yet.');
        const file_url = await new Promise((res, rej) => {
          const fr = new FileReader();
          fr.onload = () => res(fr.result);
          fr.onerror = rej;
          fr.readAsDataURL(file);
        });
        return { file_url };
      },
    },
  },
};

/** Everything this user can see, for the Profile export. */
export async function exportAll() {
  const out = { exported_at: new Date().toISOString(), user: await base44.auth.me(), entities: {} };
  for (const n of ENTITY_NAMES) {
    try { out.entities[n] = await entities[n].list('created_date'); } catch { /* admin-only tables for non-admins */ }
  }
  return out;
}

/**
 * The rows of an export that belong to the person who made it. Exports also hold other people's
 * rows (community posts, and the fictional demo members' posts in the old browser version):
 * those are left out, so nobody's posts get re-published under this account.
 */
function ownRows(data) {
  const owner = data?.user?.email;
  const out = {};
  for (const [n, rows] of Object.entries(data?.entities || {})) {
    if (!ENTITY_NAMES.includes(n) || !Array.isArray(rows)) continue;
    const mine = rows.filter((r) => r && typeof r === 'object' && (!owner || !r.created_by || r.created_by === owner));
    if (mine.length) out[n] = mine;
  }
  return out;
}

/** Upload a JSON export (for example, from the old browser-only version) into this account. */
export async function importAll(data) {
  let count = 0;
  for (const [n, rows] of Object.entries(ownRows(data))) {
    try { count += (await entities[n].bulkCreate(rows, { silent: true })).length; } catch (e) { console.warn(`[import] ${n}:`, e.message); }
  }
  emit('*');
  return count;
}

/** How many records an export would import (its maker's own rows). */
export const countImportable = (data) => Object.values(ownRows(data)).reduce((n, rows) => n + rows.length, 0);

// "Reset to demo data" refills the user's owner-only tables, except: notifications and follows
// (they point at demo community members, who exist only after "npm run seed") and supply/demand
// zones (in this mode they are drawn from real prices only; see starter.js).
const RESET_SKIP = new Set(['SocialNotification', 'Follow', 'SupplyDemandZone']);

/** Deletes this user's own data (never anyone else's) and fills it with fresh demo data. */
export async function resetToDemo(user) {
  await request('POST', 'me/reset');
  const { buildDemoData } = await import('./demoData');
  const data = buildDemoData({ userEmail: user.email });
  for (const n of ACCESS.owner) {
    if (!RESET_SKIP.has(n) && data[n]?.length) await entities[n].bulkCreate(data[n], { silent: true });
  }
  emit('*');
}
