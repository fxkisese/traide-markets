/**
 * Economic calendar helpers shared by the browser and the server.
 *
 * An event (as server/news.js serves it):
 *   { id, time (ISO, UTC), currency ('USD' | null for "all"), country ('US', 'EU', ...), title,
 *     impact ('high' | 'medium' | 'low' | 'holiday'), actual, forecast, previous (strings or null), source }
 */

export const CURRENCY_COUNTRY = {
  USD: 'US', EUR: 'EU', GBP: 'GB', JPY: 'JP', AUD: 'AU', NZD: 'NZ', CAD: 'CA', CHF: 'CH', CNY: 'CN',
  KES: 'KE', ZAR: 'ZA', INR: 'IN', NGN: 'NG', SEK: 'SE', NOK: 'NO', MXN: 'MX', BRL: 'BR', KRW: 'KR',
  SGD: 'SG', HKD: 'HK', TRY: 'TR', PLN: 'PL', RUB: 'RU', IDR: 'ID',
};

const EURO_AREA = ['EU', 'EMU', 'EZ', 'EA', 'DE', 'FR', 'IT', 'ES', 'NL', 'IE', 'AT', 'BE', 'PT', 'FI', 'GR', 'SK', 'SI', 'LT', 'LV', 'EE', 'LU', 'CY', 'MT', 'HR'];
export const COUNTRY_CURRENCY = {
  ...Object.fromEntries(Object.entries(CURRENCY_COUNTRY).map(([c, k]) => [k, c])),
  ...Object.fromEntries(EURO_AREA.map((k) => [k, 'EUR'])),
  UK: 'GBP',
};

/** The currencies offered in the calendar's filter, in this order. */
export const MAJOR_CURRENCIES = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'CHF', 'NZD', 'CNY', 'KES'];

export const IMPACTS = [
  { id: 'high', label: 'High' },
  { id: 'medium', label: 'Medium' },
  { id: 'low', label: 'Low' },
];

/** "2.1%" -> 2.1, "250K" -> 250000, "-1.2B" -> -1.2e9, "<0.1%" -> 0.1. null when not a number. */
export function parseValue(v) {
  if (v == null) return null;
  const m = String(v).replace(/,/g, '').replace(/[<>≈~]/g, '').trim().match(/^([-+]?\d*\.?\d+)\s*(%|[kKmMbBtT])?/);
  if (!m) return null;
  const n = Number(m[1]);
  if (!Number.isFinite(n)) return null;
  const mult = { k: 1e3, m: 1e6, b: 1e9, t: 1e12 }[String(m[2] || '').toLowerCase()] || 1;
  return n * mult;
}

// A higher number is bad news for the currency for these (more people out of work).
const LOWER_IS_BETTER = /unemployment|jobless|claimant|\bclaims\b/i;

/**
 * Was the release better or worse for the currency than expected? Compared with the forecast,
 * or with the previous value when there is no forecast. null when it cannot be told.
 */
export function surprise(ev) {
  const a = parseValue(ev?.actual);
  const ref = parseValue(ev?.forecast) ?? parseValue(ev?.previous);
  if (a == null || ref == null) return null;
  if (Math.abs(a - ref) < 1e-9) return 'inline';
  const up = a > ref;
  return (LOWER_IS_BETTER.test(ev.title || '') ? !up : up) ? 'better' : 'worse';
}

/** "in 2h 15m", "in 45m", "in 3d 4h". */
export function countdown(ms) {
  const m = Math.max(0, Math.round(ms / 60_000));
  if (m < 1) return 'now';
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  if (d) return `in ${d}d ${h}h`;
  return h ? `in ${h}h ${m % 60}m` : `in ${m}m`;
}

/** Start and end (ms) of the viewer's local day / week (Monday start). */
export function localRange(kind, now = new Date()) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  if (kind === 'week') start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const end = new Date(start);
  end.setDate(end.getDate() + (kind === 'week' ? 7 : 1));
  return [start.getTime(), end.getTime()];
}

/** Events for a tab: 'upcoming' | 'today' | 'week' | 'past'. */
export function eventsFor(tab, events, now = Date.now()) {
  const t = (e) => Date.parse(e.time);
  if (tab === 'upcoming') return events.filter((e) => t(e) >= now - 5 * 60_000).sort((a, b) => t(a) - t(b));
  if (tab === 'past') return events.filter((e) => t(e) < now).sort((a, b) => t(b) - t(a));
  const [from, to] = localRange(tab === 'today' ? 'day' : 'week', new Date(now));
  return events.filter((e) => t(e) >= from && t(e) < to).sort((a, b) => t(a) - t(b));
}

/**
 * Today's high-impact events for the AI briefing, in the user's time zone:
 * the ones still to come plus those released in the last few hours.
 */
export function briefingEvents(events, { tz, now = Date.now(), limit = 5 } = {}) {
  const zone = (() => { try { return tz && Intl.DateTimeFormat('en-GB', { timeZone: tz }) && tz; } catch { return null; } })() || 'UTC';
  const dayOf = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(ms);
  const today = dayOf(now);
  return events
    .filter((e) => e.impact === 'high' && dayOf(Date.parse(e.time)) === today && Date.parse(e.time) > now - 4 * 3600_000)
    .sort((a, b) => Date.parse(a.time) - Date.parse(b.time))
    .slice(0, limit)
    .map((e) => ({
      time: new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hour12: false }).format(Date.parse(e.time)),
      timeZone: zone,
      currency: e.currency, title: e.title,
      released: Date.parse(e.time) <= now,
      actual: e.actual, forecast: e.forecast, previous: e.previous,
      result: surprise(e),
    }));
}
