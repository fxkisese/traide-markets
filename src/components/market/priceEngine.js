/**
 * Simulated real-time price engine. One shared timer drives every quote in the
 * app; components subscribe through useLivePrice / useLivePrices.
 *
 * DATA IS SIMULATED. To go live, replace `tick()` with a websocket/poll from a
 * licensed feed and keep the same snapshot shape.
 */
import { NSE_STOCKS, GLOBAL_SYMBOLS, NSE_INDICES, STOCK_MAP, GLOBAL_MAP } from '../nse/nseData';
import { mulberry32, hashStr } from '../../lib/utils';

const TICK_MS = 2000;
const SPARK = 48;

const gauss = (rnd = Math.random) => {
  let u = 0, v = 0;
  while (!u) u = rnd();
  while (!v) v = rnd();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

const historyCache = new Map();

/** Deterministic daily candles ending near the reference price. */
export function generateHistory(ticker, days = 260) {
  const key = `${ticker}:${days}`;
  if (historyCache.has(key)) return historyCache.get(key);
  const ref = STOCK_MAP[ticker] || GLOBAL_MAP[ticker];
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
  ...NSE_STOCKS.map((s) => ({ ...s, asset: 'nse', vol: 0.0011 * s.beta, dp: 2 })),
  ...GLOBAL_SYMBOLS,
];

let quotes = {};
let indices = {};
let version = 0;
const subs = new Set();

function init() {
  for (const s of universe) {
    const hist = generateHistory(s.ticker);
    const prevClose = hist[hist.length - 2].close;
    const open = hist[hist.length - 1].open;
    const price = hist[hist.length - 1].close;
    const spark = hist.slice(-SPARK).map((c) => c.close);
    quotes[s.ticker] = {
      ticker: s.ticker, name: s.name, asset: s.asset, dp: s.dp ?? 2, sector: s.sector,
      price, prevClose, open,
      high: Math.max(open, price), low: Math.min(open, price),
      change: price - prevClose, changePct: ((price - prevClose) / prevClose) * 100,
      volume: hist[hist.length - 1].volume, spark, dir: 0, ts: Date.now(), ref: s.price, vol: s.vol,
    };
  }
  computeIndices();
}

function computeIndices() {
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

init();
let timer = null;
const start = () => { if (!timer) timer = setInterval(tick, TICK_MS); };
const stop = () => { clearInterval(timer); timer = null; };
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
}
start();

export const priceStore = {
  subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
  getVersion: () => version,
  getQuotes: () => quotes,
  getIndices: () => indices,
  getQuote: (t) => quotes[t],
};
