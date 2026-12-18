/* =====================================================================
 * Traide Markets — Price-action drill engine
 * ---------------------------------------------------------------------
 * A seeded, rule-based market simulator. Prices are not a plain random
 * walk: a "structure planner" lays out impulses, pullbacks, bases and
 * range legs, and the planner obeys market rules:
 *   - bases that launch impulses become supply/demand zones
 *   - pullbacks prefer fresh zones, broken levels (S/R flip),
 *     the active trendline, fib 38–62% and round numbers
 *   - zones weaken with every test and flip role when broken
 *   - liquidity sweeps (stop hunts) poke past levels and snap back
 * Microstructure on top: fat-tailed ticks, volatility clustering
 * (GARCH), session seasonality, overnight/weekend gaps, news shocks,
 * illiquid flat bars (NSE) and volume that follows the action.
 * Same seed + same settings = same chart, so drills are shareable.
 *
 * Shapes (plain objects):
 *   Candle      { t, o, h, l, c, v }            t = bar open time (ms, UTC)
 *   Simulation  { settings, market, baseTF, drillTF, tz, base: Candle[],
 *                 drillEnds, cutDrill, cutBase, endBase, R, map, viewTFs }
 *     base bars are one timeframe below the drill timeframe; base[0, cutBase)
 *     is shown, base[cutBase, endBase) is the hidden future; R is one
 *     drill-timeframe "ATR" at the cut, the unit for bias and trade scoring.
 *   EngineMap   the zones, swings, trendlines, range and events the planner
 *               actually traded off (shown after the reveal).
 * ===================================================================== */
export const TF_LIST = ['M1', 'M5', 'M15', 'H1', 'H4', 'D1', 'W1'];
export const DRILL_TFS = ['M5', 'M15', 'H1', 'H4', 'D1', 'W1'];
export const TF_MIN = { M1: 1, M5: 5, M15: 15, H1: 60, H4: 240, D1: 1440, W1: 10080 };
const BASE_OF = { M1: 'M1', M5: 'M1', M15: 'M5', H1: 'M15', H4: 'H1', D1: 'H1', W1: 'D1' };
const NEXT_RATIO = { M1: 5, M5: 3, M15: 4, H1: 4, H4: 6, D1: 5, W1: 0 };
/* ----------------------------- RNG ---------------------------------- */
export class Rng {
  constructor(seed) { this.a = (seed >>> 0) || 1; }
  next() {
    let t = (this.a = (this.a + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), 1 | t);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a, b) { return a + (b - a) * this.next(); }
  int(a, b) { return Math.floor(this.range(a, b + 1)); }
  chance(p) { return this.next() < p; }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  normal() {
    let u = 0, v = 0;
    while (u === 0)
      u = this.next();
    while (v === 0)
      v = this.next();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  /** Student-t scaled to unit variance (fat tails). */
  studentT(df) {
    if (df > 30)
      return this.normal();
    let chi = 0;
    for (let i = 0; i < df; i++) {
      const z = this.normal();
      chi += z * z;
    }
    return (this.normal() / Math.sqrt(chi / df)) * Math.sqrt((df - 2) / df);
  }
}
export const randomSeed = () => Math.floor(Math.random() * 2 ** 31) + 1;
export const MARKETS = [
  { id: 'nse', ccy: 'KES', unit: 'shares', unitStep: 1, label: 'NSE Kenya stock', mysteryName: 'Mystery NSE stock', priceRange: [8, 260], annualVol: 0.32, tick: 0.05, decimals: 2, session: 'nse', tailDf: 4, gapFactor: 1, illiquidity: 0.16, dailyLimit: 0.1, baseVolume: 30000, note: '09:30–15:00 EAT, 0.05 tick, ±10% daily limit, thin liquidity' },
  { id: 'fx', ccy: 'USD', unit: 'units', unitStep: 1000, lot: 100000, label: 'Forex major (EUR/USD-like)', mysteryName: 'Mystery FX pair', priceRange: [1.04, 1.22], annualVol: 0.08, tick: 0.00001, decimals: 5, session: 'fx', tailDf: 5, gapFactor: 0.25, illiquidity: 0, baseVolume: 2500, note: '24/5, Asia/London/NY sessions, weekend gaps' },
  { id: 'gold', ccy: 'USD', unit: 'oz', unitStep: 1, lot: 100, label: 'Gold (XAU/USD-like)', mysteryName: 'Mystery gold chart', priceRange: [2300, 3700], annualVol: 0.17, tick: 0.01, decimals: 2, session: 'metal', tailDf: 4, gapFactor: 0.35, illiquidity: 0, baseVolume: 1800, note: '23/5, NY session spikes, daily break' },
  { id: 'index', ccy: 'USD', unit: 'contracts', unitStep: 0.1, label: 'US index CFD (NAS100-like)', mysteryName: 'Mystery US index', priceRange: [17000, 22500], annualVol: 0.21, tick: 0.1, decimals: 1, session: 'index', tailDf: 4, gapFactor: 0.35, illiquidity: 0, baseVolume: 3000, note: '23/5, cash-open volatility burst at 09:30 ET' },
  { id: 'stock', ccy: 'USD', unit: 'shares', unitStep: 1, label: 'US large-cap stock', mysteryName: 'Mystery US stock', priceRange: [40, 420], annualVol: 0.3, tick: 0.01, decimals: 2, session: 'usStock', tailDf: 4, gapFactor: 1, illiquidity: 0, baseVolume: 90000, note: '09:30–16:00 ET, overnight gaps, U-shaped volume' },
  { id: 'crypto', ccy: 'USD', unit: 'BTC', unitStep: 0.0001, label: 'Crypto (BTC-like)', mysteryName: 'Mystery crypto', priceRange: [25000, 95000], annualVol: 0.6, tick: 0.5, decimals: 1, session: 'crypto', tailDf: 3, gapFactor: 0, illiquidity: 0, baseVolume: 120, note: '24/7, fat tails, no gaps' },
  { id: 'kes', ccy: 'KES', unit: 'USD', unitStep: 1, label: 'USD/KES (managed float)', mysteryName: 'Mystery USD/KES', priceRange: [128.5, 130.5], annualVol: 0.035, tick: 0.01, decimals: 2, session: 'kes', tailDf: 4, gapFactor: 0.2, illiquidity: 0.05, baseVolume: 500, note: 'Low-vol grind, interbank hours' },
];
const BUCKET_TZ = { nse: 180, kes: 180, fx: 120, metal: 120, index: 60, usStock: -300, crypto: 0 };
const MIN_PER_DAY = { nse: 330, kes: 420, fx: 1440, metal: 1380, index: 1380, usStock: 390, crypto: 1440 };
const DAYS_PER_YEAR = { nse: 252, kes: 252, fx: 260, metal: 260, index: 260, usStock: 252, crypto: 365 };
const TWENTY_FOUR_H = { nse: false, kes: false, fx: true, metal: true, index: true, usStock: false, crypto: true };
/** Is the market open in this minute, and how active is it (1 = average)? */
function sessionAt(kind, t) {
  const utc = new Date(t);
  const dowU = utc.getUTCDay();
  const mU = utc.getUTCHours() * 60 + utc.getUTCMinutes();
  const local = (off) => { const d = new Date(t + off * 60000); return { dow: d.getUTCDay(), m: d.getUTCHours() * 60 + d.getUTCMinutes() }; };
  switch (kind) {
    case 'nse': {
      const { dow, m } = local(180);
      const open = dow >= 1 && dow <= 5 && m >= 570 && m < 900;
      return { open, mult: m < 600 ? 1.5 : m >= 870 ? 1.3 : 0.85 };
    }
    case 'kes': {
      const { dow, m } = local(180);
      return { open: dow >= 1 && dow <= 5 && m >= 540 && m < 960, mult: m < 600 ? 1.3 : 0.9 };
    }
    case 'fx':
    case 'metal': {
      if (dowU === 6 || (dowU === 0 && mU < 1320) || (dowU === 5 && mU >= 1260))
        return { open: false, mult: 0 };
      if (kind === 'metal' && mU >= 1260 && mU < 1320)
        return { open: false, mult: 0 };
      const h = mU / 60;
      let mult = 0.55;
      if (h >= 7 && h < 12)
        mult = 1.15;
      else if (h >= 12 && h < (kind === 'metal' ? 17 : 16))
        mult = kind === 'metal' ? 1.6 : 1.5;
      else if (h >= 16 && h < 20)
        mult = 0.95;
      else if (h >= 20 && h < 22)
        mult = 0.45;
      return { open: true, mult };
    }
    case 'index': {
      const { dow, m } = local(-300);
      if (dow === 6 || (dow === 0 && m < 1080) || (dow === 5 && m >= 1020) || (m >= 1020 && m < 1080))
        return { open: false, mult: 0 };
      const mult = m >= 570 && m < 630 ? 2.0 : m >= 630 && m < 960 ? 1.2 : 0.45;
      return { open: true, mult };
    }
    case 'usStock': {
      const { dow, m } = local(-300);
      const open = dow >= 1 && dow <= 5 && m >= 570 && m < 960;
      return { open, mult: m < 600 ? 1.8 : m >= 930 ? 1.4 : 0.9 };
    }
    case 'crypto':
    default: {
      const h = mU / 60;
      return { open: true, mult: h >= 13 && h < 21 ? 1.2 : 0.8 };
    }
  }
}
function barSession(kind, t, lenMin) {
  const probes = lenMin <= 1 ? [0] : [0, Math.floor(lenMin / 2), lenMin - 1];
  let best = { open: false, mult: 0 };
  for (const p of probes) {
    const s = sessionAt(kind, t + p * 60000);
    if (s.open && s.mult > best.mult)
      best = s;
  }
  return best;
}
/** Bucket key used for aggregation (aligned to the market's trading day). */
export function bucketKey(t, tf, tzMin) {
  const lt = t + tzMin * 60000;
  if (tf === 'W1')
    return Math.floor((Math.floor(lt / 86400000) + 3) / 7);
  if (tf === 'D1')
    return Math.floor(lt / 86400000);
  return Math.floor(lt / (TF_MIN[tf] * 60000));
}
export function bucketStart(key, tf, tzMin) {
  if (tf === 'W1')
    return (key * 7 - 3) * 86400000 - tzMin * 60000;
  if (tf === 'D1')
    return key * 86400000 - tzMin * 60000;
  return key * TF_MIN[tf] * 60000 - tzMin * 60000;
}
/** Aggregate base bars [0, upto) into a higher timeframe. Last candle may be still forming. */
export function aggregate(base, upto, tf, baseTF, tzMin) {
  const n = Math.min(upto, base.length);
  if (tf === baseTF)
    return base.slice(0, n);
  const out = [];
  let key = NaN;
  let cur = null;
  for (let i = 0; i < n; i++) {
    const b = base[i];
    const k = bucketKey(b.t, tf, tzMin);
    if (k !== key || !cur) {
      key = k;
      cur = { t: bucketStart(k, tf, tzMin), o: b.o, h: b.h, l: b.l, c: b.c, v: b.v };
      out.push(cur);
    }
    else {
      if (b.h > cur.h)
        cur.h = b.h;
      if (b.l < cur.l)
        cur.l = b.l;
      cur.c = b.c;
      cur.v += b.v;
    }
  }
  return out;
}
export const REGIMES = [
  { id: 'mystery', label: 'Mystery (random)', hint: 'Regime is hidden until you reveal' },
  { id: 'trendUp', label: 'Trending up', hint: 'Impulse → pullback to demand / trendline → higher high' },
  { id: 'trendDown', label: 'Trending down', hint: 'Impulse → pullback to supply / trendline → lower low' },
  { id: 'range', label: 'Ranging', hint: 'Edges hold, sweeps of range highs/lows' },
  { id: 'breakout', label: 'Breakout', hint: 'Range → squeeze → breakout → retest (maybe a fakeout first)' },
  { id: 'reversal', label: 'Reversal', hint: 'Trend → failed high/low → change of character → retest' },
  { id: 'choppy', label: 'Choppy / news-driven', hint: 'Low structure, frequent shocks' },
];
export const HIDDEN_REGIMES = ['trendUp', 'trendDown', 'range', 'breakout', 'reversal', 'choppy'];
export const VOL_MULT = { low: 0.6, normal: 1, high: 1.7, extreme: 2.8 };
/** regimePool: with regime 'mystery', the hidden regime is drawn from this list (null = all of them). */
export const DEFAULT_SETTINGS = {
  marketId: 'nse', regime: 'mystery', regimePool: null, vol: 'normal', clustering: true, news: true, sweeps: true, gaps: true,
  drillTF: 'D1', visible: 100, future: 10, cutMode: 'keyLevel', seed: 1,
};
const TICKS = 12;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function buildTimeline(kind, baseTF, drillTF, tz, startT, need) {
  const times = [];
  const mults = [];
  const ends = [];
  const len = TF_MIN[baseTF];
  const step = len * 60000;
  let t = baseTF === 'D1' ? startT - tz * 60000 : startT;
  let lastKey = NaN;
  for (let guard = 0; guard < 4e6; guard++) {
    let open, mult;
    if (baseTF === 'D1') {
      const dow = new Date(t + tz * 60000).getUTCDay();
      open = kind === 'crypto' || (dow >= 1 && dow <= 5);
      mult = 1;
    }
    else {
      const s = barSession(kind, t, len);
      open = s.open;
      mult = s.mult;
    }
    if (open) {
      const key = bucketKey(t, drillTF, tz);
      if (key !== lastKey) {
        if (times.length)
          ends.push(times.length);
        if (ends.length >= need)
          break;
        lastKey = key;
      }
      times.push(t);
      mults.push(mult);
    }
    t += step;
  }
  return { times, mults, ends };
}
export function generateSimulation(settings) {
  const s = settings;
  const market = MARKETS.find(m => m.id === s.marketId) ?? MARKETS[0];
  const rng = new Rng(s.seed);
  const kind = market.session;
  const drillTF = s.drillTF;
  const baseTF = BASE_OF[drillTF];
  const tz = BUCKET_TZ[kind];
  const needDrill = Math.min(1400, Math.max(s.visible + s.future + 30, NEXT_RATIO[drillTF] * 45));
  const startT = Date.UTC(2023, 0, 2) + rng.int(0, 600) * 86400000;
  const { times, mults, ends: drillEnds } = buildTimeline(kind, baseTF, drillTF, tz, startT, needDrill);
  const nBars = times.length;
  const D = drillEnds.length;
  const barsPerDrill = nBars / D;
  const ticksPerDrill = TICKS * barsPerDrill;
  const mpd = MIN_PER_DAY[kind], dpy = DAYS_PER_YEAR[kind];
  const effMin = (tf) => (tf === 'W1' ? (kind === 'crypto' ? 7 : 5) * mpd : tf === 'D1' ? mpd : Math.min(TF_MIN[tf], mpd));
  const sigBar = market.annualVol * Math.sqrt(effMin(baseTF) / (mpd * dpy));
  const sigDrill = market.annualVol * Math.sqrt(effMin(drillTF) / (mpd * dpy));
  const sigDaily = market.annualVol / Math.sqrt(dpy);
  const volMult = VOL_MULT[s.vol];
  const Rof = (p) => p * sigDrill * volMult;
  const [pa, pb] = market.priceRange;
  let fair = Math.exp(rng.range(Math.log(pa), Math.log(pb)));
  // Snap to the tick grid, then trim float noise. Math.round on a scaled
  // value is several times cheaper than toFixed and this runs per tick.
  const tickPow = 10 ** market.decimals;
  const roundTick = (p) => Math.round(Math.round(p / market.tick) * market.tick * tickPow) / tickPow;
  const pool = s.regimePool?.filter((r) => HIDDEN_REGIMES.includes(r));
  const regime = s.regime === 'mystery'
    ? rng.pick(pool?.length ? pool : HIDDEN_REGIMES)
    : s.regime;
  /* ---- planner state ---- */
  const zones = [];
  const swings = [];
  const events = [];
  const trendlines = [];
  let zoneId = 0;
  let hl = [];
  let hlDir = 0;
  let rangeB;
  let stage = 'start';
  let lastKind = null;
  let lastDir = 0;
  let lastImpulse = null;
  const cutEst = D - s.future - 15;
  const eventDrill = clamp(cutEst + rng.int(-30, 2), 40, D - 5);
  const breakDir = rng.chance(0.5) ? 1 : -1;
  const revDir = rng.chance(0.5) ? 1 : -1;
  let fakeout = rng.chance(0.35);
  let tick = 0;
  let curT = times[0];
  const direction = regime === 'trendUp' ? 1 : regime === 'trendDown' ? -1 : regime === 'breakout' ? breakDir : regime === 'reversal' ? -revDir : 0;
  const mk = (k, dir, candles, target, vol, volu, extra = {}) => ({
    kind: k, dir, start: tick, end: tick + Math.max(TICKS, Math.round(candles * ticksPerDrill)),
    target: Math.max(target, market.tick * 30), center: fair, vol, volu, startPrice: fair, ...extra,
  });
  const base = (candles, vol = 0.5) => mk('base', 0, candles, fair, vol, 0.6);
  const impulse = (d, moveR, extra = {}) => {
    const R = Rof(fair);
    return mk('impulse', d, clamp(moveR * rng.range(1.0, 1.8), 3, 28), fair + d * moveR * R, 1.1, 1.6, extra);
  };
  const leg = (target, extra = {}) => {
    const R = Rof(fair);
    const d = Math.sign(target - fair) || 1;
    return mk('leg', d, clamp((Math.abs(target - fair) / R) * rng.range(1.4, 2.5), 2, 30), target, 1.0, 1.0, extra);
  };
  const roundStep = (R) => { const raw = R * 8; const p = Math.pow(10, Math.floor(Math.log10(raw))); return raw / p >= 5 ? 5 * p : raw / p >= 2 ? 2 * p : p; };
  function pullback(d) {
    const R = Rof(fair);
    const imp = lastImpulse && lastImpulse.dir === d ? lastImpulse : { from: fair - d * 3 * R, to: fair, dir: d };
    const size = Math.max(Math.abs(imp.to - imp.from), 2 * R);
    const top = imp.to;
    const frac = rng.range(0.38, 0.62);
    const ideal = top - d * frac * size;
    let best = { price: ideal, score: 0.08, kind: 'fib' };
    const consider = (p, bonus, k, zone) => {
      const f = ((top - p) * d) / size;
      if (f < 0.22 || f > 0.85)
        return;
      const sc = Math.abs(f - frac) - bonus;
      if (sc < best.score)
        best = { price: p, score: sc, kind: k, zone };
    };
    for (const z of zones) {
      if (z.brokenT !== undefined)
        continue;
      const fresh = 0.2 - 0.06 * z.tests;
      if (d > 0 && z.kind === 'demand')
        consider(z.hi, fresh, 'zone', z);
      if (d < 0 && z.kind === 'supply')
        consider(z.lo, fresh, 'zone', z);
    }
    for (let i = swings.length - 1; i >= 0 && i >= swings.length - 8; i--) {
      const sw = swings[i];
      if ((d > 0 && sw.kind === 'H') || (d < 0 && sw.kind === 'L'))
        consider(sw.price, 0.12, 'flip');
    }
    if (hl.length >= 2 && hlDir === d) {
      const a = hl[hl.length - 2], b = hl[hl.length - 1];
      if ((b.price - a.price) * d > 0 && b.tick > a.tick) {
        const estEnd = tick + ((frac * size) / R) * 2.2 * ticksPerDrill;
        const v = a.price + ((b.price - a.price) * (estEnd - a.tick)) / (b.tick - a.tick);
        consider(v, 0.14, 'trendline');
      }
    }
    const st = roundStep(R);
    consider(Math.round(ideal / st) * st, 0.05, 'round');
    let target = best.price;
    let sweep = false;
    if (best.kind === 'zone' && best.zone) {
      const z = best.zone;
      z.tests++;
      const r = rng.next();
      if (r < 0.45)
        target = (d > 0 ? z.hi : z.lo) + d * rng.range(0, 0.15) * R;
      else if (r < 0.8 || !s.sweeps)
        target = (z.lo + z.hi) / 2;
      else {
        target = d > 0 ? z.lo - rng.range(0.1, 0.35) * R : z.hi + rng.range(0.1, 0.35) * R;
        sweep = true;
      }
    }
    else if (best.kind === 'flip' || best.kind === 'trendline') {
      target += rng.range(-0.2, 0.2) * R;
      if (s.sweeps && rng.chance(0.15)) {
        target -= d * rng.range(0.2, 0.5) * R;
        sweep = true;
      }
    }
    else {
      target += rng.range(-0.1, 0.1) * R;
    }
    const candles = clamp((Math.abs(target - fair) / R) * rng.range(1.6, 3.0), 3, 30);
    return mk('pullback', -d, candles, target, 0.85, 0.7, { sweep, trendDir: d, label: best.kind });
  }
  function trendStep(d) {
    if (lastKind === null)
      return base(rng.int(4, 9));
    if (lastKind === 'impulse' && lastDir === d)
      return pullback(d);
    if (lastKind === 'pullback' && rng.chance(0.2))
      return base(rng.int(3, 6), 0.5);
    return impulse(d, rng.range(4, 8.5));
  }
  function rangeStep() {
    const R = Rof(fair);
    if (!rangeB) {
      const hw = rng.range(3.5, 6) * R;
      const off = rng.range(-0.4, 0.4) * hw;
      rangeB = { lo: fair - hw + off, hi: fair + hw + off, t0: curT };
      return base(rng.int(3, 6));
    }
    if (lastKind === 'leg' && rng.chance(0.22))
      return base(rng.int(3, 7), 0.45);
    const mid = (rangeB.lo + rangeB.hi) / 2;
    const goUp = lastKind === 'leg' ? lastDir < 0 : fair < mid;
    if (rng.chance(0.15))
      return leg(mid + rng.range(-0.8, 0.8) * R + (goUp ? 1 : -1) * R);
    let target = goUp ? rangeB.hi - rng.range(0, 0.5) * R : rangeB.lo + rng.range(0, 0.5) * R;
    let sweep = false;
    if (s.sweeps && rng.chance(0.28)) {
      target = goUp ? rangeB.hi + rng.range(0.15, 0.6) * R : rangeB.lo - rng.range(0.15, 0.6) * R;
      sweep = true;
    }
    return leg(target, { sweep });
  }
  function breakoutStep() {
    const R = Rof(fair);
    const cNow = tick / ticksPerDrill;
    if (stage === 'start' || stage === 'range') {
      if (!rangeB) {
        stage = 'range';
        return rangeStep();
      }
      if (cNow < eventDrill - 24) {
        stage = 'range';
        if (fakeout && cNow >= eventDrill - 40) {
          fakeout = false;
          const target = breakDir > 0 ? rangeB.lo - rng.range(0.6, 1.2) * R : rangeB.hi + rng.range(0.6, 1.2) * R;
          events.push({ t: curT, label: 'Fakeout' });
          return leg(target, { sweep: true });
        }
        return rangeStep();
      }
      stage = 'coil';
      const edge = breakDir > 0 ? rangeB.hi : rangeB.lo;
      return leg(edge - breakDir * rng.range(0.3, 0.8) * R);
    }
    if (stage === 'coil') {
      stage = 'squeeze';
      return base(rng.int(4, 8), 0.35);
    }
    if (stage === 'squeeze') {
      stage = 'broke';
      if (rangeB)
        rangeB.t1 = curT;
      events.push({ t: curT, label: 'Breakout' });
      return impulse(breakDir, rng.range(5, 9), { vol: 1.25, volu: 2.2 });
    }
    if (stage === 'broke') {
      stage = 'trend';
      const edge = breakDir > 0 ? rangeB.hi : rangeB.lo;
      const target = edge + breakDir * rng.range(-0.2, 0.35) * R;
      return mk('pullback', -breakDir, clamp((Math.abs(target - fair) / R) * rng.range(1.6, 2.8), 3, 25), target, 0.85, 0.7, { trendDir: breakDir, label: 'retest' });
    }
    return trendStep(breakDir);
  }
  function reversalStep() {
    const R = Rof(fair);
    const cNow = tick / ticksPerDrill;
    if (stage === 'start' || stage === 'trend1') {
      stage = 'trend1';
      if (cNow >= eventDrill - 22 && lastKind === 'pullback') {
        stage = 'final';
        const ext = [...swings].reverse().find(w => w.kind === (revDir > 0 ? 'H' : 'L'));
        let target = (ext ? ext.price : fair) + revDir * rng.range(-1.4, 0.3) * R;
        if ((target - fair) * revDir < 1.2 * R)
          target = fair + revDir * 1.2 * R;
        return mk('impulse', revDir, clamp((Math.abs(target - fair) / R) * rng.range(1.3, 2.2), 3, 20), target, 1.0, 0.9, { sweep: s.sweeps && rng.chance(0.4) });
      }
      return trendStep(revDir);
    }
    if (stage === 'final') {
      stage = 'choch';
      const lastL = [...swings].reverse().find(w => w.kind === (revDir > 0 ? 'L' : 'H'));
      const target = (lastL ? lastL.price : fair - revDir * 3 * R) - revDir * rng.range(1.5, 3) * R;
      events.push({ t: curT, label: 'Change of character' });
      return mk('impulse', -revDir, clamp((Math.abs(target - fair) / R) * rng.range(1.0, 1.7), 3, 24), target, 1.2, 1.8);
    }
    if (stage === 'choch') {
      stage = 'trend2';
      return pullback(-revDir);
    }
    return trendStep(-revDir);
  }
  function choppyStep() {
    const R = Rof(fair);
    const r = rng.next();
    if (r < 0.25)
      return base(rng.int(2, 5), 0.7);
    const d = rng.chance(0.5) ? 1 : -1;
    if (r < 0.6)
      return leg(fair + d * rng.range(1.5, 4) * R);
    return impulse(d, rng.range(2.5, 5));
  }
  function plan() {
    let ph;
    switch (regime) {
      case 'trendUp':
        ph = trendStep(1);
        break;
      case 'trendDown':
        ph = trendStep(-1);
        break;
      case 'range':
        ph = rangeStep();
        break;
      case 'breakout':
        ph = breakoutStep();
        break;
      case 'reversal':
        ph = reversalStep();
        break;
      default: ph = choppyStep();
    }
    lastKind = ph.kind;
    lastDir = ph.dir;
    return ph;
  }
  function onTransition(prev, next, r) {
    const R = Rof(fair);
    if (prev.kind === 'impulse')
      lastImpulse = { from: prev.startPrice, to: prev.dir > 0 ? r.max : r.min, dir: prev.dir };
    if (prev.dir !== 0 && next.dir !== prev.dir) {
      const isHigh = prev.dir > 0;
      swings.push({ t: isHigh ? r.maxT : r.minT, price: isHigh ? r.max : r.min, kind: isHigh ? 'H' : 'L' });
      if (prev.sweep)
        events.push({ t: isHigh ? r.maxT : r.minT, label: 'Liquidity sweep' });
      if (next.kind === 'impulse' || next.kind === 'leg') {
        const h = 0.45 * R;
        zones.push(isHigh
          ? { id: ++zoneId, kind: 'supply', lo: r.max - h, hi: r.max, t0: r.maxT, tests: 0 }
          : { id: ++zoneId, kind: 'demand', lo: r.min, hi: r.min + h, t0: r.minT, tests: 0 });
      }
    }
    if (prev.kind === 'base' && next.dir !== 0 && (next.kind === 'impulse' || next.kind === 'leg')) {
      let lo = r.min, hi = r.max;
      if (hi - lo < 0.25 * R) {
        const m = (hi + lo) / 2;
        lo = m - 0.125 * R;
        hi = m + 0.125 * R;
      }
      zones.push({ id: ++zoneId, kind: next.dir > 0 ? 'demand' : 'supply', lo, hi, t0: Math.min(r.minT, r.maxT), tests: 0 });
    }
    if (prev.kind === 'pullback' && prev.trendDir) {
      const d = prev.trendDir;
      if (hlDir !== d) {
        hl = [];
        hlDir = d;
      }
      hl.push(d > 0 ? { tick: r.minTick, t: r.minT, price: r.min } : { tick: r.maxTick, t: r.maxT, price: r.max });
      if (hl.length >= 2) {
        const a = hl[hl.length - 2], b = hl[hl.length - 1];
        if ((b.price - a.price) * d > 0) {
          const line = { t1: a.t, p1: a.price, t2: b.t, p2: b.price, dir: d };
          const lastLine = trendlines[trendlines.length - 1];
          if (lastLine && lastLine.dir === d && hl.length > 2)
            trendlines[trendlines.length - 1] = line;
          else
            trendlines.push(line);
        }
      }
    }
    if (prev.sweep)
      next.fastUntil = next.start + 0.3 * ticksPerDrill;
  }
  /* ---- main simulation loop ---- */
  const bars = new Array(nBars);
  let m2 = 1;
  let prevDayKey = NaN;
  let dayRef = fair;
  let lastClose = fair;
  const df = market.tailDf;
  const pNews = (regime === 'choppy' ? 1 / 40 : 1 / 140) / barsPerDrill;
  const barMinutes = baseTF === 'D1' ? mpd : Math.min(TF_MIN[baseTF], mpd);
  let phase = plan();
  let rz = { min: fair, max: fair, minT: times[0], maxT: times[0], minTick: 0, maxTick: 0 };
  for (let i = 0; i < nBars; i++) {
    const t = times[i];
    curT = t;
    const sessMult = mults[i] || 1;
    const dayKey = Math.floor((t + tz * 60000) / 86400000);
    if (i > 0 && dayKey !== prevDayKey) {
      const gapDays = dayKey - prevDayKey;
      if (s.gaps && market.gapFactor > 0 && (!TWENTY_FOUR_H[kind] || gapDays >= 2)) {
        fair += rng.normal() * fair * sigDaily * 0.45 * market.gapFactor * volMult * (s.clustering ? Math.sqrt(m2) : 1);
      }
      dayRef = lastClose;
    }
    prevDayKey = dayKey;
    const gm = s.clustering ? Math.sqrt(m2) : 1;
    const newsAt = s.news && rng.chance(pNews) ? rng.int(1, TICKS - 2) : -1;
    const barOpen = fair;
    let o = roundTick(fair), h = o, l = o, c = o;
    for (let k = 0; k < TICKS; k++) {
      if (tick >= phase.end) {
        const prev = phase;
        const next = plan();
        onTransition(prev, next, rz);
        phase = next;
        rz = { min: fair, max: fair, minT: t, maxT: t, minTick: tick, maxTick: tick };
      }
      if (k === newsAt) {
        const R = Rof(fair);
        const size = (rng.chance(0.5) ? 1 : -1) * rng.range(2.5, 6) * R;
        fair += size;
        m2 = Math.min(9, m2 + 4);
        events.push({ t, label: 'News shock' });
        if (rng.chance(0.5)) {
          phase.target += size;
          phase.center += size;
        }
      }
      const remaining = Math.max(1, phase.end - tick);
      let drift;
      if (phase.kind === 'base')
        drift = (phase.center - fair) / (ticksPerDrill * 0.9);
      else {
        drift = (phase.target - fair) / remaining;
        if (phase.fastUntil && tick < phase.fastUntil)
          drift *= 4;
      }
      const sd = (fair * sigBar * volMult * gm * sessMult * phase.vol) / Math.sqrt(TICKS);
      fair += drift + sd * rng.studentT(df);
      if (market.dailyLimit)
        fair = clamp(fair, dayRef * (1 - market.dailyLimit), dayRef * (1 + market.dailyLimit));
      fair = Math.max(fair, market.tick * 20);
      const p = roundTick(fair);
      if (p > h)
        h = p;
      if (p < l)
        l = p;
      c = p;
      if (fair > rz.max) {
        rz.max = fair;
        rz.maxT = t;
        rz.maxTick = tick;
      }
      if (fair < rz.min) {
        rz.min = fair;
        rz.minT = t;
        rz.minTick = tick;
      }
      tick++;
    }
    const denom = barOpen * sigBar * volMult * sessMult + 1e-12;
    const z = (c - barOpen) / denom;
    let v = Math.round(market.baseVolume * (barMinutes / 5) * Math.pow(sessMult, 1.3) * phase.volu * (1 + 0.8 * Math.abs(z)) * Math.exp(0.35 * rng.normal()) * (newsAt >= 0 ? 4 : 1));
    if (market.illiquidity > 0 && baseTF !== 'D1' && newsAt < 0 && rng.chance(market.illiquidity * (sessMult < 1 ? 1.3 : 0.7))) {
      o = h = l = c = roundTick(lastClose);
      v = 0;
    }
    bars[i] = { t, o, h, l, c, v };
    lastClose = c;
    m2 = clamp(0.02 + 0.08 * Math.min(z * z, 16) + 0.9 * m2, 0.2, 9);
    // zone rules: break + role reversal
    const R = Rof(c);
    for (let zi = 0, zn = zones.length; zi < zn; zi++) {
      const zz = zones[zi];
      if (zz.brokenT !== undefined)
        continue;
      const broke = zz.kind === 'demand' ? c < zz.lo - 0.25 * R : c > zz.hi + 0.25 * R;
      if (broke) {
        zz.brokenT = t;
        if (zz.tests >= 1 || rng.chance(0.5))
          zones.push({ id: ++zoneId, kind: zz.kind === 'demand' ? 'supply' : 'demand', lo: zz.lo, hi: zz.hi, t0: t, tests: 0, flipped: true });
      }
    }
  }
  /* ---- choose the cut point ---- */
  const F = s.future;
  const lo = Math.max(s.visible, D - F - 30), hi = D - F;
  let cut = rng.int(lo, hi);
  if (s.cutMode === 'keyLevel') {
    const cands = [];
    for (let cI = lo; cI <= hi; cI++) {
      const b = bars[drillEnds[cI - 1] - 1];
      const R = Rof(b.c);
      for (const z of zones) {
        if (z.t0 >= b.t || (z.brokenT !== undefined && z.brokenT <= b.t))
          continue;
        const dist = b.c < z.lo ? z.lo - b.c : b.c > z.hi ? b.c - z.hi : 0;
        if (dist < 0.6 * R) {
          cands.push(cI);
          break;
        }
      }
    }
    if (cands.length)
      cut = rng.pick(cands);
  }
  const cutBase = drillEnds[cut - 1];
  const endBase = drillEnds[cut + F - 1];
  const baseOut = bars.slice(0, endBase);
  const endT = baseOut[baseOut.length - 1].t;
  const viewTFs = [];
  for (const tf of TF_LIST.slice(TF_LIST.indexOf(baseTF))) {
    if (aggregate(baseOut, cutBase, tf, baseTF, tz).length >= 12)
      viewTFs.push(tf);
  }
  const map = {
    regime, regimeLabel: REGIMES.find(r => r.id === regime).label, direction,
    zones: zones.filter(z => z.t0 <= endT),
    swings: swings.filter(w => w.t <= endT),
    trendlines: trendlines.filter(l => l.t1 <= endT),
    range: rangeB, events: events.filter(e => e.t <= endT),
  };
  return {
    settings: s, market, baseTF, drillTF, tz, base: baseOut, drillEnds: drillEnds.slice(0, cut + F),
    cutDrill: cut, cutBase, endBase, R: Rof(bars[cutBase - 1].c), map, viewTFs,
  };
}
export function evalBias(sim) {
  const c0 = sim.base[sim.cutBase - 1].c;
  const c1 = sim.base[sim.endBase - 1].c;
  const moveR = (c1 - c0) / sim.R;
  const threshold = 0.4 * Math.sqrt(sim.settings.future);
  return { truth: moveR > threshold ? 'bullish' : moveR < -threshold ? 'bearish' : 'range', moveR, threshold };
}
export function validatePlan(p) {
  if (!isFinite(p.entry) || !isFinite(p.sl))
    return 'Set an entry and a stop loss';
  if ((p.entry - p.sl) * p.side <= 0)
    return p.side > 0 ? 'Stop must be below entry for a buy' : 'Stop must be above entry for a sell';
  if (p.tp != null && (p.tp - p.entry) * p.side <= 0)
    return p.side > 0 ? 'Target must be above entry for a buy' : 'Target must be below entry for a sell';
  return null;
}
/**
 * Fixed-fractional position size: money at risk ÷ stop distance, rounded down to the
 * market's trading step. The account is in the market's quote currency (market.ccy).
 * Returns null when the inputs can't make a size.
 */
export function positionSize(market, { account, riskPct, entry, sl }) {
  const stop = Math.abs(entry - sl);
  if (!(account > 0) || !(riskPct > 0) || !(stop > 0) || !isFinite(entry)) return null;
  const riskMoney = account * (riskPct / 100);
  const step = market.unitStep || 1;
  const units = Math.floor(riskMoney / stop / step + 1e-9) * step;
  const clean = Number(units.toFixed(6));
  return {
    riskMoney,
    units: clean,
    lots: market.lot ? clean / market.lot : null,
    notional: clean * entry,
    /** What is really at risk after rounding down (always ≤ riskMoney). */
    actualRisk: clean * stop,
    tooSmall: clean <= 0,
  };
}
/** Walks revealed base bars after the cut. Conservative: if SL and TP sit inside one bar, SL counts. */
export function evalTrade(sim, p, upto, closeAt) {
  const risk = Math.abs(p.entry - p.sl);
  const st = { status: p.type === 'market' ? 'open' : 'pending', r: 0, mfeR: 0, maeR: 0 };
  const cutBar = sim.base[sim.cutBase - 1];
  if (p.type === 'market') {
    st.fillPrice = p.entry;
    st.fillT = cutBar.t;
  }
  let prevC = cutBar.c;
  const end = Math.min(upto, sim.endBase, closeAt ?? Infinity);
  for (let i = sim.cutBase; i < end; i++) {
    const b = sim.base[i];
    if (st.status === 'pending') {
      if (b.l <= p.entry && p.entry <= b.h) {
        st.status = 'open';
        st.fillPrice = p.entry;
        st.fillT = b.t;
      }
      else if ((prevC - p.entry) * (b.o - p.entry) < 0) {
        st.status = 'open';
        st.fillPrice = b.o;
        st.fillT = b.t;
        st.note = 'Filled at the open after a gap';
      }
    }
    if (st.status === 'open') {
      const fp = st.fillPrice;
      const fav = p.side > 0 ? b.h - fp : fp - b.l;
      const adv = p.side > 0 ? fp - b.l : b.h - fp;
      st.mfeR = Math.max(st.mfeR, fav / risk);
      st.maeR = Math.max(st.maeR, adv / risk);
      const slHit = p.side > 0 ? b.l <= p.sl : b.h >= p.sl;
      const tpHit = p.tp != null && (p.side > 0 ? b.h >= p.tp : b.l <= p.tp);
      if (slHit) {
        st.status = 'sl';
        st.exitT = b.t;
        st.exitPrice = p.side > 0 ? Math.min(p.sl, b.o) : Math.max(p.sl, b.o);
        if (st.exitPrice !== p.sl)
          st.note = 'Stop slipped — price gapped through it';
        else if (tpHit)
          st.note = 'Stop and target were both inside one bar — counted as a loss (conservative)';
      }
      else if (tpHit) {
        st.status = 'tp';
        st.exitT = b.t;
        st.exitPrice = p.side > 0 ? Math.max(p.tp, b.o) : Math.min(p.tp, b.o);
      }
      if (st.status === 'sl' || st.status === 'tp') {
        st.r = ((st.exitPrice - fp) * p.side) / risk;
        return st;
      }
      st.r = ((b.c - fp) * p.side) / risk;
    }
    prevC = b.c;
  }
  if (closeAt != null && end >= closeAt) {
    if (st.status === 'open') {
      const b = sim.base[end - 1];
      st.status = 'closed';
      st.exitT = b.t;
      st.exitPrice = b.c;
      st.r = ((b.c - st.fillPrice) * p.side) / risk;
    }
    else if (st.status === 'pending')
      st.status = 'expired';
  }
  if (st.status === 'pending' && end >= sim.endBase)
    st.status = 'expired';
  return st;
}
