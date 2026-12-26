/**
 * Crypto prices and daily candles from public exchange APIs (no key, no plan):
 *
 *   Coinbase Exchange (first choice)
 *     price   : GET https://api.exchange.coinbase.com/products/BTC-USD/ticker  -> { price, bid, ask, time, volume }
 *     candles : GET https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=86400
 *               -> [[time, low, high, open, close, volume]], newest first, at most 300 a request
 *   Binance public market data (fallback, USDT pairs; Binance refuses US-hosted servers, so it may not answer)
 *     price   : GET https://data-api.binance.vision/api/v3/ticker/24hr?symbol=BTCUSDT
 *     candles : GET https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=1d&limit=420
 *
 * Daily candles are UTC days, as crypto charts draw them, with volume in coins traded on that exchange.
 * Intraday candles (1m … 4h) for the chart come from the same endpoints with a smaller granularity.
 * The browser also streams Coinbase's ticker directly for a crypto chart on screen (priceEngine.js).
 *
 * `store` ({ load(key), save(key, data) }) keeps the candles in the database between restarts.
 */

const COINBASE = 'https://api.exchange.coinbase.com';
const BINANCE = 'https://data-api.binance.vision/api/v3';
const PRICE_TTL_MS = 5_000;
const STALE_MS = 10 * 60_000;
const CANDLE_TTL_MS = 10 * 60_000;
const KEEP_DAYS = 420;
const DOWN_MS = 60_000; // after a failure, use the fallback for a minute
const TIMEOUT_MS = 4_000;

const num = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);
const nowMs = () => Date.now();

export function createCrypto({ fetchImpl = fetch, store = null }) {
  const prices = new Map(); // key -> { at, quote }
  const inflight = new Map();
  const down = { coinbase: 0, binance: 0 }; // an exchange that could not be reached: skipped until then
  const unknown = new Map(); // product or pair the exchange does not list -> until
  let history = null; // { [product]: { at, source, candles } }
  let historyLoading = null;
  let lastError = null;

  async function getJSON(url) {
    const signal = typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(TIMEOUT_MS) : undefined;
    const res = await fetchImpl(url, { headers: { Accept: 'application/json', 'User-Agent': 'traide-markets' }, signal });
    if (!res.ok) throw Object.assign(new Error(`${new URL(url).host} returned ${res.status}`), { status: res.status });
    return res.json();
  }
  // Not listed (or no price): that one symbol is skipped for a day. Anything else: the whole exchange for a minute.
  function failed(exchange, code, e) {
    lastError = `${exchange === 'coinbase' ? 'Coinbase' : 'Binance'}: ${e.message}`;
    if (e.noPrice || [400, 404].includes(e.status)) unknown.set(code, nowMs() + 24 * 3600_000);
    else down[exchange] = nowMs() + DOWN_MS;
  }
  const usable = (exchange, code) => code && nowMs() > down[exchange] && !(unknown.get(code) > nowMs());

  async function coinbaseTicker(product) {
    const j = await getJSON(`${COINBASE}/products/${encodeURIComponent(product)}/ticker`);
    const price = num(j?.price);
    if (price == null || price <= 0) throw Object.assign(new Error(`no price for ${product}`), { noPrice: true });
    const t = Date.parse(j.time) || nowMs();
    return { price, bid: num(j.bid), ask: num(j.ask), asOf: new Date(t).toISOString(), fresh: nowMs() - t <= STALE_MS, source: 'Coinbase' };
  }

  async function binanceTicker(pair) {
    const j = await getJSON(`${BINANCE}/ticker/24hr?symbol=${encodeURIComponent(pair)}`);
    const price = num(j?.lastPrice);
    if (price == null || price <= 0) throw Object.assign(new Error(`no price for ${pair}`), { noPrice: true });
    const t = num(j.closeTime) || nowMs();
    return { price, bid: num(j.bidPrice), ask: num(j.askPrice), asOf: new Date(Math.min(t, nowMs())).toISOString(), fresh: nowMs() - t <= STALE_MS, source: 'Binance' };
  }

  /** One instrument's price, Coinbase first. item: { coinbase, binance }. */
  async function fetchOne(item) {
    if (usable('coinbase', item.coinbase)) {
      try { return await coinbaseTicker(item.coinbase); } catch (e) { failed('coinbase', item.coinbase, e); }
    }
    if (usable('binance', item.binance)) {
      try { return await binanceTicker(item.binance); } catch (e) { failed('binance', item.binance, e); }
    }
    return null;
  }

  /**
   * Latest prices: { [key]: { price, bid, ask, asOf, fresh, source } } for items [{ key, coinbase, binance }].
   * maxAgeMs: how old a saved price may be before the exchange is asked again. Never throws.
   */
  async function latest(items, { maxAgeMs = PRICE_TTL_MS } = {}) {
    await Promise.all(items.map(async (it) => {
      const hit = prices.get(it.key);
      if (hit && nowMs() - hit.at < maxAgeMs) return;
      if (!inflight.has(it.key)) {
        inflight.set(it.key, fetchOne(it).then((q) => { if (q) prices.set(it.key, { at: nowMs(), quote: q }); }).finally(() => inflight.delete(it.key)));
      }
      await inflight.get(it.key);
    }));
    const out = {};
    for (const it of items) {
      const p = prices.get(it.key);
      if (!p) continue;
      // An old saved price (the exchanges could not be reached since) is shown as delayed.
      out[it.key] = nowMs() - p.at > 2 * 60_000 ? { ...p.quote, fresh: false } : p.quote;
    }
    return out;
  }

  // ---- daily candles -----------------------------------------------------------
  async function loadHistory() {
    if (history) return history;
    historyLoading ??= (async () => {
      const saved = await store?.load('crypto:history').catch(() => null);
      history = saved && typeof saved === 'object' ? saved : {};
      return history;
    })().finally(() => { historyLoading = null; });
    return historyLoading;
  }

  async function coinbaseDays(product, saved) {
    const rows = [];
    const page = async (qs = '') => {
      const j = await getJSON(`${COINBASE}/products/${encodeURIComponent(product)}/candles?granularity=86400${qs}`);
      if (!Array.isArray(j)) throw new Error('Coinbase candles: unexpected reply');
      rows.push(...j);
      return j;
    };
    const latestPage = await page();
    const oldest = Math.min(...latestPage.map((r) => r[0]));
    const have = saved?.source === 'Coinbase' ? saved.candles || [] : [];
    // Older days once (a full page is 300 days); after that only the latest page is fetched again.
    if (latestPage.length >= 300 && !(have.length && have[0].date <= isoDay((oldest - 86400) * 1000))) {
      const end = (oldest - 86400) * 1000;
      await page(`&start=${new Date(end - 299 * 864e5).toISOString()}&end=${new Date(end).toISOString()}`).catch(() => {});
    }
    const byDate = new Map(have.map((c) => [c.date, c]));
    for (const [t, low, high, open, close, volume] of rows) {
      if (num(close) == null) continue;
      byDate.set(isoDay(t * 1000), { date: isoDay(t * 1000), open: num(open), high: num(high), low: num(low), close: num(close), volume: num(volume) });
    }
    return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-KEEP_DAYS);
  }

  async function binanceDays(pair) {
    const j = await getJSON(`${BINANCE}/klines?symbol=${encodeURIComponent(pair)}&interval=1d&limit=${KEEP_DAYS}`);
    if (!Array.isArray(j)) throw new Error('Binance candles: unexpected reply');
    return j.map(([t, open, high, low, close, volume]) => ({ date: isoDay(t), open: num(open), high: num(high), low: num(low), close: num(close), volume: num(volume) }))
      .filter((c) => c.close != null);
  }

  /**
   * Daily candles (UTC days): { [key]: candles } for items [{ key, coinbase, binance }].
   * Refreshed every few minutes; the saved copy is used meanwhile and if the exchanges cannot be reached.
   */
  async function candles(items) {
    await loadHistory();
    const stale = items.filter((it) => !history[it.key] || nowMs() - history[it.key].at > CANDLE_TTL_MS);
    if (stale.length) {
      let changed = false;
      await Promise.all(stale.map(async (it) => {
        const saved = history[it.key];
        try {
          let list = null;
          let source = null;
          if (usable('coinbase', it.coinbase)) {
            try { list = await coinbaseDays(it.coinbase, saved); source = 'Coinbase'; } catch (e) { failed('coinbase', it.coinbase, e); }
          }
          if (!list?.length && usable('binance', it.binance)) {
            try { list = await binanceDays(it.binance); source = 'Binance'; } catch (e) { failed('binance', it.binance, e); }
          }
          if (list?.length) { history[it.key] = { at: nowMs(), source, candles: list }; changed = true; return; }
          throw new Error('no candles');
        } catch {
          if (saved) saved.at = nowMs() - CANDLE_TTL_MS + 5 * 60_000; // try again in 5 minutes
          else history[it.key] = { at: nowMs() - CANDLE_TTL_MS + 5 * 60_000, source: null, candles: [] };
        }
      }));
      if (changed) store?.save('crypto:history', history).catch(() => {});
    }
    return Object.fromEntries(items.filter((it) => history[it.key]?.candles?.length).map((it) => [it.key, history[it.key].candles]));
  }

  // ---- intraday candles ------------------------------------------------------------
  // Coinbase serves 1m, 5m, 15m, 1h, 6h and 1d buckets (at most 300 a request, several requests side by side); 30m and 4h are built from
  // 15m and 1h. Binance serves every interval directly. Kept in memory for a few seconds only.
  const GRANULARITY = { 60: 60, 300: 300, 900: 900, 1800: 900, 3600: 3600, 14400: 3600 };
  const BINANCE_INTERVAL = { 60: '1m', 300: '5m', 900: '15m', 1800: '30m', 3600: '1h', 14400: '4h' };
  const BAR_TTL_MS = { 60: 15_000, 300: 30_000, 900: 60_000, 1800: 90_000, 3600: 120_000, 14400: 300_000 };
  const PAGES = { 60: 3, 300: 3, 900: 3, 1800: 4, 3600: 3, 14400: 6 };
  const PAGE = 290; // buckets a request: under Coinbase's 300, counting both ends of the window
  const bars = new Map(); // `${key}|${sec}` -> { at, source, bars }

  async function coinbaseBars(product, sec) {
    const g = GRANULARITY[sec];
    const end = Math.floor(nowMs() / 1000 / g) * g + g;
    const pages = await Promise.all(Array.from({ length: PAGES[sec] }, (_, i) => {
      const to = end - i * PAGE * g;
      const from = to - (PAGE - 1) * g;
      const qs = `granularity=${g}&start=${new Date(from * 1000).toISOString()}&end=${new Date(to * 1000).toISOString()}`;
      return getJSON(`${COINBASE}/products/${encodeURIComponent(product)}/candles?${qs}`).catch((e) => { if (i === 0) throw e; return []; });
    }));
    const byTime = new Map();
    for (const [t, low, high, open, close, volume] of pages.flat()) {
      if (num(close) != null) byTime.set(t, { t, open: num(open), high: num(high), low: num(low), close: num(close), volume: num(volume) });
    }
    const list = [...byTime.values()].sort((a, b) => a.t - b.t);
    return g === sec ? list : aggregateBars(list, sec);
  }

  async function binanceBars(pair, sec) {
    const j = await getJSON(`${BINANCE}/klines?symbol=${encodeURIComponent(pair)}&interval=${BINANCE_INTERVAL[sec]}&limit=1000`);
    if (!Array.isArray(j)) throw new Error('Binance candles: unexpected reply');
    return j.map(([t, open, high, low, close, volume]) => ({ t: Math.floor(t / 1000), open: num(open), high: num(high), low: num(low), close: num(close), volume: num(volume) }))
      .filter((b) => b.close != null);
  }

  /** Intraday candles: { source, bars: [{ t (unix s), open, high, low, close, volume }] } or null. sec: 60 … 14400. */
  async function intraday(item, sec) {
    if (!GRANULARITY[sec]) return null;
    const k = `${item.key}|${sec}`;
    const hit = bars.get(k);
    if (hit && nowMs() - hit.at < BAR_TTL_MS[sec]) return hit;
    let out = null;
    if (usable('coinbase', item.coinbase)) {
      try { out = { source: 'Coinbase', bars: await coinbaseBars(item.coinbase, sec) }; } catch (e) { failed('coinbase', item.coinbase, e); }
    }
    if (!out?.bars.length && usable('binance', item.binance)) {
      try { out = { source: 'Binance', bars: await binanceBars(item.binance, sec) }; } catch (e) { failed('binance', item.binance, e); }
    }
    if (!out?.bars.length) return hit || null; // the last ones we had, if any
    out.at = nowMs();
    bars.set(k, out);
    return out;
  }

  return { latest, candles, intraday, error: () => lastError };
}

/**
 * Bars of one size merged into bigger buckets aligned to UTC (e.g. 1h into 4h). A first bucket
 * that starts partway through (the data begins mid-bucket) is left out.
 */
export function aggregateBars(list, sec) {
  const out = [];
  const start = list.findIndex((b) => b.t % sec === 0);
  for (const b of start > 0 ? list.slice(start) : list) {
    const t = b.t - (b.t % sec);
    const last = out.at(-1);
    if (last?.t === t) {
      last.high = Math.max(last.high, b.high);
      last.low = Math.min(last.low, b.low);
      last.close = b.close;
      if (b.volume != null) last.volume = (last.volume || 0) + b.volume;
    } else {
      out.push({ ...b, t });
    }
  }
  return out;
}
