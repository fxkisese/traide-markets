import { createPyth } from './pyth.js';
import { createEodhd } from './eodhd.js';
import { createCrypto } from './crypto.js';
import { createTwelveData } from './twelvedata.js';
import { createFinnhubQuotes } from './finnhub.js';
import { createCache } from './cache.js';
import { INSTRUMENTS, INSTRUMENT_MAP, NSE_EODHD, PYTH_PREFIX, isPythKey, pythClass, pythLabel } from '../src/lib/instruments.js';
import { sessionOf, normalizeDaily, mergeAll, tradedSession, marketOpenAt } from '../src/lib/candles.js';
import { NSE_STOCKS } from '../src/components/nse/nseData.js';

/**
 * All market data for the app, behind one interface (GET /api/market/*). Several providers, and for
 * each instrument the freshest price wins:
 *
 *   Pyth        (server/pyth.js)        real-time, every feed the key may read            PYTH_API_KEY
 *   Coinbase    (server/crypto.js)      real-time crypto, public; Binance if it is down   no key
 *   Finnhub     (server/finnhub.js)     real-time US stocks                                FINNHUB_API_KEY
 *   Twelve Data (server/twelvedata.js)  forex, metals, oil, indices, stocks, within credits TWELVEDATA_API_KEY
 *   EODHD       (server/eodhd.js)       delayed prices and daily closes for the rest       EODHD_API_KEY
 *
 * A provider without its key is simply not used. Per instrument the first real-time source (in the
 * order above) with a price from the last 10 minutes is used; when none has one (a closed market, a
 * lapsed plan), the most recent price any of them has, EODHD's included.
 *
 * Each quote says how fresh it is:
 *   status 'live'    : real-time, updated in the last 10 minutes
 *   status 'delayed' : a delayed snapshot, or a real-time price from a market that is now closed
 *   status 'close'   : the last daily close
 *   stale: true      : the provider could not be reached or the budget ran out; this is the last saved value
 *   tick             : how often a chart on screen may ask /live for a new price (ms), null if never
 *   marketOpen       : false in the forex weekend break (or when the exchange says so), null if unknown
 * Instruments with no data at all are listed in `unavailable`; the app never invents a price.
 *
 * Daily candles are trading sessions, as on a broker's chart (src/lib/candles.js): forex, metals and
 * energy days end at 17:00 New York (no Saturday or Sunday candles), crypto days are UTC days. The
 * candles of the source the price comes from are used first; the other sources continue the series
 * before and after them.
 *
 * API keys never leave the server. Everything fetched is saved in the market_cache table, so
 * restarts, serverless cold starts and many open pages do not spend extra requests.
 */

const NSE_NAMES = Object.fromEntries(NSE_STOCKS.map((s) => [s.ticker, s.name]));
const PRIORITY_1 = new Set(['USDKES', 'VIX', 'US500', 'NAS100', 'GBPUSD', 'UK100', 'DE40']);
const BASE_SYMBOLS = [...INSTRUMENTS.map((i) => i.symbol), ...Object.keys(NSE_EODHD)];
const MAX_EXTRA = 50;
const SPARK_DAYS = 48;
const EODHD_WAIT_MS = 4000; // a slow refresh never holds up the price response for long
const TWELVE_WAIT_MS = 4000;
const SOURCE_ORDER = ['Pyth', 'Coinbase', 'Binance', 'Finnhub', 'Twelve Data', 'EODHD'];
const TICK_MS = { Pyth: 2500, Coinbase: 2500, Binance: 2500, Finnhub: 5000 };
export const TF_SECONDS = { '1m': 60, '5m': 300, '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400 };
const MAX_INTRADAY = 1500;

const dpFor = (price, cls) => {
  if (cls === 'stocks') return 2;
  if (!Number.isFinite(price)) return 2;
  if (price >= 1000) return 2;
  if (price >= 10) return cls === 'forex' ? 3 : 2;
  if (price >= 1) return cls === 'forex' ? 5 : 4;
  return 6;
};

// cachePrefix keeps a separate set of saved data (the tests use it so they never touch the real cache).
// publicCrypto: false leaves out the keyless crypto exchanges (tests that must not depend on them).
export function createMarket({ db, apiKey, pythKey, twelveKey, finnhubKey, fetchImpl = fetch, liveSeconds, cachePrefix = '', publicCrypto = true }) {
  const store = createCache(db, cachePrefix);

  const pyth = pythKey ? createPyth({ apiKey: pythKey, fetchImpl, store }) : null;
  const eod = apiKey ? createEodhd({ apiKey, fetchImpl, store, liveSeconds }) : null;
  const crypto = publicCrypto ? createCrypto({ fetchImpl, store }) : null;
  const twelve = twelveKey ? createTwelveData({ apiKey: twelveKey, fetchImpl, store }) : null;
  const finnhub = finnhubKey ? createFinnhubQuotes({ apiKey: finnhubKey, fetchImpl }) : null;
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
      const [base, quote] = p.split('.').pop().split('/');
      // The same instrument on the keyless exchanges (crypto) or Finnhub (US stocks), where its code is plain.
      const more = cls === 'crypto' && quote === 'USD' && /^[A-Z0-9]{2,10}$/.test(base) ? { coinbase: `${base}-USD`, binance: `${base}USDT` }
        : cls === 'stocks' && p.startsWith('Equity.US.') && /^[A-Z]{1,5}$/.test(base) ? { finnhub: base, tv: base } : {};
      return { symbol, label: pythLabel(p), name: p, cls, market: p.split('.').slice(0, -1).join(' ') || 'Pyth', dp: null, pyth: p, priority: 2, live: false, ...more };
    }
    return null;
  }

  const metaOf = (m, price) => ({ label: m.label, name: m.name, cls: m.cls, market: m.market, dp: m.dp ?? dpFor(price, m.cls), currency: m.currency || null, tv: m.tv || null });
  const cryptoItem = (m) => ({ key: m.symbol, coinbase: m.coinbase || null, binance: m.binance || null });
  const isCrypto = (m) => !!(crypto && (m.coinbase || m.binance));
  const timeout = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);
  const twelveItem = (m) => {
    const session = sessionOf(m);
    return { key: m.twelve, session, open: marketOpenAt(Date.now(), session), priority: m.priority };
  };

  /**
   * How often a chart on screen may ask /live for this instrument (ms), by its best real-time
   * source; null when it has none (then there is nothing to ask for).
   */
  function tickFor(m) {
    if (m.pyth && pyth?.readable(m.pyth)) return TICK_MS.Pyth;
    if (isCrypto(m)) return TICK_MS.Coinbase;
    if (m.finnhub && finnhub) return TICK_MS.Finnhub;
    if (m.twelve && twelve) return twelve.tickMs();
    return null;
  }

  /** Pyth has this instrument: a fresh price, or a quiet feed while Pyth itself answers (a closed market). */
  const pythOk = (m, rt) => !!(m.pyth && rt[m.pyth] && (rt[m.pyth].fresh || !pyth.error()));

  /** The real-time prices we have for an instrument, best source first: [{ src, q }]. */
  function candidates(m, ctx) {
    const out = [];
    const p = m.pyth && ctx.rt[m.pyth];
    if (p) out.push({ src: 'pyth', q: { ...p, source: 'Pyth' } });
    const c = ctx.cq[m.symbol];
    if (c) out.push({ src: 'crypto', q: c });
    const f = m.finnhub && ctx.fq[m.finnhub];
    if (f) out.push({ src: 'finnhub', q: f });
    const t = m.twelve && twelve?.quote(m.twelve);
    if (t) out.push({ src: 'twelve', q: t });
    return out;
  }
  const pick = (list) => list.find((x) => x.q.fresh) || list.slice().sort((a, b) => Date.parse(b.q.asOf) - Date.parse(a.q.asOf))[0] || null;

  /** Each source's daily candles for an instrument, as trading sessions. */
  function candleLists(m, ctx) {
    const s = sessionOf(m);
    return {
      pyth: m.pyth ? normalizeDaily(ctx.pythCandles[m.pyth], s) : [],
      crypto: normalizeDaily(ctx.cryptoCandles[m.symbol], s),
      twelve: m.twelve && twelve ? normalizeDaily(twelve.candles(m.twelve), s) : [],
      eodhd: normalizeDaily(eod?.candles(m.symbol), s),
    };
  }

  /** Daily candles of every source for an instrument, `first` source first, merged into one series. */
  function candlesFor(m, ctx, first) {
    const lists = candleLists(m, ctx);
    const order = ['pyth', 'crypto', 'twelve', 'eodhd'];
    if (first && lists[first]) order.unshift(...order.splice(order.indexOf(first), 1));
    return mergeAll(...order.map((k) => lists[k]));
  }

  function fromLive(m, { q }, candles, session, sparkDays = SPARK_DAYS) {
    const day = tradedSession(q.asOf, session); // the session this price belongs to; earlier ones are done
    const done = (candles || []).filter((c) => c.date < day);
    // An exchange's own previous close and session figures are exact; for 24-hour markets the
    // providers' days are not the 17:00 New York sessions, so the candles are used instead.
    const exchange = session.kind === 'exchange';
    const prevClose = (exchange ? q.prevClose : null) ?? done.at(-1)?.close ?? q.prevClose ?? null;
    const change = prevClose != null ? q.price - prevClose : null;
    return {
      price: q.price, prevClose,
      open: exchange ? q.open ?? null : null, high: exchange ? q.high ?? null : null, low: exchange ? q.low ?? null : null, volume: null,
      change, changePct: prevClose ? (change / prevClose) * 100 : null, asOf: q.asOf,
      bid: q.bid ?? null, ask: q.ask ?? null, spark: [...done.slice(-(sparkDays - 1)).map((c) => c.close), q.price],
      status: q.fresh ? 'live' : 'delayed', stale: false, realtime: true, source: q.source,
      tick: tickFor(m), marketOpen: q.marketOpen ?? marketOpenAt(Date.now(), session),
    };
  }

  /** An instrument's price and candles from everything collected. */
  function resolve(m, ctx) {
    const session = sessionOf(m);
    const best = pick(candidates(m, ctx));
    const candles = candlesFor(m, ctx, best?.src);
    const e = eod?.quote(m.symbol, SPARK_DAYS, { candles, dayOf: (iso) => tradedSession(iso, session) }) ?? null;
    let quote = null;
    if (best && (best.q.fresh || !e || Date.parse(best.q.asOf) >= Date.parse(e.asOf))) quote = fromLive(m, best, candles, session);
    // A delayed price for now, but the chart on screen may ask a real-time source for a fresh one.
    else if (e) quote = { ...e, tick: tickFor(m), marketOpen: marketOpenAt(Date.now(), session) };
    return { quote, candles };
  }

  async function collect(extra = []) {
    const extras = [...new Set(extra)].filter((s) => !BASE_SYMBOLS.includes(s)).slice(0, MAX_EXTRA);
    const metas = [...BASE_SYMBOLS, ...extras].map(describe).filter(Boolean);
    const pythMetas = metas.filter((m) => m.pyth);
    const sessions = Object.fromEntries(pythMetas.map((m) => [m.pyth, sessionOf(m)]));
    // Pyth first: that call also finds out which feeds the key may read, which candles() needs.
    const rt = pyth ? await pyth.latest(pythMetas.map((m) => m.pyth)) : {};
    const need = metas.filter((m) => !pythOk(m, rt));
    const cryptoMetas = metas.filter(isCrypto);
    const [pythCandles, cq, cryptoCandles, fq] = await Promise.all([
      pyth ? pyth.candles(pythMetas.map((m) => m.pyth), sessions).catch(() => ({})) : {},
      crypto ? crypto.latest(need.filter(isCrypto).map(cryptoItem)) : {},
      crypto && cryptoMetas.length ? crypto.candles(cryptoMetas.map(cryptoItem)).catch(() => ({})) : {},
      finnhub ? finnhub.latest(need.filter((m) => m.finnhub).map((m) => m.finnhub)) : {},
    ]);
    const ctx = { rt, cq, fq, pythCandles, cryptoCandles };
    // Twelve Data and EODHD refresh side by side, each for a few seconds at most (a serverless
    // request has little time); what they do not finish in time is saved for the next request.
    const slow = [];
    if (twelve) {
      const tw = need.filter((m) => m.twelve);
      slow.push(timeout(twelve.refresh({
        quotes: tw.filter((m) => !(m.finnhub && fq[m.finnhub])).map(twelveItem),
        candles: tw.map(twelveItem),
      }), TWELVE_WAIT_MS));
    }
    if (eod) {
      await eod.load();
      // EODHD's small budget goes where nothing else has prices, or up-to-date candles.
      const recent = new Date(Date.now() - 5 * 864e5).toISOString().slice(0, 10);
      const items = [];
      for (const m of metas) {
        if (!m.eodhd) continue;
        const realtime = candidates(m, ctx).length > 0;
        const l = candleLists(m, ctx);
        const others = mergeAll(l.pyth, l.crypto, l.twelve);
        if (realtime && others.length >= 20 && others.at(-1).date >= recent) continue;
        items.push({ symbol: m.symbol, code: m.eodhd, priority: m.priority, live: m.live && !realtime });
      }
      slow.push(timeout(eod.refresh(items), EODHD_WAIT_MS));
    }
    await Promise.all(slow);
    return { metas, ctx };
  }

  const sourceList = (quotes) => SOURCE_ORDER.filter((s) => Object.values(quotes).some((q) => q.source === s)).join(' + ') || null;
  const errors = () => [
    pyth?.error() && `Live prices: ${pyth.error()}`, twelve?.error() && `Twelve Data: ${twelve.error()}`, eod?.error(),
  ].filter(Boolean).join(' · ') || null;

  /** Latest prices: every built-in instrument plus `extra` symbols (a watchlist). */
  async function quotes(extra = []) {
    const { metas, ctx } = await collect(extra);
    const out = {};
    const instruments = {};
    const unavailable = [];
    for (const m of metas) {
      const { quote: q } = resolve(m, ctx);
      instruments[m.symbol] = metaOf(m, q?.price);
      if (q) out[m.symbol] = { ...q, live: q.status !== 'close' };
      else unavailable.push(m.symbol);
    }
    lastAvailable = new Set(Object.keys(out));
    const anyLive = Object.values(out).some((q) => q.realtime && q.status === 'live');
    return {
      source: sourceList(out),
      updatedAt: new Date().toISOString(),
      refreshSeconds: anyLive ? 15 : 60,
      budget: eod?.usage() ? { used: eod.usage().used, limit: eod.usage().limit } : null,
      error: errors(),
      instruments, quotes: out, unavailable,
    };
  }

  /** Daily candles per symbol, for charts and indicators. Larger, so the app asks for it rarely. */
  async function history(extra = []) {
    const { metas, ctx } = await collect(extra);
    const out = {};
    const used = {};
    for (const m of metas) {
      const { quote, candles } = resolve(m, ctx);
      if (candles.length) out[m.symbol] = candles;
      if (quote) used[m.symbol] = quote;
    }
    return { source: sourceList(used), updatedAt: new Date().toISOString(), history: out };
  }

  /**
   * Real-time prices only, for the charts on screen (polled every few seconds): no EODHD, no candles.
   * Symbols without a real-time source are left out; the app keeps its regular quotes for those.
   */
  async function live(symbols = []) {
    const metas = [...new Set(symbols)].map(describe).filter(Boolean);
    const pythMetas = metas.filter((m) => m.pyth);
    const rt = pyth && pythMetas.length ? await pyth.latest(pythMetas.map((m) => m.pyth), { maxAgeMs: 1000 }) : {};
    const need = metas.filter((m) => !(m.pyth && rt[m.pyth]?.fresh));
    const [cq, fq] = await Promise.all([
      crypto ? crypto.latest(need.filter(isCrypto).map(cryptoItem), { maxAgeMs: 1000 }) : {},
      finnhub ? finnhub.latest(need.filter((m) => m.finnhub).map((m) => m.finnhub), { maxAgeMs: 3000 }) : {},
    ]);
    // Twelve Data: the chart's price first, and its candles if they are missing or old (within the credits).
    const tw = twelve ? need.filter((m) => m.twelve && !fq[m.finnhub]?.fresh && !cq[m.symbol]?.fresh) : [];
    if (tw.length) await timeout(twelve.refresh({ quotes: tw.map(twelveItem), candles: tw.map(twelveItem), focus: tw.map((m) => m.twelve) }), TWELVE_WAIT_MS);
    const ctx = { rt, cq, fq };
    const out = {};
    const candlesAt = {};
    for (const m of metas) {
      if (m.twelve && twelve?.candlesChangedAt(m.twelve)) candlesAt[m.symbol] = twelve.candlesChangedAt(m.twelve);
      const best = pick(candidates(m, ctx));
      if (!best) continue;
      const session = sessionOf(m);
      const { q } = best;
      out[m.symbol] = {
        price: q.price, bid: q.bid ?? null, ask: q.ask ?? null, asOf: q.asOf, status: q.fresh ? 'live' : 'delayed', realtime: true, source: q.source,
        tick: tickFor(m), marketOpen: q.marketOpen ?? marketOpenAt(Date.now(), session),
        ...(session.kind === 'exchange' && q.open != null ? { open: q.open, high: q.high ?? null, low: q.low ?? null } : {}),
      };
    }
    return { updatedAt: new Date().toISOString(), quotes: out, candlesAt, error: errors() };
  }

  /**
   * Intraday candles for the chart (tf: 1m 5m 15m 30m 1h 4h), from the first source that has them:
   * Pyth, then Coinbase/Binance, then Twelve Data (one credit a request, shared and saved).
   * Returns { symbol, tf, candles: [{ t (unix s), open, high, low, close, volume }], source, reason }.
   * reason (when there are no candles): 'no-source' (no provider has intraday data for it on this
   * server), 'budget' (Twelve Data credits spent for now), 'error'.
   */
  async function intraday(symbol, tf) {
    const sec = TF_SECONDS[tf];
    const m = describe(symbol);
    const empty = (reason) => ({ symbol, tf, candles: [], source: null, updatedAt: new Date().toISOString(), reason });
    if (!m || !sec) return empty('no-source');
    const session = sessionOf(m);
    let got = null;
    let reason = 'no-source';
    if (!got && m.pyth && pyth) {
      const b = await pyth.intraday(m.pyth, sec).catch(() => null);
      if (b?.length) got = { source: 'Pyth', bars: b };
    }
    if (!got && isCrypto(m)) {
      const r = await crypto.intraday(cryptoItem(m), sec).catch(() => null);
      if (r?.bars?.length) got = r;
      else reason = 'error';
    }
    if (!got && m.twelve && twelve) {
      const r = await twelve.series(m.twelve, sec);
      if (r.bars.length) got = { source: 'Twelve Data', bars: r.bars };
      else reason = r.reason || 'error';
    }
    if (!got) return empty(reason);
    const fx = session.kind === 'fx';
    const candles = got.bars
      .filter((b) => !fx || marketOpenAt(b.t * 1000, session) !== false) // flat quotes in the weekend break
      .slice(-MAX_INTRADAY)
      .map((b) => ({ t: b.t, open: b.open ?? b.close, high: b.high ?? b.close, low: b.low ?? b.close, close: b.close, volume: fx ? null : b.volume ?? null }));
    return { symbol, tf, candles, source: got.source, updatedAt: new Date().toISOString() };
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

  return { quotes, history, live, intraday, search, describe };
}
