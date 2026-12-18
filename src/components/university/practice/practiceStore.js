/* Drill stats, history and sizing defaults, kept in this browser per signed-in user.
 * (A later step can move these to a LearningProgress-style table so they follow the user.) */

export const ZERO_STATS = { drills: 0, biasRight: 0, trades: 0, wins: 0, netR: 0, streak: 0, best: 0 };
const HISTORY_MAX = 200;
const key = (user) => `traide:pad:${user || 'guest'}`;

export function loadPractice(user) {
  try {
    const raw = JSON.parse(localStorage.getItem(key(user)) || '{}');
    return { stats: { ...ZERO_STATS, ...raw.stats }, history: Array.isArray(raw.history) ? raw.history : [] };
  } catch {
    return { stats: { ...ZERO_STATS }, history: [] };
  }
}

export function savePractice(user, data) {
  try { localStorage.setItem(key(user), JSON.stringify({ stats: data.stats, history: data.history.slice(-HISTORY_MAX) })); } catch { /* storage full or unavailable */ }
}

/** One finished drill: updates the totals and appends to the history. */
export function recordDrill(prev, entry) {
  const right = entry.bias === entry.truth;
  const s = { ...prev.stats, drills: prev.stats.drills + 1, biasRight: prev.stats.biasRight + (right ? 1 : 0), streak: right ? prev.stats.streak + 1 : 0 };
  s.best = Math.max(prev.stats.best, s.streak);
  if (entry.r != null) {
    s.trades++;
    if (entry.r > 0) s.wins++;
    s.netR = Math.round((s.netR + entry.r) * 100) / 100;
  }
  return { stats: s, history: [...prev.history, { at: Date.now(), ...entry }].slice(-HISTORY_MAX) };
}

/** Bias accuracy per hidden market type, most-practised first. */
export function accuracyByRegime(history) {
  const m = new Map();
  for (const h of history) {
    if (!h.regime) continue;
    const r = m.get(h.regime) || { regime: h.regime, n: 0, right: 0 };
    r.n++;
    if (h.bias === h.truth) r.right++;
    m.set(h.regime, r);
  }
  return [...m.values()].sort((a, b) => b.n - a.n);
}

/** Identifies a chart: the same key means the same candles, so a retry isn't scored twice. */
export const chartKey = (s) => [s.marketId, s.regime, (s.regimePool || []).join('+'), s.vol, +s.clustering, +s.news, +s.sweeps, +s.gaps, s.drillTF, s.visible, s.future, s.cutMode, s.seed].join('|');

const SIZING_KEY = 'traide:pad:sizing';
const SIZING_DEFAULTS = { riskPct: 1, account: { KES: 100000, USD: 10000 } };
export function loadSizing() {
  try {
    const raw = JSON.parse(localStorage.getItem(SIZING_KEY) || '{}');
    return { riskPct: raw.riskPct ?? SIZING_DEFAULTS.riskPct, account: { ...SIZING_DEFAULTS.account, ...raw.account } };
  } catch {
    return { ...SIZING_DEFAULTS, account: { ...SIZING_DEFAULTS.account } };
  }
}
export function saveSizing(v) {
  try { localStorage.setItem(SIZING_KEY, JSON.stringify(v)); } catch { /* ignore */ }
}
