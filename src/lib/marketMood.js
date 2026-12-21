/**
 * "Market mood" for Today's briefing: is money moving into risky assets (risk-on) or into safe
 * havens (risk-off)? Read from today's move in six markets that usually react to that, each
 * against a threshold sized to how much that market normally moves in a day. Shared by the
 * server's briefing and the browser's fallback, so both say the same thing.
 */
import { affects } from './briefingTemplate.js';

/*
 * dir: +1 when the market rising is risk-on, -1 when it rising is risk-off.
 * min: the daily move (in %) that counts as a signal; smaller moves read as flat.
 * For USD/JPY and EUR/USD the quoted pair rising means the yen or the dollar is weakening.
 */
export const MOOD_MARKETS = [
  { key: 'stocks', name: 'Stocks', short: 'stocks', symbols: ['US500', 'NAS100'], dir: 1, min: 0.4,
    on: 'Investors are buying shares', off: 'Investors are selling shares', verbOn: 'buying stocks', verbOff: 'selling stocks' },
  { key: 'gold', name: 'Gold', short: 'gold', symbols: ['XAUUSD'], dir: -1, min: 0.5,
    on: 'Safe haven being sold', off: 'Safe haven in demand', verbOn: 'selling gold', verbOff: 'buying gold' },
  { key: 'yen', name: 'Japanese yen', short: 'the yen', symbols: ['USDJPY'], dir: 1, min: 0.3,
    on: 'Yen weaker: safe haven being sold', off: 'Yen stronger: safe haven in demand', verbOn: 'selling the yen', verbOff: 'buying the yen' },
  { key: 'oil', name: 'Oil', short: 'oil', symbols: ['BRENT'], dir: 1, min: 1,
    on: 'Rising, which tends to go with confidence', off: 'Falling, which tends to go with caution', verbOn: 'buying oil', verbOff: 'selling oil' },
  { key: 'dollar', name: 'US dollar', short: 'the dollar', symbols: ['EURUSD'], dir: -1, min: 0.3,
    on: 'Dollar weaker: safe haven being sold', off: 'Dollar stronger: safe haven in demand', verbOn: 'selling the dollar', verbOff: 'buying the dollar' },
  { key: 'crypto', name: 'Bitcoin', short: 'bitcoin', symbols: ['BTCUSD'], dir: 1, min: 2,
    on: 'Rising with appetite for risk', off: 'Falling as appetite for risk fades', verbOn: 'buying bitcoin', verbOff: 'selling bitcoin' },
];

const list = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * quotes: { [symbol]: { label, changePct, status } } (only the ones that may be shown).
 * mine: symbols the user watches or trades, to mark their markets.
 * Returns null when no market has a move to read.
 */
export function marketMood(quotes, { mine = [] } = {}) {
  const signals = [];
  for (const m of MOOD_MARKETS) {
    const have = m.symbols.filter((s) => Number.isFinite(quotes[s]?.changePct));
    if (!have.length) continue;
    const moves = have.map((s) => quotes[s].changePct);
    const move = moves.reduce((a, b) => a + b, 0) / moves.length;
    const risk = move * m.dir; // > 0 points risk-on
    const reads = Math.abs(move) < m.min ? 'flat' : risk > 0 ? 'on' : 'off';
    const [main, ...rest] = have;
    const part = (s) => ({ symbol: s, label: quotes[s].label || s, changePct: round2(quotes[s].changePct) });
    signals.push({
      key: m.key, name: m.name, symbol: main, label: quotes[main].label || main,
      // The move the reading is based on: the average when a market has more than one instrument (stocks).
      changePct: round2(move),
      parts: have.map(part),
      also: rest.map(part),
      reads,
      // How big the move is for that market: 1 = its signal threshold, capped at 3.
      size: Math.min(3, Math.abs(move) / m.min),
      note: reads === 'flat' ? 'Barely moved' : m[reads],
      yours: m.symbols.some((s) => mine.includes(s)),
      delayed: have.some((s) => quotes[s].status && quotes[s].status !== 'live'),
    });
  }
  if (!signals.length) return null;
  const on = signals.filter((s) => s.reads === 'on').length;
  const off = signals.filter((s) => s.reads === 'off').length;
  const total = signals.length;
  const score = (on - off) / total; // -1 (all risk-off) … +1 (all risk-on)
  const tone = score >= 0.5 ? 'on' : score > 0 ? 'leaning-on' : score <= -0.5 ? 'off' : score < 0 ? 'leaning-off' : on || off ? 'mixed' : 'quiet';
  const label = { on: 'Risk-on', 'leaning-on': 'Leaning risk-on', off: 'Risk-off', 'leaning-off': 'Leaning risk-off', mixed: 'Mixed', quiet: 'Quiet' }[tone];
  const side = score > 0 ? 'on' : score < 0 ? 'off' : null;
  const agree = side === 'on' ? on : side === 'off' ? off : 0;
  const against = side === 'on' ? off : side === 'off' ? on : 0;
  const summary = side
    ? `${agree} of ${total} markets agree · ${against ? `${against} point${against === 1 ? 's' : ''} the other way` : 'none point the other way'}`
    : on || off ? `${on} risk-on, ${off} risk-off, ${total - on - off} flat` : total === 1 ? 'The one market with a price barely moved' : total === 2 ? 'Both markets barely moved' : `All ${total} markets barely moved`;
  for (const s of signals) s.agrees = !!side && s.reads === side;
  const mood = { tone, label, side, score: round2(score), agree, against, total, summary, signals };
  mood.explain = explainMood(mood);
  return mood;
}

const round2 = (v) => (Number.isFinite(v) ? Number(v.toFixed(2)) : null);
const meta = (s) => MOOD_MARKETS.find((m) => m.key === s.key);

/** Two plain sentences on why the mood is what it is. */
export function explainMood(mood) {
  const by = (r) => mood.signals.filter((s) => s.reads === r);
  const verbs = (xs, r) => xs.map((s) => meta(s)[r === 'on' ? 'verbOn' : 'verbOff']);
  const flat = by('flat').map((s) => meta(s).short);
  if (mood.tone === 'quiet') return 'Moves are small across the board, so there is no clear mood yet today.';
  if (!mood.side) {
    return `Investors are ${list(verbs(by('on'), 'on'))}, but also ${list(verbs(by('off'), 'off'))}. Markets disagree, so there is no clear mood.`;
  }
  const lead = by(mood.side);
  const other = by(mood.side === 'on' ? 'off' : 'on');
  const first = `Investors are ${list(verbs(lead, mood.side))}.`;
  const word = mood.side === 'on' ? 'positive' : 'cautious';
  if (other.length) return `${first} But they are also ${list(verbs(other, mood.side === 'on' ? 'off' : 'on'))}, so the mood is ${word} but mixed.`;
  if (flat.length) return `${first} ${cap(list(flat))} ${flat.length === 1 ? "hasn't" : "haven't"} joined in, so the mood is ${word}, not all-in.`;
  return `${first} Every market we track agrees: a clear risk-${mood.side} day.`;
}

/** What would change the mood: one sentence for "Keep an eye on". */
export function moodWarning(mood) {
  const has = (k) => mood.signals.some((s) => s.key === k);
  if (mood.side === 'on') {
    return has('gold') && has('yen')
      ? { title: 'Gold and the yen rising together', text: 'would mean money is running for safety: the mood is turning risk-off.' }
      : { title: 'Stocks turning lower', text: 'would mean the mood is turning risk-off.' };
  }
  if (mood.side === 'off') return { title: 'Stocks bouncing while gold slips', text: 'would mean the mood is turning back to risk-on.' };
  return { title: 'No clear direction yet.', text: 'Wait for stocks and gold to pick a side before trusting today\'s moves.' };
}

/**
 * "Keep an eye on": today's next high-impact releases (and the latest result), what would change
 * the mood, and a weekend note. events come from briefingEvents (times already in the user's zone).
 */
export function watchList({ mood, events = [], focus = [], now = Date.now() }) {
  const out = [];
  const name = (e) => `${e.currency ? `${e.currency} ` : ''}${e.title}`;
  const done = events.filter((e) => e.released && e.actual).slice(-1);
  for (const e of done) {
    const res = e.result === 'better' ? ' (beat)' : e.result === 'worse' ? ' (missed)' : e.result === 'inline' ? ' (in line)' : '';
    out.push({ kind: 'result', time: e.time, title: `${name(e)}.`, text: `Came in at ${e.actual}${e.forecast ? ` vs ${e.forecast} forecast` : ''}${res}.` });
  }
  for (const e of events.filter((x) => !x.released).slice(0, 2)) {
    out.push({ kind: 'event', time: e.time, title: `${name(e)}.`, text: `Expect volatility on ${affects(e.currency, focus)}.` });
  }
  if (mood) out.push({ kind: 'warning', ...moodWarning(mood) });
  const day = new Date(now).getUTCDay();
  if (day === 0 || day === 6) out.push({ kind: 'note', title: 'Weekend.', text: 'Most markets are closed, so moves shown are from the last session. Only crypto is trading.' });
  return out.slice(0, 4);
}

/**
 * Nearest support below and resistance above the price, from the last five daily highs and lows
 * (candles: [{ date, high, low, close }], oldest first). Either side is null when none is near.
 */
export function levels(candles, price) {
  if (!Number.isFinite(price) || !Array.isArray(candles)) return { support: null, resistance: null };
  const pts = candles.slice(-6, -1).flatMap((c) => [c.high, c.low]).filter(Number.isFinite);
  const below = pts.filter((p) => p < price);
  const above = pts.filter((p) => p > price);
  return { support: below.length ? Math.max(...below) : null, resistance: above.length ? Math.min(...above) : null };
}

/** A sentence about the user's main instrument: its move, how it fits the mood, where it sits. */
export function focusNote(inst, mood, { support, resistance } = {}) {
  if (!inst || !Number.isFinite(inst.changePct)) return null;
  const up = inst.changePct >= 0;
  const sig = mood?.signals.find((s) => s.symbol === inst.symbol || s.also.some((a) => a.symbol === inst.symbol));
  // In words, not numbers: the live price shown beside this note keeps moving.
  const size = Math.abs(inst.changePct);
  const move = size < 0.05 ? `${inst.label} is flat today` : `${inst.label} is ${size >= 1.5 ? (up ? 'up sharply' : 'down sharply') : size >= 0.5 ? (up ? 'up' : 'down') : (up ? 'slightly higher' : 'slightly lower')} today`;
  let why = '';
  if (sig && sig.reads !== 'flat' && mood.side) why = sig.agrees ? `, in step with today's risk-${mood.side} mood` : `, against today's risk-${mood.side} mood`;
  let where = '';
  if (support != null && resistance != null) {
    const pos = (inst.price - support) / (resistance - support);
    where = pos < 0.25 ? ' It is close to support.' : pos > 0.75 ? ' It is close to resistance.' : ' It is between support and resistance, with room either way.';
  } else if (support != null) where = ' It is above this week\'s highs, with no resistance nearby.';
  else if (resistance != null) where = ' It is below this week\'s lows, with no support nearby.';
  return `${move}${why}.${where}`;
}
