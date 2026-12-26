/**
 * Finnhub (finnhub.io) real-time quotes for US stocks, with the key the news service already uses
 * (FINNHUB_API_KEY). The free plan allows 60 requests a minute for everything together, so prices
 * take at most QUOTE_PER_MIN of them and news and the calendar keep the rest.
 *
 *   GET https://finnhub.io/api/v1/quote?symbol=AAPL&token=KEY
 *     -> { c: price, d: change, dp: change %, h, l, o: today's high, low, open, pc: previous close, t: unix seconds }
 *
 * Finnhub's free plan has no forex, index or candle data, so that comes from the other providers.
 * The key never leaves the server.
 */

const BASE = 'https://finnhub.io/api/v1';
const PRICE_TTL_MS = 30_000; // the overview; a chart on screen asks for fresher ones
const STALE_MS = 10 * 60_000;
const QUOTE_PER_MIN = 35;
const PAUSE_MS = 60_000;
const BAD_FOR_MS = 7 * 24 * 3600_000;
const TIMEOUT_MS = 4_000;

const num = (v) => (v == null || !Number.isFinite(Number(v)) ? null : Number(v));
const nowMs = () => Date.now();

export function createFinnhubQuotes({ apiKey, fetchImpl = fetch }) {
  const prices = new Map(); // symbol -> { at, quote }
  const inflight = new Map();
  const bad = new Map(); // symbol -> until
  let sent = []; // request times in the last minute
  let pausedUntil = 0;
  let lastError = null;

  const allowance = () => {
    sent = sent.filter((t) => nowMs() - t < 60_000);
    return nowMs() < pausedUntil ? 0 : QUOTE_PER_MIN - sent.length;
  };

  async function fetchOne(symbol) {
    sent.push(nowMs());
    const signal = typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(TIMEOUT_MS) : undefined;
    const res = await fetchImpl(`${BASE}/quote?symbol=${encodeURIComponent(symbol)}&token=${encodeURIComponent(apiKey)}`, { headers: { Accept: 'application/json' }, signal });
    if (res.status === 429) { pausedUntil = nowMs() + PAUSE_MS; throw new Error('Finnhub rate limit reached; showing the last prices.'); }
    if (res.status === 401) throw new Error('Finnhub rejected the API key. Check FINNHUB_API_KEY.');
    if (res.status === 403) { bad.set(symbol, nowMs() + BAD_FOR_MS); throw new Error(`Finnhub plan does not include ${symbol}`); }
    if (!res.ok) throw new Error(`Finnhub returned ${res.status}`);
    const j = await res.json();
    const price = num(j?.c);
    const t = num(j?.t);
    if (!price || !t) { bad.set(symbol, nowMs() + BAD_FOR_MS); return null; } // unknown symbol: zeros
    return {
      price, prevClose: num(j.pc), open: num(j.o) || null, high: num(j.h) || null, low: num(j.l) || null,
      asOf: new Date(t * 1000).toISOString(), fresh: nowMs() - t * 1000 <= STALE_MS, source: 'Finnhub',
    };
  }

  /**
   * Latest prices for these US stock symbols: { [symbol]: { price, prevClose, open, high, low, asOf, fresh, source } }.
   * Within the request allowance; the rest keep their saved price. Never throws.
   */
  async function latest(symbols, { maxAgeMs = PRICE_TTL_MS } = {}) {
    const due = [...new Set(symbols)]
      .filter((s) => !(bad.get(s) > nowMs()) && !(nowMs() - (prices.get(s)?.at || 0) < maxAgeMs))
      .sort((a, b) => (prices.get(a)?.at || 0) - (prices.get(b)?.at || 0)); // the oldest first
    const take = due.slice(0, Math.max(0, allowance()));
    await Promise.all(take.map(async (s) => {
      if (!inflight.has(s)) {
        inflight.set(s, fetchOne(s)
          .then((q) => { if (q) prices.set(s, { at: nowMs(), quote: q }); lastError = null; })
          .catch((e) => { lastError = e.message; })
          .finally(() => inflight.delete(s)));
      }
      await inflight.get(s);
    }));
    const out = {};
    for (const s of symbols) {
      const p = prices.get(s);
      if (p) out[s] = nowMs() - p.at > 5 * 60_000 ? { ...p.quote, fresh: false } : p.quote;
    }
    return out;
  }

  return { latest, error: () => lastError };
}
