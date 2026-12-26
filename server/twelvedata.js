/**
 * Twelve Data (twelvedata.com): prices and candles for forex, metals, oil, some indices and US
 * stocks, with TWELVEDATA_API_KEY. Off when no key is set.
 *
 *   prices  : GET /quote?symbol=XAU/USD,EUR/USD            1 credit per symbol
 *             -> { close, previous_close, open, high, low, last_quote_at (unix s), is_market_open }
 *   candles : GET /time_series?symbol=XAU/USD&interval=1h   1 credit per symbol
 *             -> { values: [{ datetime, open, high, low, close, volume? }] }, newest first
 *             (also intraday charts, 1min to 4h, through series())
 *   usage   : GET /api_usage -> { current_usage, plan_limit (a minute), daily_usage?, plan_daily_limit? }
 *
 * Credits are the budget. The free plan has 8 a minute and 800 a day, so they are spread over the
 * day like EODHD's requests: the chart on screen first, then the most overdue prices, then candles.
 * Paid plans have no daily cap and refresh more often. Prices, usage and candles are saved in
 * market_cache, so serverless instances share one budget instead of each spending its own.
 *
 * Daily candles follow the market's sessions (src/lib/candles.js): forex, metals and energy are built
 * from hourly bars (17:00 to 17:00 New York), exchanges use daily bars in the exchange's time zone.
 * The API key never leaves the server.
 */
import { sessionCandles } from '../src/lib/candles.js';

const BASE = 'https://api.twelvedata.com';
const QUOTES_KEY = 'twelve:quotes';
const CANDLES_KEY = 'twelve:candles';
const SYNC_MS = 5_000; // how stale this instance's copy of the shared state may be before spending credits
const USAGE_SYNC_MS = 3 * 3600_000; // /api_usage is asked now and then; credits are counted here in between
const STALE_MS = 10 * 60_000;
const BAD_FOR_MS = 7 * 24 * 3600_000;
const KEEP_SESSIONS = 420;
const RECENT_HOURS = 240;
const TIMEOUT_MS = 6_000;
const MIN = 60_000;
const HOUR = 3600_000;

const num = (v) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const nowMs = () => Date.now();
const utcDay = () => new Date().toISOString().slice(0, 10);

export function createTwelveData({ apiKey, fetchImpl = fetch, store = null }) {
  let state = null; // { quotes: { [sym]: { at, q } }, bad: { [sym]: until }, usage, error }
  let syncedAt = 0;
  let candleState = null; // { [sym]: { at (last tried), changed (last fetched), by, candles } }
  let candlesReadAt = 0;
  let running = null;
  let pausedUntil = 0;

  // ---- shared state ---------------------------------------------------------------
  async function sync(force = false) {
    if (state && !force && nowMs() - syncedAt < SYNC_MS) return;
    const saved = await store?.load(QUOTES_KEY).catch(() => null);
    syncedAt = nowMs();
    const s = saved && typeof saved === 'object' ? saved : {};
    if (!state) { state = { quotes: {}, bad: {}, usage: null, error: null, ...s }; state.quotes ??= {}; state.bad ??= {}; return; }
    // Another instance may have spent credits or fetched prices since: keep the newer of each.
    for (const [k, v] of Object.entries(s.quotes || {})) if (!state.quotes[k] || v.at > state.quotes[k].at) state.quotes[k] = v;
    for (const [k, v] of Object.entries(s.bad || {})) if (!(state.bad[k] > v)) state.bad[k] = v;
    const a = state.usage;
    const b = s.usage;
    if (b && (!a || b.day > a.day || (b.day === a.day && b.used > a.used))) state.usage = { ...b, minute: Math.max(a?.minute || 0, b.minute || 0), minuteUsed: Math.max(a?.minute === b.minute ? a.minuteUsed : 0, b.minuteUsed || 0) };
  }
  const saveQuotes = () => store?.save(QUOTES_KEY, state).catch((e) => console.warn('[twelvedata] could not save:', e.message));

  /** The saved candles; read again every few minutes, as another instance may have fetched some. */
  async function loadCandles() {
    if (candleState && nowMs() - candlesReadAt < 2 * MIN) return candleState;
    candlesReadAt = nowMs();
    const saved = await store?.load(CANDLES_KEY).catch(() => null);
    const s = saved && typeof saved === 'object' ? saved : {};
    if (!candleState) candleState = s;
    else for (const [k, v] of Object.entries(s)) if (!candleState[k] || (v.changed || 0) > (candleState[k].changed || 0)) candleState[k] = v;
    return candleState;
  }

  async function get(path, params) {
    const qs = new URLSearchParams({ ...params, apikey: apiKey });
    const signal = typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(TIMEOUT_MS) : undefined;
    const res = await fetchImpl(`${BASE}/${path}?${qs}`, { headers: { Accept: 'application/json' }, signal });
    const j = await res.json().catch(() => null);
    const code = j?.status === 'error' ? Number(j.code) || res.status : res.ok ? 0 : res.status;
    if (code === 429) { pausedUntil = (Math.floor(nowMs() / MIN) + 1) * MIN; throw Object.assign(new Error('Twelve Data credit limit reached for this minute.'), { code }); }
    if (code === 401) { pausedUntil = nowMs() + 10 * MIN; throw Object.assign(new Error('Twelve Data rejected the API key. Check TWELVEDATA_API_KEY.'), { code }); }
    if (code) throw Object.assign(new Error(`Twelve Data: ${String(j?.message || res.status).slice(0, 140)}`), { code });
    return j;
  }

  // ---- budget -------------------------------------------------------------------------
  function usage() {
    const u = (state.usage ??= { day: utcDay(), used: 0, minute: 0, minuteUsed: 0, limitDay: 800, limitMin: 8, plan: null, at: 0 });
    if (u.day !== utcDay()) Object.assign(u, { day: utcDay(), used: 0 });
    const minute = Math.floor(nowMs() / MIN);
    if (u.minute !== minute) Object.assign(u, { minute, minuteUsed: 0 });
    return u;
  }

  /** Learns the plan's limits now and then. Returns true when it asked. */
  async function syncUsage() {
    const u = usage();
    if (nowMs() - (u.at || 0) < USAGE_SYNC_MS) return false;
    u.at = nowMs();
    try {
      const j = await get('api_usage', {});
      const perMin = num(j.plan_limit);
      const daily = num(j.plan_daily_limit);
      if (perMin) u.limitMin = perMin;
      u.plan = j.plan_category || null;
      // Paid plans have no daily cap (and say so by leaving it out); the free one has 800.
      u.limitDay = daily ?? (String(j.plan_category || '').toLowerCase() === 'basic' ? 800 : null);
      if (num(j.daily_usage) != null) u.used = Math.max(u.used, num(j.daily_usage));
      if (num(j.current_usage) != null) u.minuteUsed = Math.max(u.minuteUsed, num(j.current_usage));
    } catch (e) {
      if (e.code === 401) throw e;
    }
    return true;
  }

  /** Credits that may be spent now: this minute's, and the day's spread evenly over the (UTC) day. */
  function spendable() {
    const u = usage();
    if (nowMs() < pausedUntil) return 0;
    const minuteLeft = Math.max(0, (u.limitMin || 8) - u.minuteUsed);
    if (!u.limitDay) return minuteLeft;
    const usable = Math.max(0, u.limitDay - Math.max(5, Math.round(u.limitDay * 0.02)));
    const d = new Date();
    const mins = d.getUTCHours() * 60 + d.getUTCMinutes();
    const byNow = Math.floor(usable * Math.min(1, (mins + 60) / 1440));
    return Math.max(0, Math.min(minuteLeft, Math.min(byNow, usable) - u.used));
  }
  const paid = () => !state?.usage?.limitDay || state.usage.limitDay > 5000;
  const spend = (n) => { const u = usage(); u.used += n; u.minuteUsed += n; };

  // ---- planning -----------------------------------------------------------------------
  /** How often a price should be refreshed, by what is known of its market right now. */
  function quoteEvery(item, focused) {
    const p = paid();
    const q = state.quotes[item.key]?.q;
    if (item.open === false) return 6 * HOUR; // forex weekend break
    if (q?.marketOpen === false) return p ? 10 * MIN : HOUR; // the exchange said it is closed
    if (focused) return p ? 10_000 : MIN;
    return p ? MIN : 15 * MIN;
  }
  function candlesEvery(item) {
    if (item.open === false) return 24 * HOUR;
    if (item.session?.kind === 'fx') return paid() ? 30 * MIN : 3 * HOUR;
    return paid() ? HOUR : 6 * HOUR;
  }

  function plan({ quotes = [], candles = [], focus = [] }, budget) {
    const t = nowMs();
    const tasks = [];
    const focusSet = new Set(focus);
    // Scores: the chart on screen first (its price, then its candles), then prices by how overdue
    // they are, then missing candles, then overdue candles. Higher-priority instruments go first.
    for (const it of quotes) {
      if (state.bad[it.key] > t) continue;
      const focused = focusSet.has(it.key);
      const ratio = (t - (state.quotes[it.key]?.at || 0)) / quoteEvery(it, focused);
      if (ratio >= 1) tasks.push({ kind: 'quote', it, score: Math.min(ratio, 50) * (focused ? 20 : it.priority === 1 ? 3 : 2) });
    }
    for (const it of candles) {
      if (state.bad[it.key] > t) continue;
      const focused = focusSet.has(it.key);
      const have = candleState[it.key];
      if (!have?.candles?.length) {
        if (!(have?.at > t - 15 * MIN)) tasks.push({ kind: 'candles', it, score: (focused ? 500 : 60) + (it.priority === 1 ? 1 : 0) });
        continue;
      }
      const ratio = (t - have.at) / candlesEvery(it);
      if (ratio >= 1) tasks.push({ kind: 'candles', it, score: Math.min(ratio, 40) * (focused ? 10 : 1.5) });
    }
    return tasks.sort((a, b) => b.score - a.score).slice(0, budget);
  }

  // ---- fetching -----------------------------------------------------------------------
  function parseQuote(r) {
    const price = num(r?.close);
    const at = num(r?.last_quote_at) ?? num(r?.timestamp);
    if (price == null || price <= 0 || !at) return null;
    return {
      price, prevClose: num(r.previous_close), open: num(r.open), high: num(r.high), low: num(r.low),
      asOf: new Date(Math.min(at * 1000, nowMs())).toISOString(),
      marketOpen: typeof r.is_market_open === 'boolean' ? r.is_market_open : null,
    };
  }

  async function runQuotes(items) {
    const keys = items.map((it) => it.key);
    spend(keys.length);
    const j = await get('quote', { symbol: keys.join(',') });
    const rows = keys.length === 1 ? { [keys[0]]: j } : j || {};
    const t = nowMs();
    for (const k of keys) {
      const r = rows[k];
      const q = r?.status === 'error' ? null : parseQuote(r);
      if (q) state.quotes[k] = { at: t, q };
      else if (r?.status === 'error' && [400, 403, 404].includes(Number(r.code))) state.bad[k] = t + BAD_FOR_MS; // unknown symbol, or not on this plan
      else if (state.quotes[k]) state.quotes[k].at = t; // nothing new: do not ask again at once
      else state.quotes[k] = { at: t, q: null };
    }
  }

  async function runCandles(it) {
    spend(1);
    const saved = candleState[it.key];
    const fx = it.session?.kind === 'fx';
    const by = fx ? 'session' : 'day';
    const since = new Date(nowMs() - 7 * 864e5).toISOString().slice(0, 10);
    const recent = saved?.by === by && saved.candles?.length > 20 && saved.candles.at(-1).date >= since;
    let j;
    try {
      j = await get('time_series', fx
        ? { symbol: it.key, interval: '1h', outputsize: String(recent ? RECENT_HOURS : 5000), timezone: 'UTC', order: 'asc' }
        : { symbol: it.key, interval: '1day', outputsize: String(recent ? 10 : KEEP_SESSIONS), order: 'asc' });
    } catch (e) {
      if ([400, 403, 404].includes(e.code)) state.bad[it.key] = nowMs() + BAD_FOR_MS;
      candleState[it.key] = { ...(saved || { by, candles: [] }), at: nowMs() - candlesEvery(it) + 15 * MIN };
      if (e.code === 429 || e.code === 401) throw e;
      return;
    }
    const values = (Array.isArray(j?.values) ? j.values : []).slice().sort((a, b) => String(a.datetime).localeCompare(String(b.datetime)));
    let fresh;
    if (fx) {
      const bars = values.map((v) => ({ t: Date.parse(`${String(v.datetime).replace(' ', 'T')}Z`), open: num(v.open), high: num(v.high), low: num(v.low), close: num(v.close), volume: null }));
      fresh = sessionCandles(bars, it.session).slice(1); // the window starts mid-session: drop that partial one
    } else {
      fresh = values.map((v) => ({ date: String(v.datetime).slice(0, 10), open: num(v.open), high: num(v.high), low: num(v.low), close: num(v.close), volume: num(v.volume) })).filter((c) => c.close != null);
    }
    const keep = recent && fresh.length ? saved.candles.filter((c) => c.date < fresh[0].date) : recent ? saved.candles : [];
    const list = [...keep, ...fresh].slice(-KEEP_SESSIONS);
    candleState[it.key] = list.length ? { at: nowMs(), changed: nowMs(), by, candles: list } : { ...(saved || { by, candles: [] }), at: nowMs() };
  }

  /**
   * Spends what the budget allows on these instruments. Never throws.
   *   quotes / candles : [{ key (Twelve Data symbol), session, open (false in a weekend break), priority }]
   *   focus            : keys of charts on screen (refreshed first and more often)
   */
  async function refresh(want) {
    if (running) return running;
    running = (async () => {
      let candlesChanged = false;
      let dirty = false;
      try {
        await sync();
        await loadCandles();
        dirty = await syncUsage();
        let tasks = plan(want, spendable());
        if (!tasks.length) return;
        await sync(true); // the freshest shared state right before spending
        tasks = plan(want, spendable());
        if (!tasks.length) return;
        dirty = true;
        const quoteTasks = tasks.filter((x) => x.kind === 'quote').map((x) => x.it);
        const candleTasks = tasks.filter((x) => x.kind === 'candles').map((x) => x.it);
        if (quoteTasks.length) await runQuotes(quoteTasks);
        for (let i = 0; i < candleTasks.length; i += 4) {
          await Promise.all(candleTasks.slice(i, i + 4).map(runCandles));
          candlesChanged = true;
        }
        state.error = null;
      } catch (e) {
        if (state) { state.error = e.message; dirty = true; }
        console.warn('[twelvedata]', e.message);
      } finally {
        if (state && dirty) await saveQuotes();
        if (candlesChanged) await store?.save(CANDLES_KEY, candleState).catch(() => {});
      }
    })().finally(() => { running = null; });
    return running;
  }

  // ---- intraday candles ----------------------------------------------------------------
  // One credit a request, whatever the size, so each request asks for 1000 bars and the result is
  // saved for every instance to share. When the budget is spent the saved bars are served as they are.
  const INTERVAL = { 60: '1min', 300: '5min', 900: '15min', 1800: '30min', 3600: '1h', 14400: '4h' };
  const SERIES_TTL = { // ms; paid plans, free plan
    60: [30_000, 2 * MIN], 300: [MIN, 5 * MIN], 900: [2 * MIN, 10 * MIN],
    1800: [3 * MIN, 15 * MIN], 3600: [5 * MIN, 30 * MIN], 14400: [10 * MIN, HOUR],
  };
  const seriesMem = new Map(); // `${key}|${sec}` -> { at, bars }
  const seriesInflight = new Map();

  /**
   * Intraday bars for a Twelve Data symbol: { bars: [{ t (unix s), open, high, low, close, volume }], at, reason }.
   * reason: 'budget' when no credits were left and nothing was saved yet, 'error' when the request failed.
   */
  async function series(key, sec) {
    if (!INTERVAL[sec]) return { bars: [], reason: 'error' };
    const id = `${key}|${sec}`;
    if (seriesInflight.has(id)) return seriesInflight.get(id);
    const job = (async () => {
      await sync();
      const ttl = SERIES_TTL[sec][paid() ? 0 : 1];
      let hit = seriesMem.get(id);
      if (!hit || nowMs() - hit.at >= ttl) {
        const saved = await store?.load(`twelve:bars:${key}:${sec}`).catch(() => null);
        if (saved?.bars && (!hit || saved.at > hit.at)) { hit = saved; seriesMem.set(id, saved); }
      }
      if (hit && nowMs() - hit.at < ttl) return { bars: hit.bars, at: hit.at };
      if (state.bad[key] > nowMs()) return { bars: hit?.bars || [], at: hit?.at || null, reason: hit ? undefined : 'error' };
      await sync(true);
      if (spendable() < 1) return { bars: hit?.bars || [], at: hit?.at || null, reason: hit ? undefined : 'budget' };
      spend(1);
      try {
        const j = await get('time_series', { symbol: key, interval: INTERVAL[sec], outputsize: '1000', timezone: 'UTC', order: 'asc' });
        const list = (Array.isArray(j?.values) ? j.values : [])
          .map((v) => ({ t: Math.floor(Date.parse(`${String(v.datetime).replace(' ', 'T')}${String(v.datetime).length <= 10 ? 'T00:00:00' : ''}Z`) / 1000), open: num(v.open), high: num(v.high), low: num(v.low), close: num(v.close), volume: num(v.volume) }))
          .filter((b) => Number.isFinite(b.t) && b.close != null)
          .sort((a, b) => a.t - b.t);
        const out = { at: nowMs(), bars: list };
        seriesMem.set(id, out);
        if (list.length) store?.save(`twelve:bars:${key}:${sec}`, out).catch(() => {});
        state.error = null;
        return { bars: list, at: out.at };
      } catch (e) {
        if ([400, 403, 404].includes(e.code)) state.bad[key] = nowMs() + BAD_FOR_MS;
        state.error = e.message;
        return { bars: hit?.bars || [], at: hit?.at || null, reason: hit ? undefined : 'error' };
      } finally {
        await saveQuotes();
      }
    })().finally(() => seriesInflight.delete(id));
    seriesInflight.set(id, job);
    return job;
  }

  /** The saved price for a symbol, with `fresh` worked out now: { price, prevClose, open, high, low, asOf, marketOpen, fresh } or null. */
  function quote(key) {
    const q = state?.quotes[key]?.q;
    if (!q) return null;
    return { ...q, fresh: nowMs() - Date.parse(q.asOf) <= STALE_MS, source: 'Twelve Data' };
  }
  const candles = (key) => candleState?.[key]?.candles || [];
  /** When this symbol's candles last changed (ms), so a chart on screen knows to load them. */
  const candlesChangedAt = (key) => candleState?.[key]?.changed || 0;
  /** How often a chart on screen may ask for a new price without wasting credits. */
  const tickMs = () => (paid() ? 10_000 : MIN);

  return { refresh, series, quote, candles, candlesChangedAt, tickMs, usage: () => state?.usage || null, error: () => state?.error || null };
}
