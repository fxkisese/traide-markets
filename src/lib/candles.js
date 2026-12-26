/**
 * Daily candles the way trading platforms draw them. Shared by the API server and the browser.
 *
 * A daily candle is one trading session, not one UTC calendar day:
 *   fx       : forex, metals and energy trade from Sunday evening to Friday 17:00 New York, and every
 *              session ends at 17:00 New York (the convention of brokers and TradingView). Sunday
 *              evening is the start of Monday's candle, and there is never a Saturday or Sunday candle.
 *   crypto   : trades every day; one candle per UTC day, weekends included.
 *   exchange : stocks and indices; one candle per trading day, dated in the exchange's time zone.
 *
 * Providers that cut days at UTC midnight (EODHD, Pyth's daily bars) leave a small stub candle on
 * Sunday (the first hours of Monday's session) and sometimes a flat Saturday one. normalizeDaily()
 * folds the Sunday stub into Monday and drops Saturday. Given hourly bars, sessionCandles() builds
 * the sessions exactly.
 *
 * Candles: { date: 'YYYY-MM-DD', open, high, low, close, volume }, oldest first.
 */

const NY = 'America/New_York';
const TZ = { US: NY, NSE: 'Africa/Nairobi', Japan: 'Asia/Tokyo', UK: 'Europe/London', Germany: 'Europe/Berlin' };
const FX_SHIFT_MS = 7 * 3600_000; // 17:00 New York + 7 h = midnight, so the shifted date is the session's date

/** The trading session rules of an instrument ({ cls, market }, as in instruments.js or a quote). */
export function sessionOf(meta) {
  const cls = meta?.cls ?? meta?.asset;
  if (cls === 'crypto') return { kind: 'crypto', tz: 'UTC' };
  if (cls === 'forex' || cls === 'commodities') return { kind: 'fx', tz: NY };
  const market = String(meta?.market || '');
  return { kind: 'exchange', tz: TZ[market] || (/\bUS\b/.test(market) ? NY : 'UTC') };
}

const formatters = new Map();
function dateIn(ms, tz) {
  if (tz === 'UTC') return new Date(ms).toISOString().slice(0, 10);
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' });
    formatters.set(tz, f);
  }
  const p = Object.fromEntries(f.formatToParts(ms).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

export const weekday = (date) => new Date(`${date}T12:00:00Z`).getUTCDay(); // 0 Sunday … 6 Saturday
export const addDays = (date, n) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const toMs = (t) => (typeof t === 'number' ? t : Date.parse(t));

/** The session a moment belongs to, before weekend handling (fx: may be a Saturday or Sunday). */
function rawSessionDate(ms, session) {
  return session.kind === 'fx' ? dateIn(ms + FX_SHIFT_MS, NY) : dateIn(ms, session.tz);
}

/**
 * The session trading at a moment, or the next one to open (fx: in the weekend break, Monday's).
 */
export function sessionDate(time, session) {
  const ms = toMs(time);
  if (!Number.isFinite(ms)) return null;
  const d = rawSessionDate(ms, session);
  if (session.kind !== 'fx') return d;
  const w = weekday(d);
  return w === 6 ? addDays(d, 2) : w === 0 ? addDays(d, 1) : d;
}

/**
 * The session a price was traded in, from its timestamp (fx: a timestamp in the weekend break is
 * the last price of Friday's session, not a trade in Monday's).
 */
export function tradedSession(time, session) {
  const ms = toMs(time);
  if (!Number.isFinite(ms)) return null;
  const d = rawSessionDate(ms, session);
  if (session.kind !== 'fx') return d;
  const w = weekday(d);
  return w === 6 ? addDays(d, -1) : w === 0 ? addDays(d, -2) : d;
}

const num = (v) => (v == null || !Number.isFinite(Number(v)) ? null : Number(v));
function clean(c) {
  const close = num(c?.close);
  if (!c?.date || close == null) return null;
  const open = num(c.open) ?? close;
  return {
    date: c.date, open,
    high: Math.max(num(c.high) ?? close, open, close),
    low: Math.min(num(c.low) ?? close, open, close),
    close, volume: num(c.volume),
  };
}
function join(a, b, date = b.date) {
  return {
    date, open: a.open, high: Math.max(a.high, b.high), low: Math.min(a.low, b.low), close: b.close,
    volume: a.volume == null && b.volume == null ? null : (a.volume || 0) + (b.volume || 0),
  };
}
// Over-the-counter markets (forex, spot metals, energy CFDs) have no exchange volume; what providers
// send there is a tick count that changes meaning between sources, so it is not shown as volume.
const noVolume = (c) => (c.volume == null ? c : { ...c, volume: null });

/** Daily candles cut at UTC midnight → one candle per trading session. */
export function normalizeDaily(candles, session) {
  const sorted = (candles || []).map(clean).filter(Boolean).sort((a, b) => a.date.localeCompare(b.date));
  if (session.kind === 'crypto') return sorted;
  const out = [];
  let sunday = null; // a Sunday-evening stub waiting for Monday
  for (const c of sorted) {
    const w = weekday(c.date);
    if (w === 6) continue; // no session on Saturday
    if (w === 0) { if (session.kind === 'fx') sunday = sunday ? join(sunday, c) : c; continue; }
    if (sunday && c.date === addDays(sunday.date, 1)) out.push(join(sunday, c));
    else {
      if (sunday) out.push({ ...sunday, date: addDays(sunday.date, 1) });
      out.push(c);
    }
    sunday = null;
  }
  if (sunday) out.push({ ...sunday, date: addDays(sunday.date, 1) }); // Monday's session so far
  return session.kind === 'fx' ? out.map(noVolume) : out;
}

/**
 * Intraday bars ({ t: ms, open, high, low, close, volume }, oldest first) → one candle per session.
 * Bars in the weekend break (fx) are stale quotes, not trading, and are left out.
 */
export function sessionCandles(bars, session) {
  const out = [];
  for (const b of bars || []) {
    const close = num(b?.close);
    const ms = toMs(b?.t);
    if (close == null || !Number.isFinite(ms)) continue;
    const date = rawSessionDate(ms, session);
    const w = weekday(date);
    if (session.kind !== 'crypto' && (w === 6 || w === 0)) continue;
    const open = num(b.open) ?? close;
    const high = Math.max(num(b.high) ?? close, open, close);
    const low = Math.min(num(b.low) ?? close, open, close);
    const last = out.at(-1);
    if (last?.date === date) {
      last.high = Math.max(last.high, high);
      last.low = Math.min(last.low, low);
      last.close = close;
      if (num(b.volume) != null) last.volume = (last.volume || 0) + num(b.volume);
    } else {
      out.push({ date, open, high, low, close, volume: num(b.volume) });
    }
  }
  return session.kind === 'fx' ? out.map(noVolume) : out;
}

/**
 * Whether the market is open at a moment: false in the forex weekend break, true for crypto,
 * null for exchanges (their hours and holidays are not known here; the provider may say).
 */
export function marketOpenAt(time, session) {
  if (session.kind === 'crypto') return true;
  if (session.kind !== 'fx') return null;
  const ms = toMs(time);
  if (!Number.isFinite(ms)) return null;
  const w = weekday(rawSessionDate(ms, session));
  return w !== 6 && w !== 0;
}

/**
 * Two sources for one instrument: `primary` where it has candles, `secondary` before and after.
 * Where the primary has no volume (Pyth sends none), the secondary's volume for the same session is used,
 * so the volume bars do not stop where one source takes over from the other. Where the primary has
 * volume of its own, the secondary's is dropped: two providers rarely count it in the same unit
 * (coins traded on one exchange, dollars across many).
 */
export function mergeCandles(primary, secondary) {
  if (!primary?.length) return secondary || [];
  if (!secondary?.length) return primary;
  const first = primary[0].date;
  const last = primary.at(-1).date;
  const own = primary.some((c) => c.volume != null);
  const vol = own ? new Map() : new Map(secondary.filter((c) => c.volume != null).map((c) => [c.date, c.volume]));
  const middle = vol.size ? primary.map((c) => (c.volume == null && vol.has(c.date) ? { ...c, volume: vol.get(c.date) } : c)) : primary;
  const outside = (c) => (own && c.volume != null ? { ...c, volume: null } : c);
  return [...secondary.filter((c) => c.date < first).map(outside), ...middle, ...secondary.filter((c) => c.date > last).map(outside)];
}

/** Several sources, best first: each one's candles where it has them, the next ones' before and after. */
export function mergeAll(...lists) {
  return lists.reduceRight((acc, list) => mergeCandles(list || [], acc), []);
}

/**
 * The candle a live price belongs to: the session it was quoted in, updated with the price,
 * or a new candle when that session is newer than the last one in `candles`.
 *   quote : { price, asOf, open?, high?, low? } (open/high/low: the provider's own figures for that session, if any)
 *   prior : the forming candle from earlier ticks, so the high and low seen since stay on the candle
 * Returns null when the price is from an older session than the candles (nothing to change).
 */
export function formingCandle(candles, quote, session, prior = null) {
  const price = num(quote?.price);
  const date = quote?.asOf ? tradedSession(quote.asOf, session) : null;
  if (price == null || !date) return null;
  const last = candles?.at(-1);
  if (last && date < last.date) return null;
  const base = last?.date === date ? last : null;
  const seen = prior?.date === date ? prior : null;
  // A new session opens near the last close in continuous markets; an exchange's own open is better when the provider gives one.
  const open = base?.open ?? seen?.open ?? num(quote.open) ?? last?.close ?? price;
  const highs = [price, open, base?.high, seen?.high, num(quote.high)].filter((v) => v != null);
  const lows = [price, open, base?.low, seen?.low, num(quote.low)].filter((v) => v != null);
  return { date, open, high: Math.max(...highs), low: Math.min(...lows), close: price, volume: base?.volume ?? null, live: true };
}

/** `candles` with the forming candle in place of (or after) the last one. */
export function withForming(candles, forming) {
  if (!forming) return candles;
  const last = candles.at(-1);
  if (last?.date === forming.date) return [...candles.slice(0, -1), forming];
  if (last && forming.date < last.date) return candles;
  return [...candles, forming];
}

/** The last finished session before the one trading now (for daily pivots). */
export function previousSession(candles, session, now = Date.now()) {
  const today = sessionDate(now, session);
  for (let i = (candles?.length || 0) - 1; i >= 0; i--) if (candles[i].date < today) return candles[i];
  return null;
}
