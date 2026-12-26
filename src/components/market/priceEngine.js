/**
 * Shared price store; components subscribe through useLivePrice / useLivePrices.
 *
 * Normal mode: real prices from the API server (GET /api/market/quotes: per instrument the freshest of
 *   Pyth, Coinbase, Finnhub, Twelve Data and EODHD; see server/market.js).
 *   Each quote carries `real: true`, `status` ('live' | 'delayed' | 'close'), `stale` (the provider
 *   failed or ran out of budget; this is the last saved value) and `asOf`. Nothing is made up:
 *   symbols the server has no data for keep `real: false` and `unavailable: true`, and the UI
 *   should not present those as market prices.
 *   Extra symbols (a watchlist) are added with setWatchSymbols() and polled with the rest.
 *   Charts: getCandles() is the daily candles (one per trading session, see src/lib/candles.js) with
 *   the current session's candle kept up to date from live prices. A chart on screen calls focus()
 *   so its symbol gets ticks while its market is open: from GET /api/market/live as often as its
 *   source allows (`tick`), or, for crypto priced by Coinbase, every trade from Coinbase's public stream.
 * Demo mode (VITE_DATA_MODE=local): the original random simulator, clearly labelled as such.
 */
import { NSE_STOCKS, GLOBAL_SYMBOLS, NSE_INDICES, STOCK_MAP, GLOBAL_MAP } from '../nse/nseData';
import { mulberry32, hashStr } from '../../lib/utils';
import { sessionOf, formingCandle, withForming, tradedSession } from '../../lib/candles';

const SIMULATED = import.meta.env?.VITE_DATA_MODE === 'local';
const TICK_MS = 2000;
const POLL_MS = 60_000; // default; the server suggests its own interval (15 s while Pyth is live)
const MIN_POLL_MS = 15_000;
const MAX_POLL_MS = 60_000;
const TICK_POLL_MS = 2_500; // a chart on screen, while its market is live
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
let forming = {}; // ticker -> the current session's candle, from live prices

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
      tv: s.tv || null, coinbase: s.coinbase || null,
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
  for (const e of intraday.values()) if (e.watchers) updateIntradayForming(e.ticker);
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
/** The session a quote's price is from (a daily close carries just its date). */
const quoteSession = (q, session) => (!q?.asOf ? null : String(q.asOf).includes('T') ? tradedSession(q.asOf, session) : String(q.asOf).slice(0, 10));

function applyQuotes(data) {
  // Instruments the server describes but this page has not seen yet (watchlist symbols).
  for (const [t, m] of Object.entries(data.instruments || {})) {
    if (!quotes[t]) {
      extraMeta[t] = { ticker: t, name: m.name, label: m.label, asset: m.cls, cls: m.cls, market: m.market, dp: m.dp ?? 2, price: data.quotes?.[t]?.price ?? 100, vol: 0.002, tv: m.tv || null };
      seed(extraMeta[t]);
    }
  }
  const next = { ...quotes };
  for (const [t, m] of Object.entries(data.instruments || {})) {
    if (next[t]) next[t] = { ...next[t], label: m.label || next[t].label, name: m.name || next[t].name, cls: m.cls || next[t].cls, market: m.market || next[t].market, dp: m.dp ?? next[t].dp, tv: m.tv || next[t].tv || null };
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
      // The provider's own open/high/low for the session, when it sends them (the fields below fill gaps with the price).
      session: r.open != null || r.high != null || r.low != null ? { open: r.open ?? null, high: r.high ?? null, low: r.low ?? null } : null,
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
      tick: r.tick ?? null, // how often /live may be asked for this one (ms); null: never
      marketOpen: r.marketOpen ?? null,
      unavailable: false,
      asOf: r.asOf ?? null,
    };
  }
  quotes = next;
  for (const t of Object.keys(data.quotes || {})) updateForming(t);
  pollMs = Math.min(MAX_POLL_MS, Math.max(MIN_POLL_MS, (Number(data.refreshSeconds) || 60) * 1000));
  setStatus({ mode: 'real', source: data.source, updatedAt: data.updatedAt, error: data.error || null });
}

/** Real-time ticks for the charts on screen (GET /api/market/live): price, change and the forming candle. */
function applyTicks(data) {
  let changed = false;
  for (const [t, r] of Object.entries(data.quotes || {})) {
    const prev = quotes[t];
    if (!prev?.real || r?.price == null) continue;
    const price = roundTo(r.price, prev.dp ?? 2);
    if (price === prev.price && r.asOf === prev.asOf && r.status === prev.status && (r.source ?? prev.source) === prev.source) continue;
    // A tick from an older moment than the price shown (another source, a slower path) is ignored.
    if (prev.asOf && r.asOf && Date.parse(r.asOf) < Date.parse(prev.asOf) && r.source === prev.source) continue;
    // A tick from a newer session than the quote (the quote was yesterday's close): change is against the last finished session.
    const session = sessionOf(prev);
    const day = r.asOf ? tradedSession(r.asOf, session) : null;
    const was = quoteSession(prev, session);
    const newer = day && was && day > was;
    const prevClose = newer ? (realHistory[t] || []).filter((c) => c.date < day).at(-1)?.close ?? prev.price : prev.prevClose;
    const change = prevClose != null ? price - prevClose : prev.change;
    quotes = {
      ...quotes,
      [t]: {
        ...prev, price, prevClose, change, changePct: prevClose ? (change / prevClose) * 100 : prev.changePct,
        bid: r.bid ?? prev.bid, ask: r.ask ?? prev.ask, dir: Math.sign(price - prev.price),
        spark: !prev.spark?.length ? [price] : newer ? [...prev.spark.slice(-(SPARK - 1)), price] : [...prev.spark.slice(0, -1), price],
        ts: Date.parse(r.asOf) || Date.now(), asOf: r.asOf ?? prev.asOf, status: r.status || prev.status, live: true, realtime: true,
        source: r.source || prev.source, tick: r.tick ?? prev.tick, marketOpen: r.marketOpen ?? prev.marketOpen,
        session: r.open != null ? { open: r.open, high: r.high ?? null, low: r.low ?? null } : prev.session,
      },
    };
    updateForming(t);
    changed = true;
  }
  return changed;
}

/**
 * Keeps the ticker's current-session candle in step with its latest real price. When a new session
 * starts, the finished one (if the daily candles do not have it yet) joins them, so it stays on the chart.
 */
function updateForming(t) {
  if (intraday.size) updateIntradayForming(t);
  const q = quotes[t];
  const hist = realHistory[t];
  if (!q?.real || !hist?.length || !['live', 'delayed'].includes(q.status) || !String(q.asOf || '').includes('T')) return;
  const session = sessionOf(q);
  const tick = { price: q.price, asOf: q.asOf, ...(q.session || {}) };
  let f = formingCandle(hist, tick, session, forming[t]);
  const done = forming[t];
  if (f && done && f.date > done.date && done.date > hist.at(-1).date) {
    const { live, ...candle } = done; // eslint-disable-line no-unused-vars
    realHistory = { ...realHistory, [t]: [...hist, candle] };
    f = formingCandle(realHistory[t], tick, session, null);
  }
  if (f) forming = { ...forming, [t]: f };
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
  for (const t of Object.keys(data.history || {})) updateForming(t);
}

const candleCache = new Map(); // ticker -> { hist, f, price, value }: the same array until something changes

/**
 * Daily candles for a chart: the real ones with the live current-session candle, [] when the
 * server has none (never made up), or the simulation in demo mode.
 */
function getCandles(ticker) {
  const q = quotes[ticker];
  const hist = SIMULATED ? simulateHistory(ticker) : realHistory[ticker];
  const f = SIMULATED ? null : forming[ticker];
  const price = SIMULATED ? q?.price : null;
  const hit = candleCache.get(ticker);
  if (hit && hit.hist === hist && hit.f === f && hit.price === price) return hit.value;
  let value = [];
  if (SIMULATED && hist?.length) {
    const last = hist.at(-1);
    value = price == null ? hist : [...hist.slice(0, -1), { ...last, close: price, high: Math.max(last.high, price), low: Math.min(last.low, price) }];
  } else if (hist?.length) {
    value = withForming(hist, f);
  }
  candleCache.set(ticker, { hist, f, price, value });
  return value;
}

// ---- intraday candles (1m … 4h) for charts on screen ----------------------------------------
// Loaded from GET /api/market/candles while a chart shows that timeframe, refreshed now and then,
// and the bar now forming moves with the same live prices as the daily candle.

const TF_SEC = { '1m': 60, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400 };
const INTRADAY_REFRESH_MS = { 60: 30_000, 300: 60_000, 900: 120_000, 1800: 180_000, 3600: 300_000, 14400: 600_000 };
const intraday = new Map(); // `${ticker}|${tf}` -> { ticker, tf, sec, status, bars, forming, source, reason, at, watchers, timer, value }
const EMPTY_INTRADAY = { status: 'idle', bars: [], source: null, reason: null };

/** The bar a live price falls in, on the grid of the bars we have (providers do not all start 4h bars at the same hour). */
function formingBar(bars, price, asOfMs, sec, prior) {
  const last = bars.at(-1);
  const at = Math.floor(asOfMs / 1000);
  const t = last ? last.t + Math.floor((at - last.t) / sec) * sec : at - (at % sec);
  if (last && t < last.t) return null;
  const base = last?.t === t ? last : null;
  const seen = prior?.t === t ? prior : null;
  const open = base?.open ?? seen?.open ?? (last && last.t === t - sec ? last.close : price);
  return {
    t, open, close: price, live: true, volume: base?.volume ?? null,
    high: Math.max(price, open, base?.high ?? -Infinity, seen?.high ?? -Infinity),
    low: Math.min(price, open, base?.low ?? Infinity, seen?.low ?? Infinity),
  };
}

function intradayValue(e) {
  if (e.value) return e.value;
  let bars = e.bars;
  if (e.forming) {
    const last = bars.at(-1);
    if (last?.t === e.forming.t) bars = [...bars.slice(0, -1), e.forming];
    else if (!last || e.forming.t > last.t) bars = [...bars, e.forming];
  }
  e.value = { status: e.status, bars, source: e.source, reason: e.reason, at: e.at };
  return e.value;
}

function updateIntradayForming(t) {
  const q = quotes[t];
  if (!SIMULATED && (!q?.real || !['live', 'delayed'].includes(q.status) || !String(q.asOf || '').includes('T'))) return;
  if (q?.price == null) return;
  const at = SIMULATED ? Date.now() : Date.parse(q.asOf);
  for (const e of intraday.values()) {
    if (e.ticker !== t || !e.bars.length) continue;
    const f = formingBar(e.bars, q.price, at, e.sec, e.forming);
    if (!f) continue;
    // A finished bar the server has not sent yet stays on the chart.
    if (e.forming && f.t > e.forming.t && e.forming.t > e.bars.at(-1).t) {
      const { live, ...bar } = e.forming; // eslint-disable-line no-unused-vars
      e.bars = [...e.bars, bar];
    }
    e.forming = f;
    e.value = null;
  }
}

/** Demo mode: a deterministic random walk that ends at the simulated price. */
function simulateIntraday(ticker, sec) {
  const q = quotes[ticker];
  const rnd = mulberry32(hashStr(`${ticker}|${sec}`) ^ 0x51ed27);
  const vol = (q?.vol || 0.002) * Math.sqrt(sec / 3600) * 0.6;
  const n = 600;
  const end = Math.floor(Date.now() / 1000 / sec) * sec;
  const closes = [q?.price ?? 100];
  for (let i = 1; i < n; i++) closes.push(closes[i - 1] / (1 + gauss(rnd) * vol));
  closes.reverse();
  const dp = q?.dp ?? 2;
  const r = (v) => Number(v.toFixed(dp));
  return closes.map((close, i) => {
    const open = i ? closes[i - 1] : close;
    const high = Math.max(open, close) * (1 + Math.abs(gauss(rnd)) * vol * 0.4);
    const low = Math.min(open, close) * (1 - Math.abs(gauss(rnd)) * vol * 0.4);
    return { t: end - (n - 1 - i) * sec, open: r(open), high: r(high), low: r(low), close: r(close), volume: Math.round(1e4 * (0.3 + rnd() * 1.4)) };
  });
}

async function loadIntraday(e) {
  clearTimeout(e.timer);
  e.timer = null;
  if (!e.watchers) return;
  if (SIMULATED) {
    Object.assign(e, { status: 'ready', bars: simulateIntraday(e.ticker, e.sec), source: 'Simulated', reason: null, at: Date.now(), value: null });
    notify();
    return;
  }
  if (typeof document !== 'undefined' && document.hidden) { e.timer = setTimeout(() => loadIntraday(e), 5_000); return; }
  if (!e.bars.length) { e.status = 'loading'; e.value = null; notify(); }
  try {
    const data = await getJSON(`/api/market/candles?symbol=${encodeURIComponent(e.ticker)}&tf=${e.tf}`);
    const dp = quotes[e.ticker]?.dp ?? 2;
    const bars = (data.candles || []).map((b) => ({
      t: b.t, open: roundTo(b.open, dp), high: roundTo(b.high, dp), low: roundTo(b.low, dp), close: roundTo(b.close, dp), volume: b.volume ?? null,
    }));
    if (bars.length) {
      e.bars = bars;
      if (e.forming && e.forming.t < bars.at(-1).t) e.forming = null;
      e.status = 'ready';
      e.reason = null;
    } else if (!e.bars.length) {
      e.status = 'empty';
      e.reason = data.reason || 'no-source';
    }
    e.source = data.source || e.source;
    e.at = Date.now();
  } catch (err) {
    if (!e.bars.length) { e.status = 'error'; e.reason = err.message; }
  }
  e.value = null;
  updateIntradayForming(e.ticker);
  notify();
  // Nothing on this server has these candles: ask again much later (a key may be added, a budget refills).
  const wait = e.status === 'empty' ? (e.reason === 'budget' ? 60_000 : 10 * 60_000) : e.status === 'error' ? 30_000 : INTRADAY_REFRESH_MS[e.sec];
  if (e.watchers) e.timer = setTimeout(() => loadIntraday(e), wait);
}

/** A chart shows `ticker` on an intraday timeframe: load and keep its candles. Returns the undo. */
function watchIntraday(ticker, tf) {
  const sec = TF_SEC[tf];
  if (!ticker || !sec) return () => {};
  const k = `${ticker}|${tf}`;
  let e = intraday.get(k);
  if (!e) { e = { ticker, tf, sec, status: 'idle', bars: [], forming: null, source: null, reason: null, at: 0, watchers: 0, timer: null, value: null }; intraday.set(k, e); }
  e.watchers++;
  if (!e.timer && (!e.at || Date.now() - e.at > INTRADAY_REFRESH_MS[sec] / 2 || e.status !== 'ready')) loadIntraday(e);
  else if (!e.timer) e.timer = setTimeout(() => loadIntraday(e), INTRADAY_REFRESH_MS[sec] / 2);
  return () => {
    e.watchers = Math.max(0, e.watchers - 1);
    if (!e.watchers) { clearTimeout(e.timer); e.timer = null; }
  };
}

/** Intraday candles ({ t: unix s, … }) with the forming bar: { status: 'idle' | 'loading' | 'ready' | 'empty' | 'error', bars, source, reason }. */
function getIntraday(ticker, tf) {
  const e = intraday.get(`${ticker}|${tf}`);
  return e ? intradayValue(e) : EMPTY_INTRADAY;
}

// ---- ticks for charts on screen ------------------------------------------------

const focused = new Map(); // ticker -> number of charts showing it
const lastAsked = new Map(); // ticker -> when /live was last asked for it
let tickTimer = null;
let historyAskedAt = 0;

/**
 * Asks /live for the charts on screen whose market may be open and that have a real-time source,
 * each no more often than the server says it can serve (`tick`: 2.5 s for Pyth or Coinbase, a
 * minute for Twelve Data's free plan). Symbols streaming over the socket below are skipped.
 */
async function pollTicks() {
  tickTimer = null;
  if (!focused.size) return;
  const now = Date.now();
  const due = [...focused.keys()].filter((t) => {
    const q = quotes[t];
    if (!q?.real || !q.tick || q.marketOpen === false || streaming(t)) return false;
    return now - (lastAsked.get(t) || 0) >= Math.max(TICK_POLL_MS, q.tick) - 250;
  });
  if (due.length && status.mode === 'real' && !document.hidden) {
    due.forEach((t) => lastAsked.set(t, now));
    try {
      const data = await getJSON(`/api/market/live?symbols=${encodeURIComponent(due.join(','))}`);
      if (applyTicks(data)) notify();
      // The server has newer candles for a chart on screen (fetched within its credits): load them.
      const newer = Object.values(data.candlesAt || {}).some((at) => at > historyServerAt);
      if (newer && now - historyAskedAt > 2 * 60_000) { historyAskedAt = now; loadHistory().then(notify); }
    } catch {
      // the regular poll keeps prices coming
    }
  }
  syncStream();
  if (focused.size) tickTimer = setTimeout(pollTicks, TICK_POLL_MS);
}

/** A chart showing `ticker` is on screen: tick it every few seconds while its market is live. Returns the undo. */
function focus(ticker) {
  if (SIMULATED || !ticker || typeof document === 'undefined') return () => {};
  focused.set(ticker, (focused.get(ticker) || 0) + 1);
  tickTimer ??= setTimeout(pollTicks, 500);
  syncStream();
  return () => {
    const n = (focused.get(ticker) || 1) - 1;
    if (n > 0) focused.set(ticker, n); else focused.delete(ticker);
    syncStream();
  };
}

// ---- Coinbase's public ticker stream, for a crypto chart on screen ---------------------
// Every trade, straight from the exchange (no key, nothing of the user's is sent), while the
// chart's price comes from Coinbase anyway. If the socket fails, the polling above takes over.

const STREAM_URL = 'wss://ws-feed.exchange.coinbase.com';
let socket = null;
let socketProducts = new Set();
let socketRetry = null;
let socketFails = 0;
const lastStreamed = new Map(); // ticker -> when its last trade arrived
const pending = new Map(); // ticker -> latest trade not shown yet
let flushTimer = null;

const streaming = (t) => Date.now() - (lastStreamed.get(t) || 0) < 10_000;
const productOf = (t) => {
  const q = quotes[t];
  return q?.real && q.coinbase && ['Coinbase', 'Binance'].includes(q.source) ? q.coinbase : null;
};

function syncStream() {
  if (SIMULATED || typeof WebSocket === 'undefined') return;
  const want = new Set(typeof document !== 'undefined' && document.hidden ? [] : [...focused.keys()].map(productOf).filter(Boolean));
  if (!want.size) {
    if (socket) { socket.onclose = null; socket.close(); socket = null; socketProducts = new Set(); }
    return;
  }
  if (!socket) {
    if (socketRetry) return;
    openSocket(want);
    return;
  }
  if (socket.readyState !== WebSocket.OPEN) return;
  const add = [...want].filter((p) => !socketProducts.has(p));
  const drop = [...socketProducts].filter((p) => !want.has(p));
  if (add.length) socket.send(JSON.stringify({ type: 'subscribe', product_ids: add, channels: ['ticker'] }));
  if (drop.length) socket.send(JSON.stringify({ type: 'unsubscribe', product_ids: drop, channels: ['ticker'] }));
  socketProducts = want;
}

function openSocket(products) {
  const ws = new WebSocket(STREAM_URL);
  socket = ws;
  ws.onopen = () => {
    socketFails = 0;
    ws.send(JSON.stringify({ type: 'subscribe', product_ids: [...products], channels: ['ticker'] }));
    socketProducts = new Set(products);
  };
  ws.onmessage = (ev) => {
    let m;
    try { m = JSON.parse(ev.data); } catch { return; }
    if (m.type !== 'ticker' || !m.product_id || m.price == null) return;
    for (const t of focused.keys()) {
      if (productOf(t) !== m.product_id) continue;
      lastStreamed.set(t, Date.now());
      pending.set(t, { price: Number(m.price), bid: m.best_bid != null ? Number(m.best_bid) : null, ask: m.best_ask != null ? Number(m.best_ask) : null, asOf: m.time || new Date().toISOString(), status: 'live', source: 'Coinbase' });
    }
    // Trades can arrive many times a second; the screen is updated four times a second at most.
    flushTimer ??= setTimeout(() => {
      flushTimer = null;
      const batch = Object.fromEntries(pending);
      pending.clear();
      if (applyTicks({ quotes: batch })) notify();
    }, 250);
  };
  ws.onclose = () => {
    if (socket !== ws) return;
    socket = null;
    socketProducts = new Set();
    socketFails++;
    const wait = Math.min(60_000, 2_000 * 2 ** Math.min(socketFails, 5));
    socketRetry = setTimeout(() => { socketRetry = null; syncStream(); }, wait);
  };
  ws.onerror = () => { try { ws.close(); } catch { /* closing anyway */ } };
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
let historyServerAt = 0; // the server's clock when it sent the candles, to compare with its candlesAt
async function loadHistory() {
  try {
    const data = await getJSON(withSymbols('/api/market/history'));
    applyHistory(data);
    historyLoadedAt = Date.now();
    historyServerAt = Date.parse(data.updatedAt) || 0;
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
      document.addEventListener('visibilitychange', () => { if (!document.hidden && status.mode === 'real') pollQuotes(); syncStream(); });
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
  getCandles,
  getIntraday,
  watchIntraday,
  getStatus: () => status,
  start: startRealData,
  focus,
  setWatchSymbols,
  isSimulated: SIMULATED,
};
