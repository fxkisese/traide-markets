/**
 * Local Base44-compatible client (demo mode: VITE_DATA_MODE=local). Data stays in this browser only.
 *
 * Mirrors the Base44 SDK surface used by the app:
 *   base44.entities.<Name>.list(sort, limit) / filter(query, sort, limit) / get / create / bulkCreate / update / delete
 *   base44.auth.me() / updateMe() / logout()
 *   base44.integrations.Core.InvokeLLM({ prompt, response_json_schema, task, context })
 *   base44.integrations.Core.UploadFile({ file })
 *
 * Data persists in localStorage, and the access rules from the blueprint
 * (owner-only, admin-only, read-open) are enforced here. To move to a real Base44
 * backend, replace this file with:
 *   import { createClient } from '@base44/sdk';
 *   export const base44 = createClient({ appId: import.meta.env.VITE_BASE44_APP_ID });
 */
import { runAI } from './aiEngine';

const PREFIX = 'traide:';
const USER_KEY = `${PREFIX}__user`;

const ACCESS = {
  owner: ['NSETrade', 'NSEWatchlist', 'WatchlistItem', 'Trade', 'Account', 'ChecklistItem', 'EmotionLog', 'Note', 'LearningProgress',
    'LearningProfile', 'SocialLike', 'SocialBookmark', 'SocialNotification', 'Follow', 'Alert', 'SignalRating',
    'NoteRating', 'MutedUser', 'MutedTopic', 'DashboardLayout', 'SupplyDemandZone', 'UserOnboarding'],
  open: ['SocialPost', 'SocialComment', 'SocialRoom', 'ResearchSource', 'Report', 'CourseTrack', 'Lesson'],
  admin: ['StrategySignal', 'StrategyConfig', 'BotRun', 'BotOrder', 'BotPosition', 'BotAuditLog'],
};
export { ACCESS };
// Same rules as server/core.js: only admins write these; non-admins only see published course content.
const ADMIN_WRITE_ONLY = ['SocialRoom', 'ResearchSource', 'CourseTrack', 'Lesson'];
const PUBLISHED_ONLY = ['CourseTrack', 'Lesson'];
export const ENTITY_NAMES = [...ACCESS.owner, ...ACCESS.open, ...ACCESS.admin];

const DEFAULT_USER = {
  id: 'u_local',
  email: 'trader@traide.local',
  full_name: 'Amani Otieno',
  role: 'admin',
  username: 'amani_trades',
  bio: 'Swing trader on the NSE. Banks, telcos, and patience.',
  profile_picture: '',
  trading_style: 'Swing',
  primary_markets: ['NSE', 'Forex'],
  experience: 'Intermediate',
  coach_mode: 'balanced',
  max_risk_per_trade: 2,
  max_daily_loss: 5000,
  max_weekly_loss: 15000,
  target_rr: 2,
  preferred_duration: 'Days–Weeks',
  account_balance_kes: 250000,
  created_date: new Date(Date.now() - 200 * 864e5).toISOString(),
};

const listeners = new Set();
export const onDataChange = (fn) => (listeners.add(fn), () => listeners.delete(fn));
const emit = (entity) => listeners.forEach((fn) => fn(entity));

const read = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn('[base44-local] storage write failed', e);
    throw new Error('Local storage is full. Export your data and remove large attachments.');
  }
};

const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
const delay = (v) => new Promise((r) => setTimeout(() => r(v), 60));

export const getCurrentUser = () => ({ ...DEFAULT_USER, ...read(USER_KEY, {}) });

const sorter = (sort) => {
  if (!sort) return null;
  const desc = sort.startsWith('-');
  const key = desc ? sort.slice(1) : sort;
  return (a, b) => {
    const va = a[key] ?? '';
    const vb = b[key] ?? '';
    if (va < vb) return desc ? 1 : -1;
    if (va > vb) return desc ? -1 : 1;
    return 0;
  };
};

const matches = (row, query = {}) =>
  Object.entries(query).every(([k, v]) => {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      if ('$in' in v) return v.$in.includes(row[k]);
      if ('$gte' in v && !(row[k] >= v.$gte)) return false;
      if ('$lte' in v && !(row[k] <= v.$lte)) return false;
      if ('$ne' in v) return row[k] !== v.$ne;
      return true;
    }
    if (Array.isArray(row[k])) return row[k].includes(v);
    return row[k] === v;
  });

function makeEntity(name) {
  const key = PREFIX + name;
  const kind = ACCESS.admin.includes(name) ? 'admin' : ACCESS.open.includes(name) ? 'open' : 'owner';

  const all = () => read(key, []);
  const visible = () => {
    const user = getCurrentUser();
    const rows = all();
    if (kind === 'admin') {
      if (user.role !== 'admin') throw new Error(`${name}: admin access required`);
      return rows;
    }
    if (kind === 'owner') return rows.filter((r) => r.created_by === user.email);
    if (name === 'Report' && user.role !== 'admin') return rows.filter((r) => r.created_by === user.email);
    if (PUBLISHED_ONLY.includes(name) && user.role !== 'admin') return rows.filter((r) => r.status === 'published');
    return rows;
  };
  const canWrite = (row) => {
    const user = getCurrentUser();
    if (user.role === 'admin') return true;
    if (kind === 'admin') return false;
    if (ADMIN_WRITE_ONLY.includes(name)) return false;
    return row.created_by === user.email;
  };

  return {
    name,
    async list(sort = '-created_date', limit) {
      const rows = [...visible()].sort(sorter(sort));
      return delay(limit ? rows.slice(0, limit) : rows);
    },
    async filter(query = {}, sort = '-created_date', limit) {
      const rows = visible().filter((r) => matches(r, query)).sort(sorter(sort));
      return delay(limit ? rows.slice(0, limit) : rows);
    },
    async get(id) {
      const row = visible().find((r) => r.id === id);
      if (!row) throw new Error(`${name} ${id} not found`);
      return delay(row);
    },
    async create(data) {
      const user = getCurrentUser();
      if ((kind === 'admin' || ADMIN_WRITE_ONLY.includes(name)) && user.role !== 'admin') throw new Error(`${name}: admin access required`);
      const now = new Date().toISOString();
      const row = { id: uid(), created_date: now, updated_date: now, created_by: user.email, ...data };
      write(key, [...all(), row]);
      emit(name);
      return delay(row);
    },
    async bulkCreate(items, { silent = false } = {}) {
      const user = getCurrentUser();
      const now = new Date().toISOString();
      const rows = items.map((d) => ({ id: uid(), created_date: now, updated_date: now, created_by: user.email, ...d }));
      write(key, [...all(), ...rows]);
      if (silent) return rows;
      emit(name);
      return delay(rows);
    },
    async update(id, patch) {
      const rows = all();
      const i = rows.findIndex((r) => r.id === id);
      if (i < 0) throw new Error(`${name} ${id} not found`);
      if (!canWrite(rows[i])) throw new Error(`${name}: not permitted`);
      rows[i] = { ...rows[i], ...patch, updated_date: new Date().toISOString() };
      write(key, rows);
      emit(name);
      return delay(rows[i]);
    },
    async delete(id) {
      const rows = all();
      const row = rows.find((r) => r.id === id);
      if (row && !canWrite(row)) throw new Error(`${name}: not permitted`);
      write(key, rows.filter((r) => r.id !== id));
      emit(name);
      return delay({ id });
    },
    /** Local-only helpers (not in the Base44 SDK). */
    _raw: all,
    _replace(rows) { write(key, rows); emit(name); },
  };
}

const entities = Object.fromEntries(ENTITY_NAMES.map((n) => [n, makeEntity(n)]));

export const base44 = {
  entities,
  auth: {
    async me() { return delay(getCurrentUser()); },
    async updateMe(patch) {
      const next = { ...read(USER_KEY, {}), ...patch };
      write(USER_KEY, next);
      emit('User');
      return delay(getCurrentUser());
    },
    isAuthenticated: async () => true,
    logout() {
      localStorage.removeItem(USER_KEY);
      window.location.href = '/';
    },
  },
  integrations: {
    Core: {
      async ParseTrade() {
        throw new Error('AI trade parsing requires a server connection. You can still log the trade manually.');
      },
      /** Local inference engine standing in for Base44's Core.InvokeLLM. */
      async InvokeLLM({ prompt, response_json_schema, task, context } = {}) {
        await new Promise((r) => setTimeout(r, 450 + Math.random() * 650));
        return runAI(task, { prompt, schema: response_json_schema, ...context });
      },
      async UploadFile({ file }) {
        if (file.size > 1.5 * 1024 * 1024) throw new Error('Files over 1.5 MB cannot be stored locally.');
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

/** Export / import of everything this user owns — used by Profile and Migration. */
export function exportAll() {
  const out = { exported_at: new Date().toISOString(), user: getCurrentUser(), entities: {} };
  for (const n of ENTITY_NAMES) out.entities[n] = read(PREFIX + n, []);
  return out;
}
export function importAll(data, { merge = true } = {}) {
  let count = 0;
  for (const [n, rows] of Object.entries(data.entities || {})) {
    if (!ENTITY_NAMES.includes(n) || !Array.isArray(rows)) continue;
    const existing = merge ? read(PREFIX + n, []) : [];
    const ids = new Set(existing.map((r) => r.id));
    const next = [...existing, ...rows.filter((r) => !ids.has(r.id))];
    count += next.length - existing.length;
    write(PREFIX + n, next);
    emit(n);
  }
  return count;
}
export function resetAll() {
  Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => localStorage.removeItem(k));
}
export const isSeeded = () => !!localStorage.getItem(`${PREFIX}__seeded`);
export const markSeeded = () => localStorage.setItem(`${PREFIX}__seeded`, '1');
