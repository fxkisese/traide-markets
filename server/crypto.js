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

  return { latest, candles, error: () => lastError };
}
