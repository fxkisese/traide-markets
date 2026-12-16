import { createPyth } from './pyth.js';
import { createEodhd } from './eodhd.js';
import { INSTRUMENTS, INSTRUMENT_MAP, NSE_EODHD, PYTH_PREFIX, isPythKey, pythClass, pythLabel } from '../src/lib/instruments.js';
import { NSE_STOCKS } from '../src/components/nse/nseData.js';

/**
 * All market data for the app, behind one interface (GET /api/market/*):
 *   Pyth  (server/pyth.js)  : real-time prices and daily candles for every feed the key may read
 *   EODHD (server/eodhd.js) : delayed prices and daily closes for the rest, within the plan's daily budget
 *
 * Each quote says how fresh it is:
 *   status 'live'    : real-time (Pyth, updated in the last 10 minutes)
 *   status 'delayed' : a delayed snapshot, or a real-time price from a market that is now closed
 *   status 'close'   : the last daily close
 *   stale: true      : the provider could not be reached or the budget ran out; this is the last saved value
 * Instruments with no data at all are listed in `unavailable`; the app never invents a price.
 *
 * API keys never leave the server. Everything fetched is saved in the market_cache table, so
 * restarts, serverless cold starts and many open pages do not spend extra requests.
 */

const NSE_NAMES = Object.fromEntries(NSE_STOCKS.map((s) => [s.ticker, s.name]));
const PRIORITY_1 = new Set(['USDKES', 'VIX', 'US500', 'NAS100', 'GBPUSD', 'UK100', 'DE40']);
const BASE_SYMBOLS = [...INSTRUMENTS.map((i) => i.symbol), ...Object.keys(NSE_EODHD)];
const MAX_EXTRA = 50;
const SPARK_DAYS = 48;
const EODHD_WAIT_MS = 4000; // a slow EODHD refresh never holds up the price response for long

const dpFor = (price, cls) => {
  if (cls === 'stocks') return 2;
  if (!Number.isFinite(price)) return 2;
  if (price >= 1000) return 2;
  if (price >= 10) return cls === 'forex' ? 3 : 2;
  if (price >= 1) return cls === 'forex' ? 5 : 4;
  return 6;
};

// cachePrefix keeps a separate set of saved data (the tests use it so they never touch the real cache).
export function createMarket({ db, apiKey, pythKey, fetchImpl = fetch, liveSeconds, cachePrefix = '' }) {
  let tableReady = null;
  const ensureTable = () => (tableReady ??= db(
    `create table if not exists market_cache (key text primary key, data jsonb not null, updated_at timestamptz not null default now())`, [],
  ).catch((e) => { tableReady = null; throw e; }));
  const store = {
    load: async (key) => { await ensureTable(); return (await db(`select data from market_cache where key = $1`, [cachePrefix + key]))[0]?.data ?? null; },
    save: async (key, data) => {
      await ensureTable();
      await db(`insert into market_cache (key, data, updated_at) values ($1, $2, now())
                on conflict (key) do update set data = excluded.data, updated_at = now()`, [cachePrefix + key, JSON.stringify(data)]);
    },
  };

  const pyth = pythKey ? createPyth({ apiKey: pythKey, fetchImpl, store }) : null;
  const eod = apiKey ? createEodhd({ apiKey, fetchImpl, store, liveSeconds }) : null;
  let lastAvailable = new Set();

  /** What the app knows about a symbol, or null if it is not a symbol we can price. */
  function describe(symbol) {
    const c = INSTRUMENT_MAP[symbol];
    if (c) return { ...c, priority: PRIORITY_1.has(symbol) ? 1 : 2, live: true };
    if (NSE_EODHD[symbol]) return { symbol, label: symbol, name: NSE_NAMES[symbol] || symbol, cls: 'stocks', market: 'NSE', currency: 'KES', dp: 2, eodhd: NSE_EODHD[symbol], priority: 3, live: false };
    if (isPythKey(symbol)) {
      const p = symbol.slice(PYTH_PREFIX.length);
      const cls = pythClass(p);
      if (!cls || p.length > 80) return null;
      return { symbol, label: pythLabel(p), name: p, cls, market: p.split('.').slice(0, -1).join(' ') || 'Pyth', dp: null, pyth: p, priority: 2, live: false };
    }
    return null;
  }

  const metaOf = (m, price) => ({ label: m.label, name: m.name, cls: m.cls, market: m.market, dp: m.dp ?? dpFor(price, m.cls), currency: m.currency || null });

  function fromPyth(rt, candles, sparkDays = SPARK_DAYS) {
    const day = rt.asOf.slice(0, 10);
    const done = (candles || []).filter((c) => c.date < day);
    const prevClose = done.at(-1)?.close ?? null;
    const change = prevClose != null ? rt.price - prevClose : null;
    return {
      price: rt.price, prevClose, open: null, high: null, low: null, volume: null,
      change, changePct: prevClose ? (change / prevClose) * 100 : null, asOf: rt.asOf,
      bid: rt.bid, ask: rt.ask, spark: [...done.slice(-(sparkDays - 1)).map((c) => c.close), rt.price],
      status: rt.fresh ? 'live' : 'delayed', stale: false, realtime: true, source: 'Pyth',
    };
  }

  const timeout = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);

  async function collect(extra = []) {
    const extras = [...new Set(extra)].filter((s) => !BASE_SYMBOLS.includes(s)).slice(0, MAX_EXTRA);
    const metas = [...BASE_SYMBOLS, ...extras].map(describe).filter(Boolean);
    const pythSyms = metas.filter((m) => m.pyth).map((m) => m.pyth);
    // Prices first: that call also finds out which feeds the key may read, which candles() needs.
    const rt = pyth ? await pyth.latest(pythSyms) : {};
    const pythCandles = pyth ? await pyth.candles(pythSyms).catch(() => ({})) : {};
    if (eod) {
      await eod.load();
      const items = metas.filter((m) => m.eodhd && !(m.pyth && rt[m.pyth])).map((m) => ({ symbol: m.symbol, code: m.eodhd, priority: m.priority, live: m.live }));
      await timeout(eod.refresh(items), EODHD_WAIT_MS);
    }
    return { metas, rt, pythCandles };
  }

  /** Latest prices: every built-in instrument plus `extra` symbols (a watchlist). */
  async function quotes(extra = []) {
    const { metas, rt, pythCandles } = await collect(extra);
    const out = {};
    const instruments = {};
    const unavailable = [];
    for (const m of metas) {
      const live = m.pyth && rt[m.pyth];
      const q = live ? fromPyth(live, pythCandles[m.pyth]?.length ? pythCandles[m.pyth] : eod?.candles(m.symbol)) : eod?.quote(m.symbol, SPARK_DAYS) ?? null;
      instruments[m.symbol] = metaOf(m, q?.price);
      if (q) out[m.symbol] = { ...q, live: q.status !== 'close' };
      else unavailable.push(m.symbol);
    }
    lastAvailable = new Set(Object.keys(out));
    const usingPyth = Object.keys(rt).length > 0;
    const errors = [pyth?.error() && `Live prices: ${pyth.error()}`, eod?.error()].filter(Boolean);
    return {
      source: [usingPyth && 'Pyth', eod && 'EODHD'].filter(Boolean).join(' + ') || null,
      updatedAt: new Date().toISOString(),
      refreshSeconds: usingPyth ? 15 : 60,
      budget: eod?.usage() ? { used: eod.usage().used, limit: eod.usage().limit } : null,
      error: errors.join(' · ') || null,
      instruments, quotes: out, unavailable,
    };
  }

  /** Daily candles per symbol, for charts and indicators. Larger, so the app asks for it rarely. */
  async function history(extra = []) {
    const { metas, pythCandles } = await collect(extra);
    const out = {};
    for (const m of metas) {
      const c = (m.pyth && pythCandles[m.pyth]?.length ? pythCandles[m.pyth] : null) || eod?.candles(m.symbol);
      if (c?.length) out[m.symbol] = c;
    }
    return { source: [pyth && 'Pyth', eod && 'EODHD'].filter(Boolean).join(' + ') || null, updatedAt: new Date().toISOString(), history: out };
  }

  /** Instrument search across the built-in list, Nairobi stocks and Pyth's symbol list. */
  async function search(q) {
    const needle = String(q || '').trim().toUpperCase().slice(0, 40);
    if (!needle) return { results: [] };
    const results = [];
    const seen = new Set();
    const add = (r) => { if (!seen.has(r.symbol)) { seen.add(r.symbol); results.push(r); } };
    const score = (fields) => {
      const [sym, label, name] = fields.map((f) => String(f || '').toUpperCase());
      if (sym === needle || label === needle || label.replace('/', '') === needle) return 100;
      if (sym.startsWith(needle) || label.startsWith(needle)) return 70;
      if (name.includes(needle)) return 40;
      return 0;
    };
    const local = [];
    for (const i of INSTRUMENTS) { const s = score([i.symbol, i.label, i.name]); if (s) local.push([s + 3, { symbol: i.symbol, label: i.label, name: i.name, cls: i.cls, market: i.market }]); }
    for (const [t, code] of Object.entries(NSE_EODHD)) { const s = score([t, t, NSE_NAMES[t]]); if (s && code) local.push([s, { symbol: t, label: t, name: NSE_NAMES[t] || t, cls: 'stocks', market: 'NSE' }]); }
    local.sort((a, b) => b[0] - a[0]).forEach(([, r]) => add({ ...r, available: lastAvailable.has(r.symbol) || null }));
    if (pyth) {
      const known = new Set(INSTRUMENTS.map((i) => i.pyth).filter(Boolean));
      for (const h of await pyth.search(needle, 25).catch(() => [])) {
        if (known.has(h.symbol)) continue;
        const cls = pythClass(h.symbol);
        if (!cls) continue;
        add({ symbol: PYTH_PREFIX + h.symbol, label: pythLabel(h.symbol), name: h.desc, cls, market: h.symbol.split('.').slice(0, -1).join(' '), available: h.available });
      }
    }
    return { results: results.slice(0, 20) };
  }

  return { quotes, history, search, describe };
}
