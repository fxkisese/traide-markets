/**
 * Real-time prices from Pyth (Pyth Pro), used for the symbols it covers. EODHD stays the source
 * for Nairobi stocks, USD/KES and VIX (not in Pyth) and for the daily candles behind every chart.
 *
 * The API key (PYTH_API_KEY) never leaves the server. Prices are cached for a few seconds, so many
 * open pages share one Pyth request. Feeds the key is not entitled to are dropped after the first
 * refusal, and EODHD keeps serving those symbols.
 *
 * Feed IDs come from Pyth's symbol list (GET https://pyth.dourolabs.app/v1/symbols, checked 2026-12-15).
 */

// App ticker -> Pyth Pro feed ID.
export const PYTH_FEEDS = {
  BTCUSD: 1, // Crypto.BTC/USD
  ETHUSD: 2, // Crypto.ETH/USD
  EURUSD: 327, // FX.EUR/USD
  GBPUSD: 333, // FX.GBP/USD
  USDJPY: 340, // FX.USD/JPY
  XAUUSD: 346, // Metal.XAU/USD
  BRENT: 3446, // Commodities.Index.BRENT/USD (24/7, "pyth-indices" group)
  US500: 3290, // Equity.Index.US500/USD (24/7, "pyth-indices" group)
  NAS100: 3291, // Equity.Index.US100/USD (24/7, "pyth-indices" group)
  // USDKES: 2617 (FX.USD/KES) is listed as "coming soon". Add it once Pyth marks it stable.
};

const URL = 'https://pyth-lazer.dourolabs.app/v1/latest_price';
const CHANNEL = 'fixed_rate@200ms'; // supported by every feed above (gold does not offer real_time)
const TTL_MS = 5_000;
const MAX_AGE_MS = 10 * 60_000; // older than this (market closed, feed halted): leave it to EODHD

// remember: optional { load(): Promise<number[]>, save(ids) } so the refused list survives restarts
// (serverless cold starts would otherwise re-learn it with one request per refused feed).
export function createPyth({ apiKey, fetchImpl = fetch, remember }) {
  const refused = new Set(); // feed IDs this key is not entitled to
  let remembered = remember ? null : Promise.resolve();
  let cache = { at: 0, prices: {} };
  let inflight = null;
  let lastError = null;

  async function request(ids) {
    const res = await fetchImpl(URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        priceFeedIds: ids, channel: CHANNEL, formats: [], jsonBinaryEncoding: 'hex', parsed: true,
        properties: ['price', 'bestBidPrice', 'bestAskPrice', 'exponent', 'publisherCount', 'feedUpdateTimestamp'],
      }),
    });
    const text = await res.text();
    if (res.ok) return JSON.parse(text);
    const notEntitled = text.match(/Not entitled: feed (\d+)/);
    if (res.status === 403 && notEntitled) return { refusedFeed: Number(notEntitled[1]) };
    if (res.status === 401) throw new Error('Pyth rejected the API key. Check PYTH_API_KEY.');
    throw new Error(`Pyth returned ${res.status}: ${text.slice(0, 120)}`);
  }

  async function load() {
    remembered ??= remember.load().then((ids) => ids?.forEach((id) => refused.add(Number(id)))).catch(() => {});
    await remembered;
    const before = refused.size;
    // One request for every feed. Pyth names the first feed it refuses; drop it and ask again.
    for (let attempt = 0; attempt <= Object.keys(PYTH_FEEDS).length; attempt++) {
      const ids = Object.values(PYTH_FEEDS).filter((id) => !refused.has(id));
      if (!ids.length) return {};
      const data = await request(ids);
      if (data.refusedFeed) { refused.add(data.refusedFeed); continue; }
      if (refused.size > before) remember?.save([...refused]).catch(() => {});
      const byId = Object.fromEntries(Object.entries(PYTH_FEEDS).map(([t, id]) => [id, t]));
      const serverTime = Number(data.parsed?.timestampUs) / 1000 || Date.now();
      const out = {};
      for (const f of data.parsed?.priceFeeds || []) {
        const ticker = byId[f.priceFeedId];
        const exp = Number(f.exponent ?? 0);
        const scaled = (v) => (v == null ? null : Number((Number(v) * 10 ** exp).toFixed(Math.max(0, -exp))));
        const price = scaled(f.price);
        const updated = Number(f.feedUpdateTimestamp) / 1000 || serverTime;
        if (!ticker || !Number.isFinite(price) || price <= 0) continue;
        if (serverTime - updated > MAX_AGE_MS) continue; // stale: market closed or feed paused
        out[ticker] = {
          price,
          bid: scaled(f.bestBidPrice),
          ask: scaled(f.bestAskPrice),
          publishers: f.publisherCount ?? null,
          asOf: new Date(updated).toISOString(),
        };
      }
      return out;
    }
    return {};
  }

  /** Latest prices by app ticker. Never throws: on failure returns the last good prices (if recent). */
  async function latest() {
    if (Date.now() - cache.at < TTL_MS) return cache.prices;
    inflight ??= load()
      .then((prices) => { cache = { at: Date.now(), prices }; lastError = null; })
      .catch((e) => {
        lastError = e.message;
        console.warn('[pyth]', e.message);
        if (Date.now() - cache.at > MAX_AGE_MS) cache = { at: 0, prices: {} };
      })
      .finally(() => { inflight = null; });
    await inflight;
    return cache.prices;
  }

  /** Tickers Pyth is serving right now (entitled and not stale). */
  const covers = async () => new Set(Object.keys(await latest()));

  return { latest, covers, error: () => lastError };
}
