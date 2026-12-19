/**
 * Guide progress: which tours are finished, the tour in progress, and whether the welcome tour
 * was dismissed. Saved in this browser at once (localStorage), and in the user's UserOnboarding
 * row so it follows them to other devices. If that table isn't there yet (migration 0005 not run)
 * or the network fails, the browser copy is used on its own.
 */
import { base44 } from '../api/base44Client';

const KEY = (email) => `traide-guide:${(email || 'guest').toLowerCase()}`;

export const EMPTY = { completed_tours: [], current_tour: null, current_step: null, welcome_dismissed: false, updated_at: null };

function readLocal(email) {
  try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY(email)) || '{}') }; } catch { return { ...EMPTY }; }
}
function writeLocal(email, state) {
  try { localStorage.setItem(KEY(email), JSON.stringify(state)); } catch { /* private mode or full: keep going */ }
}

const newer = (a, b) => String(a.updated_at || '') >= String(b.updated_at || '');

/** Combines two copies: finished tours from both, the newer copy's position. */
function merge(a, b) {
  const [n, o] = newer(a, b) ? [a, b] : [b, a];
  return {
    completed_tours: [...new Set([...(a.completed_tours || []), ...(b.completed_tours || [])])],
    current_tour: n.current_tour ?? null,
    current_step: n.current_step ?? null,
    welcome_dismissed: !!(a.welcome_dismissed || b.welcome_dismissed),
    updated_at: n.updated_at || o.updated_at || null,
  };
}

const pick = (s) => ({
  completed_tours: s.completed_tours, current_tour: s.current_tour, current_step: s.current_step,
  welcome_dismissed: s.welcome_dismissed, updated_at: s.updated_at,
});

export function createProgressStore(email) {
  let state = readLocal(email);
  let rowId = null;
  let remoteOk = true;
  let timer = null;
  let saving = Promise.resolve();

  async function load() {
    try {
      const rows = await base44.entities.UserOnboarding.list('created_date', 1);
      const row = rows?.[0];
      if (row) { rowId = row.id; state = merge(state, { ...EMPTY, ...row }); writeLocal(email, state); }
    } catch {
      remoteOk = false; // table missing or offline: this browser's copy only
    }
    return state;
  }

  function pushRemote() {
    if (!remoteOk) return;
    const data = pick(state);
    saving = saving.then(async () => {
      try {
        if (rowId) await base44.entities.UserOnboarding.update(rowId, data);
        else {
          // Another tab may have created the row already.
          const [existing] = await base44.entities.UserOnboarding.list('created_date', 1);
          if (existing) { rowId = existing.id; await base44.entities.UserOnboarding.update(rowId, data); } else { rowId = (await base44.entities.UserOnboarding.create(data))?.id ?? null; }
        }
      } catch { remoteOk = false; }
    });
  }

  function set(patch) {
    state = { ...state, ...patch, updated_at: new Date().toISOString() };
    writeLocal(email, state);
    clearTimeout(timer);
    timer = setTimeout(pushRemote, 600);
    return state;
  }

  return {
    load,
    get: () => state,
    set,
    /** Saves now (used when a tour ends, so a quick refresh doesn't lose it). */
    flush() { clearTimeout(timer); pushRemote(); return saving; },
  };
}
