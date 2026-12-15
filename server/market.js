import { createPyth } from './pyth.js';

/**
 * Real market prices, served to the app at GET /api/market/quotes.
 *   Pyth (server/pyth.js): real-time prices for the symbols it covers and the key is entitled to.
 *   EODHD (eodhd.com): Nairobi stocks, USD/KES, VIX, anything Pyth cannot serve, and the daily
 *   candles for every symbol (sparklines, charts, indicators, previous close).
 *
 * The API key never leaves the server. Prices are cached in memory and saved in the database
 * (table market_cache), so restarts and many open pages do not spend extra API calls.
 *
 * Two kinds of data are combined per symbol:
 *   live  : EODHD "Live (delayed)" snapshot: about 1 min behind for forex and crypto,
 *           15-20 min for stocks and indices. Only used when EODHD returns a real price.
 *   daily : end-of-day candles. Used for the sparkline, and as the price itself when there is
 *           no live price (Nairobi stocks and metals on the free plan). The quote then says
 *           which day's close it is, so the app never passes an old price off as live.
 *
 * Symbols with no data at all are left out: the app shows nothing rather than a made-up number.
 */

// App ticker -> EODHD code. Nairobi codes come from EODHD's XNAI symbol list (checked 2026-12-14).
export const MARKET_SYMBOLS = {
  SCOM: 'SAFARI.XNAI', EQTY: 'EBL.XNAI', KCB: 'KCB.XNAI', EABL: 'EABREW.XNAI', ABSA: 'BBLK.XNAI',
  COOP: 'CBKL.XNAI', NCBA: 'NIC.XNAI', SCBK: 'SCBK.XNAI', SBIC: 'CFC.XNAI', DTK: 'DTB.XNAI',
  BAT: 'BATK.XNAI', KEGN: 'KENGEN.XNAI', KPLC: 'KPLC.XNAI', TOTL: 'TOTAL.XNAI', BAMB: 'BAMBURI.XNAI',
  JUB: 'JUBILEE.XNAI', BRIT: 'BRITAM.XNAI', CTUM: 'CENTUM.XNAI', KQ: 'KAL.XNAI', NMG: 'NMG.XNAI',
  KNRE: 'KENRE.XNAI', CRWN: 'CPKL.XNAI',
  USDKES: 'USDKES.FOREX', EURUSD: 'EURUSD.FOREX', GBPUSD: 'GBPUSD.FOREX', USDJPY: 'USDJPY.FOREX',
  XAUUSD: 'XAUUSD.FOREX', BRENT: 'XBRUSD.FOREX',
  US500: 'GSPC.INDX', NAS100: 'NDX.INDX', VIX: 'VIX.INDX',
  BTCUSD: 'BTC-USD.CC', ETHUSD: 'ETH-USD.CC',
};

// Symbols the free plan returns live prices for (tested 2026-12-14). On a paid plan every symbol
// is asked for a live price, and any that come back empty fall back to the daily close.
const FREE_PLAN_LIVE = new Set(['USDKES', 'EURUSD', 'GBPUSD', 'USDJPY', 'US500', 'NAS100', 'VIX', 'BTCUSD', 'ETHUSD']);

const BASE = 'https://eodhd.com/api';
const CHUNK = 15; // EODHD recommends 15-20 symbols per live request
const SPARK_DAYS = 48;
const HISTORY_DAYS = 400; // calendar days: about 270 trading days, enough for the 200-day indicators
const CACHE_KEY = 'eodhd:v1';

const num = (v) => (v === null || v === undefined || v === '' || v === 'NA' ? null : Number.isFinite(Number(v)) ? Number(v) : null);
const now = () => Date.now();

export function createMarket({ db, apiKey, pythKey, fetchImpl = fetch, liveSeconds, historySeconds }) {
  const pyth = pythKey ? createPyth({
    apiKey: pythKey, fetchImpl,
    remember: { // feeds this key is not entitled to, kept in the same cache table
      load: async () => { await ensureTable(); const d = (await db(`select data from market_cache where key = $1`, ['pyth:refused']))[0]?.data; return d?.at > Date.now() - 86_400_000 ? d.ids : null; }, // re-checked daily, in case the plan changes
      save: async (ids) => { await ensureTable(); await db(`insert into market_cache (key, data, updated_at) values ($1, $2, now()) on conflict (key) do update set data = excluded.data, updated_at = now()`, ['pyth:refused', JSON.stringify({ ids, at: Date.now() })]); },
    },
  }) : null;
  let state = null; // { plan, live: {ticker: quote}, liveAt, history: {ticker: candles}, historyAt, error }
  let inflight = null;
  let tableReady = null;

  const ensureTable = () => (tableReady ??= db(
    `create table if not exists market_cache (key text primary key, data jsonb not null, updated_at timestamptz not null default now())`, [],
  ).catch((e) => { tableReady = null; throw e; }));

  async function load() {
    try {
      await ensureTable();
      const [row] = await db(`select data from market_cache where key = $1`, [CACHE_KEY]);
      return row?.data ?? null;
    } catch (e) {
      console.warn('[market] could not read saved prices:', e.message);
      return null;
    }
  }
  async function save() {
    try {
      await ensureTable();
      await db(`insert into market_cache (key, data, updated_at) values ($1, $2, now())
                on conflict (key) do update set data = excluded.data, updated_at = now()`, [CACHE_KEY, JSON.stringify(state)]);
    } catch (e) {
      console.warn('[market] could not save prices:', e.message);
    }
  }

  async function get(path, params = {}) {
    const qs = new URLSearchParams({ ...params, api_token: apiKey, fmt: 'json' });
    const res = await fetchImpl(`${BASE}/${path}?${qs}`, { headers: { Accept: 'application/json' } });
    if (res.status === 402) throw new Error('EODHD daily request limit reached. Prices stay at their last update until it resets (midnight GMT).');
    if (res.status === 401 || res.status === 403) throw new Error('EODHD rejected the API key. Check EODHD_API_KEY.');
    if (!res.ok) throw new Error(`EODHD returned ${res.status} for ${path.split('?')[0]}`);
    return res.json();
  }

  async function detectPlan() {
    try {
      const u = await get('user'); // does not count against the daily limit
      return u?.subscriptionType || 'unknown';
    } catch {
      return 'unknown';
    }
  }

  const ttl = (plan) => {
    const free = plan === 'free';
    return {
      live: (num(liveSeconds) ?? (free ? 3600 : 60)) * 1000,
      history: (num(historySeconds) ?? (free ? 12 * 3600 : 3600)) * 1000,
    };
  };

  async function fetchLive(plan, skip = new Set()) {
    // Symbols Pyth is serving live are skipped: no EODHD call is spent on them.
    const tickers = Object.keys(MARKET_SYMBOLS).filter((t) => (plan !== 'free' || FREE_PLAN_LIVE.has(t)) && !skip.has(t));
    if (!tickers.length) return {};
    const out = {};
    for (let i = 0; i < tickers.length; i += CHUNK) {
      const part = tickers.slice(i, i + CHUNK);
      const codes = part.map((t) => MARKET_SYMBOLS[t]);
      const rows = [].concat(await get(`real-time/${encodeURIComponent(codes[0])}`, codes.length > 1 ? { s: codes.slice(1).join(',') } : {}));
      for (const r of rows) {
        const ticker = part.find((t) => MARKET_SYMBOLS[t] === r?.code);
        const price = num(r?.close);
        const ts = num(r?.timestamp);
        if (!ticker || price == null || !ts) continue; // no live price: the daily close is used instead
        out[ticker] = {
          price, prevClose: num(r.previousClose), open: num(r.open), high: num(r.high), low: num(r.low),
          volume: num(r.volume), change: num(r.change), changePct: num(r.change_p), asOf: new Date(ts * 1000).toISOString(),
        };
      }
    }
    return out;
  }

  async function fetchHistory() {
    const from = new Date(now() - HISTORY_DAYS * 864e5).toISOString().slice(0, 10);
    const out = {};
    const failed = [];
    const tickers = Object.keys(MARKET_SYMBOLS);
    // A few at a time: fast, but well inside EODHD's per-minute limit.
    for (let i = 0; i < tickers.length; i += 6) {
      await Promise.all(tickers.slice(i, i + 6).map(async (t) => {
        try {
          const rows = await get(`eod/${encodeURIComponent(MARKET_SYMBOLS[t])}`, { from });
          const candles = (Array.isArray(rows) ? rows : [])
            .map((c) => ({ date: c.date, open: num(c.open), high: num(c.high), low: num(c.low), close: num(c.close), volume: num(c.volume) }))
            .filter((c) => c.date && c.close != null);
          if (candles.length) out[t] = candles;
        } catch (e) {
          if (/limit|rejected/.test(e.message)) throw e;
          failed.push(t);
        }
      }));
    }
    if (failed.length) console.warn('[market] no daily data for', failed.join(', '));
    return out;
  }

  async function refresh() {
    if (!state) state = (await load()) || { plan: null, live: {}, liveAt: 0, history: {}, historyAt: 0 };
    if (!apiKey) return; // Pyth only: no daily candles or Nairobi prices
    if (!state.plan || state.plan === 'unknown') state.plan = await detectPlan();
    const { live: liveTtl, history: historyTtl } = ttl(state.plan);
    const t = now();
    if (t < (state.retryAt || 0)) return; // waiting after a failure
    let changed = false;
    try {
      if (t - (state.historyAt || 0) > historyTtl) {
        const h = await fetchHistory();
        if (Object.keys(h).length) { state.history = { ...state.history, ...h }; state.historyAt = t; changed = true; }
      }
      if (t - (state.liveAt || 0) > liveTtl) {
        state.live = await fetchLive(state.plan, pyth ? await pyth.covers() : undefined);
        state.liveAt = t;
        changed = true;
      }
      state.error = null;
    } catch (e) {
      console.warn('[market]', e.message);
      state.error = e.message;
      // Wait a few minutes before trying again, instead of retrying on every request.
      state.retryAt = t + 5 * 60_000;
    }
    if (changed) await save();
  }

  function quote(ticker, rt) {
    const candles = state.history?.[ticker] || [];
    const spark = candles.slice(-SPARK_DAYS).map((c) => c.close);
    if (rt) {
      // Real-time Pyth price. The previous close is the last full day's close from EODHD.
      const day = rt.asOf.slice(0, 10);
      const done = candles.filter((c) => c.date < day);
      const prevClose = done.at(-1)?.close ?? state.live?.[ticker]?.prevClose ?? null;
      const change = prevClose != null ? rt.price - prevClose : null;
      return {
        price: rt.price, prevClose, open: null, high: null, low: null, volume: null,
        change, changePct: prevClose ? (change / prevClose) * 100 : null, asOf: rt.asOf,
        bid: rt.bid, ask: rt.ask, publishers: rt.publishers,
        spark: [...done.slice(-(SPARK_DAYS - 1)).map((c) => c.close), rt.price], live: true, realtime: true, source: 'Pyth',
      };
    }
    const live = state.live?.[ticker];
    if (live) {
      const prevClose = live.prevClose ?? candles.at(-2)?.close ?? null;
      const change = live.change ?? (prevClose != null ? live.price - prevClose : null);
      const changePct = live.changePct ?? (prevClose ? (change / prevClose) * 100 : null);
      // Today's live price replaces today's (possibly partial) daily candle at the end of the sparkline.
      const lastDay = candles.at(-1)?.date;
      const sparkLive = lastDay === live.asOf.slice(0, 10) ? [...spark.slice(0, -1), live.price] : [...spark.slice(-(SPARK_DAYS - 1)), live.price];
      return { ...live, prevClose, change, changePct, spark: sparkLive, live: true };
    }
    if (!candles.length) return null;
    const last = candles.at(-1);
    const prev = candles.at(-2);
    const change = prev ? last.close - prev.close : null;
    return {
      price: last.close, prevClose: prev?.close ?? null, open: last.open, high: last.high, low: last.low, volume: last.volume,
      change, changePct: prev?.close ? (change / prev.close) * 100 : null, asOf: last.date, spark, live: false,
    };
  }

  const fresh = async () => {
    if (!inflight) inflight = refresh().finally(() => { inflight = null; });
    await inflight;
  };

  /** Daily candles per symbol, for charts and indicators. Larger, so the app asks for it rarely. */
  async function history() {
    await fresh();
    return { source: apiKey ? 'EODHD' : null, updatedAt: state.historyAt ? new Date(state.historyAt).toISOString() : null, history: state.history || {} };
  }

  async function quotes() {
    const [, rt] = await Promise.all([fresh(), pyth ? pyth.latest() : {}]);
    const out = {};
    for (const t of Object.keys(MARKET_SYMBOLS)) {
      const q = quote(t, rt[t]);
      if (q) out[t] = q;
    }
    const { live } = ttl(state.plan);
    const usingPyth = Object.keys(rt).length > 0;
    return {
      source: [usingPyth && 'Pyth', apiKey && 'EODHD'].filter(Boolean).join(' + ') || null,
      plan: state.plan,
      updatedAt: new Date(usingPyth ? now() : Math.max(state.liveAt || 0, state.historyAt || 0) || now()).toISOString(),
      // Real-time prices are worth asking for often; EODHD-only data changes at most once a minute.
      refreshSeconds: usingPyth ? 10 : Math.max(60, Math.round(live / 1000)),
      error: state.error || (pyth?.error() ? `Live prices: ${pyth.error()}` : null),
      quotes: out,
    };
  }

  return { quotes, history };
}
