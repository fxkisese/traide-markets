/**
 * Timeframes and bar transforms for the analysis chart.
 *
 * Chart bars: { time, rt, open, high, low, close, volume, live? }
 *   rt   : the bar's real start (unix seconds); daily bars start at 00:00 UTC of their session date
 *   time : what the chart is given. Lightweight Charts shows times as UTC, so intraday bars are moved
 *          by the browser's time-zone offset to read in local time; daily and longer bars are dates.
 * Drawings are kept in real time (rt), so they stay in place across timeframes.
 */

export const TIMEFRAMES = [
  { id: '1m', label: '1m', name: '1 minute', sec: 60, tv: '1' },
  { id: '5m', label: '5m', name: '5 minutes', sec: 300, tv: '5' },
  { id: '15m', label: '15m', name: '15 minutes', sec: 900, tv: '15' },
  { id: '30m', label: '30m', name: '30 minutes', sec: 1800, tv: '30' },
  { id: '1h', label: '1H', name: '1 hour', sec: 3600, tv: '60' },
  { id: '4h', label: '4H', name: '4 hours', sec: 14400, tv: '240' },
  { id: 'D', label: 'D', name: '1 day', sec: 86400, tv: 'D', daily: true },
  { id: 'W', label: 'W', name: '1 week', sec: 7 * 86400, tv: 'W', daily: true },
  { id: 'M', label: 'M', name: '1 month', sec: 30 * 86400, tv: 'M', daily: true },
];
export const TF = Object.fromEntries(TIMEFRAMES.map((t) => [t.id, t]));
export const isIntraday = (tf) => !TF[tf]?.daily;

const dayStart = (date) => Math.floor(Date.parse(`${date}T00:00:00Z`) / 1000);
const offsetSec = (t) => -new Date(t * 1000).getTimezoneOffset() * 60;

/** Daily candles ({ date, ... }) → chart bars. */
export function fromDaily(candles) {
  return candles.map((c) => { const t = dayStart(c.date); return { time: t, rt: t, open: c.open, high: c.high, low: c.low, close: c.close, volume: c.volume ?? null, live: !!c.live }; });
}

/** Intraday bars ({ t: unix s, ... }) → chart bars shown in local time. */
export function fromIntraday(bars) {
  return bars.map((b) => ({ time: b.t + offsetSec(b.t), rt: b.t, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume ?? null, live: !!b.live }));
}

const mondayOf = (date) => {
  const d = new Date(`${date}T12:00:00Z`);
  const back = (d.getUTCDay() + 6) % 7;
  return new Date(d.getTime() - back * 864e5).toISOString().slice(0, 10);
};

/** Daily candles → weekly (weeks start on Monday) or monthly candles, same shape. */
export function groupDaily(candles, by) {
  const keyOf = by === 'W' ? mondayOf : (date) => `${date.slice(0, 7)}-01`;
  const out = [];
  for (const c of candles) {
    const date = keyOf(c.date);
    const last = out.at(-1);
    if (last?.date === date) {
      last.high = Math.max(last.high, c.high);
      last.low = Math.min(last.low, c.low);
      last.close = c.close;
      if (c.volume != null) last.volume = (last.volume || 0) + c.volume;
      if (c.live) last.live = true;
    } else {
      out.push({ date, open: c.open, high: c.high, low: c.low, close: c.close, volume: c.volume ?? null, live: !!c.live });
    }
  }
  return out;
}

/** Heikin Ashi candles from regular ones. */
export function heikinAshi(bars) {
  const out = [];
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i];
    const close = (b.open + b.high + b.low + b.close) / 4;
    const open = i === 0 ? (b.open + b.close) / 2 : (out[i - 1].open + out[i - 1].close) / 2;
    out.push({ ...b, open, close, high: Math.max(b.high, open, close), low: Math.min(b.low, open, close) });
  }
  return out;
}

/** The typical spacing of bars in seconds (weekends and nights left out), for times beyond the data. */
export function barStep(bars, tf) {
  if (!TF[tf]?.daily) return TF[tf]?.sec || 86400;
  const gaps = [];
  for (let i = Math.max(1, bars.length - 60); i < bars.length; i++) gaps.push(bars[i].rt - bars[i - 1].rt);
  gaps.sort((a, b) => a - b);
  return gaps[Math.floor(gaps.length / 2)] || TF[tf].sec;
}

/**
 * Times after the last bar, for indicators drawn ahead of price (Ichimoku's cloud): intraday every
 * bar; daily on trading days (no weekends unless the market trades them).
 */
export function futureTimes(bars, tf, count, weekends) {
  const last = bars.at(-1);
  if (!last || count <= 0) return [];
  const out = [];
  const t = TF[tf];
  let rt = last.rt;
  while (out.length < count) {
    if (!t?.daily) rt += t?.sec || 3600;
    else if (tf === 'D') {
      rt += 86400;
      const w = new Date(rt * 1000).getUTCDay();
      if (!weekends && (w === 0 || w === 6)) continue;
    } else if (tf === 'W') rt += 7 * 86400;
    else { const d = new Date(rt * 1000); rt = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) / 1000; }
    out.push({ rt, time: t?.daily ? rt : rt + offsetSec(rt) });
  }
  return out;
}

/** The session or day a bar belongs to, for indicators that start again each day (VWAP). */
const dayFormats = new Map();
const dateIn = (ms, tz) => {
  let f = dayFormats.get(tz);
  if (!f) { f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }); dayFormats.set(tz, f); }
  return f.format(ms);
};
export function dayKey(bar, session) {
  if (session?.kind === 'fx') return dateIn((bar.rt + 7 * 3600) * 1000, 'America/New_York');
  if (session?.kind === 'exchange' && session.tz && session.tz !== 'UTC') return dateIn(bar.rt * 1000, session.tz);
  return new Date(bar.rt * 1000).toISOString().slice(0, 10);
}

// ---- formatting -----------------------------------------------------------------------
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n) => String(n).padStart(2, '0');
/** A chart time as text (chart times read as UTC). */
export function formatChartTime(time, tf) {
  const d = new Date(time * 1000);
  const date = `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} '${String(d.getUTCFullYear()).slice(2)}`;
  if (tf === 'M') return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  if (TF[tf]?.daily) return date;
  return `${date} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}
