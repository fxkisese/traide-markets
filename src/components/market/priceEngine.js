/**
 * Shared price store; components subscribe through useLivePrice / useLivePrices.
 *
 * Normal mode: real prices from the API server (GET /api/market/quotes: Pyth real-time where it has the symbol, EODHD otherwise).
 *   Each quote carries `real: true`, `status` ('live' | 'delayed' | 'close'), `stale` (the provider
 *   failed or ran out of budget; this is the last saved value) and `asOf`. Nothing is made up:
 *   symbols the server has no data for keep `real: false` and `unavailable: true`, and the UI
 *   should not present those as market prices.
 *   Extra symbols (a watchlist) are added with setWatchSymbols() and polled with the rest.
 * Demo mode (VITE_DATA_MODE=local): the original random simulator, clearly labelled as such.
 */
import { NSE_STOCKS, GLOBAL_SYMBOLS, NSE_INDICES, STOCK_MAP, GLOBAL_MAP } from '../nse/nseData';
import { mulberry32, hashStr } from '../../lib/utils';

const SIMULATED = import.meta.env?.VITE_DATA_MODE === 'local';
const TICK_MS = 2000;
const POLL_MS = 60_000; // default; the server suggests its own interval (15 s while Pyth is live)
const MIN_POLL_MS = 15_000;
const MAX_POLL_MS = 60_000;
let pollMs = POLL_MS;
const SPARK = 48;

const gauss = (rnd = Math.random) => {
  let u = 0, v = 0;
  while (!u) u = rnd();
  while (!v) v = rnd();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

const historyCache = new Map();
let realHistory = {}; // ticker -> real daily candles from the server

/**
 * Daily candles for a ticker: the real ones when the server has them, otherwise (demo mode,
 * or a symbol with no data) the deterministic simulation below.
 */
export function generateHistory(ticker, days = 260) {
  const real = realHistory[ticker];
  if (real?.length) return real.length > days ? real.slice(-days) : real;
  return simulateHistory(ticker, days);
}
export const hasRealHistory = (ticker) => !!realHistory[ticker]?.length;

/** Deterministic simulated daily candles ending near the reference price. */
function simulateHistory(ticker, days = 260) {
  const key = `${ticker}:${days}`;
  if (historyCache.has(key)) return historyCache.get(key);
  const ref = STOCK_MAP[ticker] || GLOBAL_MAP[ticker] || extraMeta[ticker];
  const base = ref?.price ?? 100;
  const vol = ref?.vol ? ref.vol * 9 : 0.016 * (ref?.beta ?? 1);
  const rnd = mulberry32(hashStr(ticker) ^ 0x9e3779b9);
  const drift = ((hashStr(ticker) % 7) - 3) / 4000;

  const closes = [base];
  for (let i = 1; i < days; i++) {
    const prev = closes[i - 1];
    closes.push(prev / (1 + drift + gauss(rnd) * vol));
  }
  closes.reverse();

  const out = [];
  const today = new Date();
  let d = new Date(today);
  const dates = [];
  while (dates.length < days) {
    if (d.getDay() !== 0 && d.getDay() !== 6) dates.push(new Date(d));
    d = new Date(d.getTime() - 864e5);
  }
  dates.reverse();
  const dp = ref?.dp ?? 2;
  const r = (v) => Number(v.toFixed(dp));
  for (let i = 0; i < days; i++) {
    const close = closes[i];
    const open = i === 0 ? close * (1 + gauss(rnd) * vol * 0.3) : closes[i - 1] * (1 + gauss(rnd) * vol * 0.25);
    const high = Math.max(open, close) * (1 + Math.abs(gauss(rnd)) * vol * 0.5);
    const low = Math.min(open, close) * (1 - Math.abs(gauss(rnd)) * vol * 0.5);
    const baseVol = ref?.shares ? ref.shares * 0.0004 : 1e6;
    out.push({
      date: dates[i].toISOString().slice(0, 10),
      open: r(open), high: r(high), low: r(low), close: r(close),
      volume: Math.round(baseVol * (0.4 + rnd() * 1.4)),
    });
  }
  historyCache.set(key, out);
  return out;
}

// ---- live store ------------------------------------------------------------

const universe = [
  ...NSE_STOCKS.map((s) => ({ ...s, asset: 'nse', cls: 'stocks', market: 'NSE', label: s.ticker, vol: 0.0011 * s.beta, dp: 2 })),
  ...GLOBAL_SYMBOLS.map((g) => ({ ...g, cls: g.asset })),
];
const extraMeta = {}; // symbols added from a watchlist: { ticker, name, label, cls, market, dp, price }
let watchSymbols = [];

let quotes = {};
let indices = {};
let version = 0;
const subs = new Set();

function seed(s) {
  {
    const hist = simulateHistory(s.ticker);
    const prevClose = hist[hist.length - 2].close;
    const open = hist[hist.length - 1].open;
    const price = hist[hist.length - 1].close;
    const spark = hist.slice(-SPARK).map((c) => c.close);
    quotes[s.ticker] = {
      ticker: s.ticker, name: s.name, label: s.label || s.ticker, asset: s.asset, cls: s.cls, market: s.market, dp: s.dp ?? 2, sector: s.sector,
      price, prevClose, open,
      high: Math.max(open, price), low: Math.min(open, price),
      change: price - prevClose, changePct: ((price - prevClose) / prevClose) * 100,
      volume: hist[hist.length - 1].volume, spark, dir: 0, ts: Date.now(), ref: s.price, vol: s.vol,
      real: false, live: false, asOf: null, status: SIMULATED ? 'simulated' : null, stale: false, unavailable: !SIMULATED,
    };
  }
}

function init() {
  for (const s of universe) seed(s);
  computeIndices();
}

function computeIndices() {
  // The NSE indices (NASI, NSE 20, NSE 25) are not in the real data feed, and estimating them
  // from a handful of stocks would be wrong, so outside demo mode they are simply absent.
  if (!SIMULATED) { indices = {}; return; }
  const nse = NSE_STOCKS.map((s) => quotes[s.ticker]);
  const capNow = nse.reduce((a, q) => a + q.price * STOCK_MAP[q.ticker].shares, 0);
  const capPrev = nse.reduce((a, q) => a + q.prevClose * STOCK_MAP[q.ticker].shares, 0);
  const eqNow = nse.slice(0, 20).reduce((a, q) => a + q.price / q.prevClose, 0) / 20;
  const ratios = { NASI: capNow / capPrev, NSE20: eqNow, NSE25: (capNow / capPrev + eqNow) / 2 };
  const next = {};
  for (const ix of NSE_INDICES) {
    const prev = indices[ix.ticker];
    const value = ix.base * ratios[ix.ticker];
    const spark = prev ? [...prev.spark.slice(-(SPARK - 1)), value] : Array.from({ length: SPARK }, (_, i) => ix.base * (1 + Math.sin(i / 5 + hashStr(ix.ticker)) * 0.004));
    next[ix.ticker] = {
      ticker: ix.ticker, name: ix.name, price: value, prevClose: ix.base,
      change: value - ix.base, changePct: (ratios[ix.ticker] - 1) * 100, spark,
      dir: prev ? Math.sign(value - prev.price) : 0,
    };
  }
  next.MCAP = { ticker: 'MCAP', price: capNow, change: capNow - capPrev, changePct: (capNow / capPrev - 1) * 100 };
  indices = next;
}

function tick() {
  const next = {};
  const now = Date.now();
  for (const [t, q] of Object.entries(quotes)) {
    if (Math.random() < 0.35) { next[t] = { ...q, dir: 0 }; continue; }
    const pull = (q.ref - q.price) / q.ref * 0.02;
    const pct = gauss() * q.vol + pull;
    const raw = q.price * (1 + pct);
    const price = Number(raw.toFixed(q.dp));
    next[t] = {
      ...q,
      price,
      high: Math.max(q.high, price),
      low: Math.min(q.low, price),
      change: price - q.prevClose,
      changePct: ((price - q.prevClose) / q.prevClose) * 100,
      volume: q.volume + Math.round(Math.random() * (q.asset === 'nse' ? 40000 : 900)),
      spark: [...q.spark.slice(-(SPARK - 1)), price],
      dir: Math.sign(price - q.price),
      ts: now,
    };
  }
  quotes = next;
  computeIndices();
  version++;
  subs.forEach((fn) => fn());
}

// ---- real data (normal mode) ------------------------------------------------

let status = SIMULATED
  ? { mode: 'simulated', source: null, updatedAt: null, error: null }
  : { mode: 'loading', source: null, updatedAt: null, error: null };
const setStatus = (patch) => { status = { ...status, ...patch }; };
const notify = () => { version++; subs.forEach((fn) => fn()); };

const roundTo = (v, dp) => (v == null || !Number.isFinite(v) ? v : Number(v.toFixed(Math.max(dp, 0))));

function applyQuotes(data) {
  // Instruments the server describes but this page has not seen yet (watchlist symbols).
  for (const [t, m] of Object.entries(data.instruments || {})) {
    if (!quotes[t]) {
      extraMeta[t] = { ticker: t, name: m.name, label: m.label, asset: m.cls, cls: m.cls, market: m.market, dp: m.dp ?? 2, price: data.quotes?.[t]?.price ?? 100, vol: 0.002 };
      seed(extraMeta[t]);
    }
  }
  const next = { ...quotes };
  for (const [t, m] of Object.entries(data.instruments || {})) {
    if (next[t]) next[t] = { ...next[t], label: m.label || next[t].label, name: m.name || next[t].name, cls: m.cls || next[t].cls, market: m.market || next[t].market, dp: m.dp ?? next[t].dp };
  }
  for (const t of data.unavailable || []) if (next[t]) next[t] = { ...next[t], real: false, live: false, unavailable: true, status: null };
  for (const [t, r] of Object.entries(data.quotes || {})) {
    const prev = next[t];
    if (!prev || r?.price == null) continue;
    const dp = prev.dp ?? 2;
    const price = roundTo(r.price, dp);
    next[t] = {
      ...prev,
      price,
      prevClose: r.prevClose ?? price,
      open: r.open ?? price,
      high: r.high ?? price,
      low: r.low ?? price,
      change: r.change ?? 0,
      changePct: r.changePct ?? 0,
      volume: r.volume ?? 0,
      spark: r.spark?.length > 1 ? r.spark : [r.prevClose ?? price, price],
      dir: prev.real ? Math.sign(price - prev.price) : 0,
      ts: Date.parse(r.asOf) || Date.now(),
      real: true,
      live: !!r.live,
      status: r.status || (r.live ? 'delayed' : 'close'),
      stale: !!r.stale,
      realtime: !!r.realtime,
      source: r.source || null,
      unavailable: false,
      asOf: r.asOf ?? null,
    };
  }
  quotes = next;
  pollMs = Math.min(MAX_POLL_MS, Math.max(MIN_POLL_MS, (Number(data.refreshSeconds) || 60) * 1000));
  setStatus({ mode: 'real', source: data.source, updatedAt: data.updatedAt, error: data.error || null });
}

function applyHistory(data) {
  const out = { ...realHistory };
  for (const [t, candles] of Object.entries(data.history || {})) {
    const dp = quotes[t]?.dp ?? 2;
    out[t] = candles.map((c) => ({
      date: c.date,
      open: roundTo(c.open ?? c.close, dp), high: roundTo(c.high ?? c.close, dp), low: roundTo(c.low ?? c.close, dp), close: roundTo(c.close, dp),
      volume: c.volume ?? 0,
    }));
  }
  realHistory = out;
}

async function getJSON(path) {
  const res = await fetch(path, { credentials: 'same-origin', headers: { Accept: 'application/json' } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Market data request failed (${res.status})`);
  return body;
}

const withSymbols = (path) => {
  const extra = watchSymbols.filter((t) => !universe.some((u) => u.ticker === t));
  return extra.length ? `${path}?symbols=${encodeURIComponent(extra.join(','))}` : path;
};

async function pollQuotes() {
  try {
    applyQuotes(await getJSON(withSymbols('/api/market/quotes')));
  } catch (e) {
    // Keep the last real prices on screen; just record why they are not updating.
    setStatus(status.mode === 'real' ? { error: e.message } : { mode: 'error', error: e.message });
  }
  notify();
}

let historyLoadedAt = 0;
async function loadHistory() {
  try {
    applyHistory(await getJSON(withSymbols('/api/market/history')));
    historyLoadedAt = Date.now();
    setStatus({ historyAt: historyLoadedAt });
  } catch (e) {
    console.warn('[prices] history unavailable:', e.message);
  }
}

let started = null;
let pollTimer = null;
const schedule = () => {
  clearTimeout(pollTimer);
  pollTimer = setTimeout(async () => {
    if (!document.hidden) {
      await pollQuotes();
      if (Date.now() - historyLoadedAt > 6 * 3600_000) await loadHistory(); // new daily closes
    }
    schedule();
  }, pollMs);
};

/**
 * Loads real prices once (after sign-in) and keeps them updated. Resolves when the first
 * load has finished or failed, so the app can wait for it and never flash made-up numbers.
 */
function startRealData() {
  if (SIMULATED) return Promise.resolve();
  if (!started) {
    started = Promise.all([pollQuotes(), loadHistory()]).then(() => { notify(); schedule(); });
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => { if (!document.hidden && status.mode === 'real') pollQuotes(); });
    }
  }
  return started;
}

/**
 * Symbols to price on top of the built-in ones (the user's watchlist). New ones are fetched at once.
 * In demo mode they are simulated like the rest.
 */
function setWatchSymbols(list) {
  const next = [...new Set((list || []).filter(Boolean))].sort();
  if (next.join(',') === watchSymbols.join(',')) return;
  const added = next.filter((t) => !watchSymbols.includes(t) && !quotes[t]);
  watchSymbols = next;
  if (!added.length) return;
  if (SIMULATED) {
    for (const t of added) seed({ ticker: t, name: t, label: t.startsWith('P:') ? t.split('.').pop() : t, asset: 'other', cls: null, dp: 2, price: 100, vol: 0.002 });
    notify();
  } else if (started) {
    pollQuotes().then(loadHistory).then(notify);
  }
}

// ---- start ------------------------------------------------------------------

init();
if (SIMULATED) {
  let timer = null;
  const start = () => { if (!timer) timer = setInterval(tick, TICK_MS); };
  const stop = () => { clearInterval(timer); timer = null; };
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  }
  start();
}

export const priceStore = {
  subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
  getVersion: () => version,
  getQuotes: () => quotes,
  getIndices: () => indices,
  getQuote: (t) => quotes[t],
  getStatus: () => status,
  start: startRealData,
  setWatchSymbols,
  isSimulated: SIMULATED,
};
