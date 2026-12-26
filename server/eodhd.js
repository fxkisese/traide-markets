/**
 * EODHD (eodhd.com): delayed prices and end-of-day candles for whatever Pyth cannot serve
 * (Nairobi stocks, USD/KES, VIX, FTSE, DAX, and anything the Pyth plan does not include).
 *
 * The plan's daily request budget is read from /api/user (free; it does not count) before any
 * request is made, and calls are spread over the day. With a small budget (the free plan has 20
 * a day) the most overdue, most important symbols are refreshed first and everything else keeps
 * its last saved value, marked as delayed. A bigger plan simply refreshes everything more often.
 *
 * The API key (EODHD_API_KEY) never leaves the server.
 */

const BASE = 'https://eodhd.com/api';
const STATE_KEY = 'eodhd:v2';
const CHECK_MS = 5 * 60_000; // how often the budget is looked at (the /api/user call is free)
const CHUNK = 15; // symbols per live request (each still counts as one call)
const KEEP_CANDLES = 300;
const HISTORY_DAYS = 420;
const BAD_FOR_MS = 7 * 24 * 3600_000; // a code that returned nothing is not retried for a week
const HOUR = 3600_000;

const num = (v) => (v === null || v === undefined || v === '' || v === 'NA' ? null : Number.isFinite(Number(v)) ? Number(v) : null);
const today = () => new Date().toISOString().slice(0, 10);

export function createEodhd({ apiKey, fetchImpl = fetch, store = null, liveSeconds = null }) {
  let state = null; // { candles, snaps, tried, bad, usage, error }
  let loading = null;
  let nextCheck = 0;
  let running = null;

  async function load() {
    if (state) return state;
    loading ??= (async () => {
      const saved = await store?.load(STATE_KEY).catch(() => null);
      state = saved && typeof saved === 'object' ? saved : {};
      state.candles ??= {}; state.snaps ??= {}; state.tried ??= {}; state.bad ??= {};
      if (!saved) {
        // First run after the upgrade: keep the candles fetched by the previous version.
        const old = await store?.load('eodhd:v1').catch(() => null);
        for (const [t, c] of Object.entries(old?.history || {})) if (Array.isArray(c) && c.length) state.candles[t] = c.slice(-KEEP_CANDLES);
        for (const [t, l] of Object.entries(old?.live || {})) if (l?.price != null && l.asOf) state.snaps[t] = l;
      }
      return state;
    })().finally(() => { loading = null; });
    return loading;
  }
  const save = () => store?.save(STATE_KEY, state).catch((e) => console.warn('[eodhd] could not save:', e.message));

  async function get(path, params = {}) {
    const qs = new URLSearchParams({ ...params, api_token: apiKey, fmt: 'json' });
    const res = await fetchImpl(`${BASE}/${path}?${qs}`, { headers: { Accept: 'application/json' } });
    if (res.status === 402 || res.status === 429) { const e = new Error('EODHD daily request limit reached; showing the last saved prices.'); e.limit = true; throw e; }
    if (res.status === 401 || res.status === 403) throw new Error('EODHD rejected the API key. Check EODHD_API_KEY.');
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`EODHD returned ${res.status}`);
    return res.json();
  }

  /** Calls left that may be spent right now, spread evenly over the (UTC) day. */
  async function budget() {
    const u = await get('user');
    const limit = num(u?.dailyRateLimit) ?? 20;
    const used = String(u?.apiRequestsDate || '').slice(0, 10) === today() ? num(u?.apiRequests) ?? 0 : 0;
    const paid = limit > 1000;
    const reserve = paid ? 50 : 2; // a little left for the next day's first refresh and for mistakes
    const usable = Math.max(0, limit - reserve);
    const hours = new Date().getUTCHours() + new Date().getUTCMinutes() / 60;
    const allowedByNow = paid ? usable : Math.floor((usable * (hours + 1)) / 24);
    state.usage = { limit, used, plan: u?.subscriptionType || null, at: Date.now() };
    return { spend: Math.max(0, Math.min(allowedByNow, usable) - used, 0), paid };
  }

  const WEIGHT = { 1: 3, 2: 2, 3: 1 };
  function intervals(paid, priority) {
    if (paid) return { live: (num(liveSeconds) ?? 60) * 1000, eod: 6 * HOUR };
    return { live: { 1: 8 * HOUR, 2: 24 * HOUR, 3: Infinity }[priority], eod: priority === 3 ? 48 * HOUR : 24 * HOUR };
  }

  /** Picks the most overdue work that fits the budget. items: [{ symbol, code, priority, live }] */
  function plan(items, spend, paid) {
    const t = Date.now();
    const tasks = [];
    for (const it of items) {
      const p = it.priority || 2;
      const w = WEIGHT[p] || 1;
      const iv = intervals(paid, p);
      const tried = state.tried[it.symbol] || {};
      const bad = state.bad[it.symbol] || {};
      const candles = state.candles[it.symbol];
      if (!(bad.eod > t)) {
        if (!candles?.length) tasks.push({ kind: 'eod', it, score: 1000 * w });
        else if (candles.at(-1).date < today() && t - (tried.eod || 0) > iv.eod) tasks.push({ kind: 'eod', it, score: (Math.min(t - (tried.eod || 0), 30 * 24 * HOUR) / iv.eod) * w });
      }
      if (it.live && !(bad.live > t) && t - (tried.live || 0) > iv.live) {
        tasks.push({ kind: 'live', it, score: (Math.min(t - (tried.live || 0), 30 * 24 * HOUR) / iv.live) * w * 1.5 });
      }
    }
    return tasks.sort((a, b) => b.score - a.score).slice(0, spend);
  }

  async function runLive(items) {
    for (let i = 0; i < items.length; i += CHUNK) {
      const part = items.slice(i, i + CHUNK);
      const codes = part.map((it) => it.code);
      const rows = [].concat((await get(`real-time/${encodeURIComponent(codes[0])}`, codes.length > 1 ? { s: codes.slice(1).join(',') } : {})) || []);
      const t = Date.now();
      for (const it of part) {
        const r = rows.find((x) => x?.code === it.code);
        (state.tried[it.symbol] ??= {}).live = t;
        const price = num(r?.close);
        const ts = num(r?.timestamp);
        if (price == null || !ts) { (state.bad[it.symbol] ??= {}).live = t + BAD_FOR_MS; continue; } // no live price on this plan
        state.snaps[it.symbol] = {
          price, prevClose: num(r.previousClose), open: num(r.open), high: num(r.high), low: num(r.low),
          volume: num(r.volume), change: num(r.change), changePct: num(r.change_p), asOf: new Date(ts * 1000).toISOString(),
        };
      }
    }
  }

  async function runEod(it) {
    const have = state.candles[it.symbol] || [];
    const from = have.length
      ? new Date(Date.parse(have.at(-1).date) - 7 * 864e5).toISOString().slice(0, 10)
      : new Date(Date.now() - HISTORY_DAYS * 864e5).toISOString().slice(0, 10);
    const rows = await get(`eod/${encodeURIComponent(it.code)}`, { from });
    (state.tried[it.symbol] ??= {}).eod = Date.now();
    const fresh = (Array.isArray(rows) ? rows : [])
      .map((c) => ({ date: c.date, open: num(c.open), high: num(c.high), low: num(c.low), close: num(c.close), volume: num(c.volume) }))
      .filter((c) => c.date && c.close != null);
    if (!fresh.length) { if (!have.length) (state.bad[it.symbol] ??= {}).eod = Date.now() + BAD_FOR_MS; return; }
    const byDate = new Map(have.map((c) => [c.date, c]));
    for (const c of fresh) byDate.set(c.date, c);
    state.candles[it.symbol] = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-KEEP_CANDLES);
  }

  /** Spends what the budget allows on the given symbols. Never throws. */
  async function refresh(items) {
    await load();
    if (Date.now() < nextCheck) return running;
    nextCheck = Date.now() + CHECK_MS;
    running = (async () => {
      let changed = false;
      try {
        const { spend, paid } = await budget();
        const tasks = plan(items, spend, paid);
        if (!tasks.length) return;
        const live = tasks.filter((x) => x.kind === 'live').map((x) => x.it);
        const eod = tasks.filter((x) => x.kind === 'eod').map((x) => x.it);
        changed = true;
        if (live.length) await runLive(live);
        for (let i = 0; i < eod.length; i += 4) await Promise.all(eod.slice(i, i + 4).map(runEod));
        state.error = null;
      } catch (e) {
        state.error = e.message;
        if (e.limit) nextCheck = Date.now() + 30 * 60_000;
        console.warn('[eodhd]', e.message);
      } finally {
        if (changed) await save();
      }
    })().finally(() => { running = null; });
    return running;
  }

  /**
   * Best price we have for a symbol, or null.
   * candles: the symbol's candles as trading sessions (market.js), in place of the raw UTC days saved here.
   * dayOf: the session date of a timestamp (default: its UTC date).
   */
  function quote(symbol, sparkDays = 48, { candles: sessions = null, dayOf = (iso) => iso.slice(0, 10) } = {}) {
    if (!state) return null;
    const candles = sessions || state.candles[symbol] || [];
    const snap = state.snaps[symbol];
    const last = candles.at(-1);
    if (snap && (!last || dayOf(snap.asOf) >= last.date)) {
      const day = dayOf(snap.asOf);
      const before = candles.filter((c) => c.date < day);
      const prevClose = snap.prevClose ?? before.at(-1)?.close ?? null;
      const change = snap.change ?? (prevClose != null ? snap.price - prevClose : null);
      return {
        price: snap.price, prevClose, open: snap.open, high: snap.high, low: snap.low, volume: snap.volume,
        change, changePct: snap.changePct ?? (prevClose ? (change / prevClose) * 100 : null),
        asOf: snap.asOf, spark: [...before.slice(-(sparkDays - 1)).map((c) => c.close), snap.price],
        status: 'delayed', stale: Date.now() - Date.parse(snap.asOf) > 2 * 24 * HOUR, source: 'EODHD',
      };
    }
    if (!last) return null;
    const prev = candles.at(-2);
    const change = prev ? last.close - prev.close : null;
    return {
      price: last.close, prevClose: prev?.close ?? null, open: last.open, high: last.high, low: last.low, volume: last.volume,
      change, changePct: prev?.close ? (change / prev.close) * 100 : null, asOf: last.date,
      spark: candles.slice(-sparkDays).map((c) => c.close),
      status: 'close', stale: Date.now() - Date.parse(`${last.date}T23:59:59Z`) > 4 * 24 * HOUR, source: 'EODHD',
    };
  }

  const candles = (symbol) => state?.candles[symbol] || [];
  const unsupported = (symbol) => !!(state?.bad[symbol]?.eod > Date.now() && !state?.candles[symbol]?.length);

  return { load, refresh, quote, candles, unsupported, usage: () => state?.usage || null, error: () => state?.error || null };
}
