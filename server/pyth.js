/**
 * Pyth Pro (pyth.network): real-time prices and daily history for every feed the API key is
 * entitled to. Which feeds those are is found out per feed (one small request each) and saved,
 * so upgrading the Pyth plan lights up more instruments without code changes.
 *
 *   latest prices : POST https://pyth-lazer.dourolabs.app/v1/latest_price (Bearer key)
 *   daily candles : GET  https://pyth.dourolabs.app/v1/fixed_rate@200ms/history (Bearer key, TradingView format)
 *   symbol list   : GET  https://pyth.dourolabs.app/v1/symbols (public), used to find feed IDs and for search
 *
 * The API key (PYTH_API_KEY) never leaves the server. `store` ({ load(key), save(key, data) })
 * keeps the symbol list, entitlements and candles in the database between restarts.
 */

const LATEST_URL = 'https://pyth-lazer.dourolabs.app/v1/latest_price';
const SYMBOLS_URL = 'https://pyth.dourolabs.app/v1/symbols';
const HISTORY_URL = 'https://pyth.dourolabs.app/v1/fixed_rate@200ms/history';
const CHANNEL = 'fixed_rate@1000ms'; // offered by every feed; a snapshot at most 1 s old is plenty here

const PRICE_TTL_MS = 5_000; // many open pages share one Pyth request
const STALE_MS = 10 * 60_000; // older than this: market closed or feed paused (shown as delayed)
const CATALOG_TTL_MS = 24 * 3600_000;
const REFUSED_RECHECK_MS = 24 * 3600_000; // a plan upgrade is noticed within a day
const GRANTED_RECHECK_MS = 7 * 24 * 3600_000;
const HISTORY_TTL_MS = 3 * 3600_000;
const HISTORY_DAYS = 400;
const PROBE_BATCH = 25;

// Feed IDs of the built-in instruments (from the symbol list, 2026-12-16), so prices work even
// before the symbol list has been downloaded once.
const KNOWN = {
  'Crypto.BTC/USD': [1, -8], 'Crypto.ETH/USD': [2, -8], 'Crypto.SOL/USD': [6, -8], 'Crypto.XRP/USD': [14, -8],
  'FX.EUR/USD': [327, -5], 'FX.GBP/USD': [333, -5], 'FX.USD/JPY': [340, -3], 'FX.AUD/USD': [315, -5],
  'FX.USD/CAD': [338, -5], 'FX.USD/CHF': [339, -5], 'Metal.XAU/USD': [346, -3], 'Metal.XAG/USD': [345, -5],
  'Equity.Index.US500/USD': [3290, -5], 'Equity.Index.US100/USD': [3291, -5], 'Equity.Index.US30/USD': [3292, -5],
  'Equity.Index.JP225/JPY': [3449, -4], 'Commodities.Index.BRENT/USD': [3446, -5], 'Commodities.Index.WTI1M/USD': [3707, -5],
  'Commodities.Index.NATGAS/USD': [3265, -5], 'Equity.US.AAPL/USD': [922, -5], 'Equity.US.TSLA/USD': [1435, -5],
  'Equity.US.NVDA/USD': [1314, -5], 'Equity.US.MSFT/USD': [1292, -5], 'Equity.US.AMZN/USD': [954, -5],
  'Equity.US.META/USD': [1272, -5], 'Equity.US.GOOGL/USD': [1163, -5],
};
// Asset types worth offering in search (others are funding rates, NAVs, redemption rates...).
const SEARCHABLE = new Set(['crypto', 'fx', 'metal', 'equity', 'commodity']);

const nowMs = () => Date.now();

export function createPyth({ apiKey, fetchImpl = fetch, store = null }) {
  let catalog = null; // { at, bySymbol: Map(symbol -> { id, exp, desc, type }) }
  let catalogLoading = null;
  let access = null; // { [id]: { ok, at } }
  let accessLoading = null;
  let history = null; // { [symbol]: { at, candles } }
  let historyLoading = null;
  const prices = new Map(); // id -> { at, quote }
  let lastError = null;

  const auth = { Authorization: `Bearer ${apiKey}` };
  const persist = (key, data) => store?.save(key, data).catch(() => {});

  // ---- symbol list ---------------------------------------------------------
  async function loadCatalog() {
    if (catalog && nowMs() - catalog.at < CATALOG_TTL_MS) return catalog;
    catalogLoading ??= (async () => {
      const fromKnown = () => new Map(Object.entries(KNOWN).map(([s, [id, exp]]) => [s, { id, exp, desc: s, type: null }]));
      if (!catalog) {
        const saved = await store?.load('pyth:catalog').catch(() => null);
        if (saved?.list) catalog = { at: saved.at, bySymbol: new Map(saved.list.map(([s, id, exp, desc, type]) => [s, { id, exp, desc, type }])) };
      }
      if (catalog && nowMs() - catalog.at < CATALOG_TTL_MS) return catalog;
      try {
        const res = await fetchImpl(SYMBOLS_URL, { headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(`symbol list returned ${res.status}`);
        const rows = await res.json();
        const list = rows
          .filter((r) => r.state === 'stable' && r.symbol && Number.isFinite(Number(r.pyth_lazer_id)))
          .map((r) => [r.symbol, Number(r.pyth_lazer_id), Number(r.exponent ?? 0), String(r.description || r.name || r.symbol).slice(0, 80), r.asset_type || null]);
        if (list.length) {
          catalog = { at: nowMs(), bySymbol: new Map(list.map(([s, id, exp, desc, type]) => [s, { id, exp, desc, type }])) };
          persist('pyth:catalog', { at: catalog.at, list });
        }
      } catch (e) {
        console.warn('[pyth] symbol list unavailable:', e.message);
        // Try again in an hour; meanwhile use what we have.
        catalog = catalog ? { ...catalog, at: nowMs() - CATALOG_TTL_MS + 3600_000 } : { at: nowMs() - CATALOG_TTL_MS + 3600_000, bySymbol: fromKnown() };
      }
      return catalog;
    })().finally(() => { catalogLoading = null; });
    return catalogLoading;
  }

  const feed = (cat, symbol) => cat.bySymbol.get(symbol) || (KNOWN[symbol] ? { id: KNOWN[symbol][0], exp: KNOWN[symbol][1], desc: symbol, type: null } : null);

  // ---- entitlements ------------------------------------------------------------
  async function post(ids) {
    const res = await fetchImpl(LATEST_URL, {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        priceFeedIds: ids, channel: CHANNEL, formats: [], jsonBinaryEncoding: 'hex', parsed: true,
        properties: ['price', 'bestBidPrice', 'bestAskPrice', 'exponent', 'publisherCount', 'feedUpdateTimestamp'],
      }),
    });
    const text = await res.text();
    if (res.ok) return { data: JSON.parse(text) };
    if (res.status === 401) throw new Error('Pyth rejected the API key. Check PYTH_API_KEY.');
    const refused = text.match(/Not entitled: feed (\d+)/);
    if (res.status === 403 && refused) return { refused: Number(refused[1]) };
    if (res.status >= 400 && res.status < 500 && ids.length === 1) return { refused: ids[0] }; // feed not servable on this channel
    throw new Error(`Pyth returned ${res.status}: ${text.slice(0, 120)}`);
  }

  async function loadAccess() {
    if (access) return access;
    accessLoading ??= (async () => {
      const saved = await store?.load('pyth:access').catch(() => null);
      access = saved && typeof saved === 'object' ? saved : {};
      return access;
    })().finally(() => { accessLoading = null; });
    return accessLoading;
  }

  const due = (a) => !a || nowMs() - a.at > (a.ok ? GRANTED_RECHECK_MS : REFUSED_RECHECK_MS);

  /** Finds out, one feed per request, which of these feeds the key may read. */
  async function checkAccess(ids) {
    await loadAccess();
    const unknown = [...new Set(ids)].filter((id) => due(access[id]));
    if (!unknown.length) return;
    for (let i = 0; i < unknown.length; i += PROBE_BATCH) {
      await Promise.all(unknown.slice(i, i + PROBE_BATCH).map(async (id) => {
        try {
          const r = await post([id]);
          access[id] = { ok: !r.refused, at: nowMs() };
          if (r.data) remember(r.data);
        } catch (e) {
          lastError = e.message; // network trouble: ask again next time
        }
      }));
    }
    persist('pyth:access', access);
  }

  // ---- prices ------------------------------------------------------------------
  function remember(data) {
    const serverTime = Number(data.parsed?.timestampUs) / 1000 || nowMs();
    for (const f of data.parsed?.priceFeeds || []) {
      const exp = Number(f.exponent ?? 0);
      const scaled = (v) => (v == null ? null : Number((Number(v) * 10 ** exp).toFixed(Math.max(0, -exp))));
      const price = scaled(f.price);
      if (!Number.isFinite(price) || price <= 0) continue;
      const updated = Number(f.feedUpdateTimestamp) / 1000 || serverTime;
      prices.set(Number(f.priceFeedId), {
        at: nowMs(),
        quote: {
          price, bid: scaled(f.bestBidPrice), ask: scaled(f.bestAskPrice), publishers: f.publisherCount ?? null,
          asOf: new Date(updated).toISOString(), fresh: serverTime - updated <= STALE_MS,
        },
      });
    }
  }

  /**
   * Latest prices for these Pyth symbols: { [symbol]: { price, bid, ask, asOf, fresh } }.
   * Symbols the key cannot read are left out. Never throws.
   */
  async function latest(symbols) {
    try {
      const cat = await loadCatalog();
      const ids = new Map();
      for (const s of symbols) { const f = feed(cat, s); if (f) ids.set(s, f.id); }
      await checkAccess([...ids.values()]);
      let want = [...new Set(ids.values())].filter((id) => access[id]?.ok && !(nowMs() - (prices.get(id)?.at || 0) < PRICE_TTL_MS));
      for (let attempt = 0; want.length && attempt < 3; attempt++) {
        const r = await post(want);
        if (r.refused) { access[r.refused] = { ok: false, at: nowMs() }; persist('pyth:access', access); want = want.filter((id) => id !== r.refused); continue; }
        remember(r.data);
        break;
      }
      lastError = null;
      const out = {};
      for (const [s, id] of ids) { const p = prices.get(id); if (p && access[id]?.ok) out[s] = p.quote; }
      return out;
    } catch (e) {
      lastError = e.message;
      console.warn('[pyth]', e.message);
      const out = {}; // last known prices, marked as not fresh
      const cat = catalog;
      for (const s of symbols) {
        const id = cat && feed(cat, s)?.id;
        const p = id && prices.get(id);
        if (p) out[s] = { ...p.quote, fresh: false };
      }
      return out;
    }
  }

  // ---- daily candles -----------------------------------------------------------
  async function loadHistoryCache() {
    if (history) return history;
    historyLoading ??= (async () => {
      const saved = await store?.load('pyth:history').catch(() => null);
      history = saved && typeof saved === 'object' ? saved : {};
      return history;
    })().finally(() => { historyLoading = null; });
    return historyLoading;
  }

  async function fetchCandles(symbol) {
    const to = Math.floor(nowMs() / 1000);
    const qs = new URLSearchParams({ symbol, resolution: 'D', from: String(to - HISTORY_DAYS * 86400), to: String(to) });
    const res = await fetchImpl(`${HISTORY_URL}?${qs}`, { headers: { ...auth, Accept: 'application/json' } });
    if (!res.ok) throw new Error(`history ${res.status}`);
    const j = await res.json();
    if (j.s !== 'ok' || !Array.isArray(j.t)) return [];
    return j.t.map((t, i) => ({
      date: new Date(t * 1000).toISOString().slice(0, 10),
      open: j.o?.[i] ?? null, high: j.h?.[i] ?? null, low: j.l?.[i] ?? null, close: j.c?.[i] ?? null, volume: null,
    })).filter((c) => Number.isFinite(c.close));
  }

  /**
   * Daily candles for these Pyth symbols (only feeds the key may read): { [symbol]: candles }.
   * Refreshed every few hours; the saved copy is used meanwhile and if Pyth is unreachable.
   */
  async function candles(symbols) {
    await loadHistoryCache();
    const cat = await loadCatalog();
    await loadAccess();
    const readable = symbols.filter((s) => { const f = feed(cat, s); return f && access[f.id]?.ok; });
    const stale = readable.filter((s) => !history[s] || nowMs() - history[s].at > HISTORY_TTL_MS);
    if (stale.length) {
      let changed = false;
      await Promise.all(stale.map(async (s) => {
        try {
          const c = await fetchCandles(s);
          history[s] = { at: nowMs(), candles: c.length ? c : history[s]?.candles || [] };
          changed = true;
        } catch (e) {
          if (history[s]) history[s].at = nowMs() - HISTORY_TTL_MS + 15 * 60_000; // retry in 15 min
        }
      }));
      if (changed) persist('pyth:history', history);
    }
    return Object.fromEntries(readable.filter((s) => history[s]?.candles?.length).map((s) => [s, history[s].candles]));
  }

  // ---- lookups -----------------------------------------------------------------
  /** true / false once known, null while unknown (or not a Pyth symbol). */
  function readable(symbol) {
    const f = catalog && feed(catalog, symbol);
    const a = f && access?.[f.id];
    return a ? a.ok : null;
  }

  /** Symbol-list search: [{ symbol, desc, type, available }]. */
  async function search(q, limit = 20) {
    const cat = await loadCatalog();
    await loadAccess();
    const needle = q.trim().toUpperCase();
    if (!needle) return [];
    const hits = [];
    for (const [symbol, f] of cat.bySymbol) {
      if (f.type && !SEARCHABLE.has(f.type)) continue;
      const tail = symbol.split('.').slice(-1)[0].toUpperCase();
      const base = tail.split('/')[0];
      const desc = f.desc.toUpperCase();
      let score = 0;
      if (base === needle || tail === needle || tail.replace('/', '') === needle) score = 100;
      else if (base.startsWith(needle)) score = 60;
      else if (desc.includes(needle)) score = 30;
      else if (symbol.toUpperCase().includes(needle)) score = 20;
      if (!score) continue;
      if (access[f.id]?.ok) score += 5;
      hits.push({ score, symbol, desc: f.desc, type: f.type, available: access[f.id] ? access[f.id].ok : null });
    }
    return hits.sort((a, b) => b.score - a.score || a.symbol.length - b.symbol.length).slice(0, limit);
  }

  return { latest, candles, readable, search, catalog: loadCatalog, error: () => lastError };
}
