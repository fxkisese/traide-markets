/**
 * Technical indicators for the analysis chart, computed the way TradingView's built-in ones are
 * (same smoothing and seeding), so values match what traders see there.
 *
 * Inputs are oldest first. Value arrays may start with nulls (an indicator of an indicator); every
 * output has the input's length, with null where there is not enough data yet.
 * Candles: { open, high, low, close, volume }.
 */

const ok = (v) => v != null && Number.isFinite(v);
const first = (src) => { const i = src.findIndex(ok); return i < 0 ? src.length : i; };
const nulls = (n) => new Array(n).fill(null);

// ---- sources ------------------------------------------------------------------------
export const closes = (c) => c.map((b) => b.close);
export const highs = (c) => c.map((b) => b.high);
export const lows = (c) => c.map((b) => b.low);
export const hl2 = (c) => c.map((b) => (b.high + b.low) / 2);
export const hlc3 = (c) => c.map((b) => (b.high + b.low + b.close) / 3);
export const ohlc4 = (c) => c.map((b) => (b.open + b.high + b.low + b.close) / 4);
const SOURCE = { close: closes, open: (c) => c.map((b) => b.open), high: highs, low: lows, hl2, hlc3, ohlc4 };
/** A price source by name (close, open, high, low, hl2, hlc3, ohlc4). */
export const source = (candles, name = 'close') => (SOURCE[name] || closes)(candles);

// ---- moving averages ------------------------------------------------------------------
export function sma(src, n) {
  const out = nulls(src.length);
  const s = first(src);
  let sum = 0;
  for (let i = s; i < src.length; i++) {
    sum += src[i];
    if (i - s >= n) sum -= src[i - n];
    if (i - s >= n - 1) out[i] = sum / n;
  }
  return out;
}

/** Exponential average with smoothing alpha, seeded with the simple average of the first n values (TradingView's way). */
function smoothed(src, n, alpha) {
  const out = nulls(src.length);
  const s = first(src);
  if (src.length - s < n) return out;
  let v = 0;
  for (let i = s; i < s + n; i++) v += src[i];
  v /= n;
  out[s + n - 1] = v;
  for (let i = s + n; i < src.length; i++) {
    if (ok(src[i])) v = alpha * src[i] + (1 - alpha) * v;
    out[i] = v;
  }
  return out;
}
export const ema = (src, n) => smoothed(src, n, 2 / (n + 1));
/** Wilder's moving average (RSI, ATR, ADX). */
export const rma = (src, n) => smoothed(src, n, 1 / n);

export function wma(src, n) {
  const out = nulls(src.length);
  const s = first(src);
  const denom = (n * (n + 1)) / 2;
  for (let i = s + n - 1; i < src.length; i++) {
    let sum = 0;
    for (let k = 0; k < n; k++) sum += src[i - k] * (n - k);
    out[i] = sum / denom;
  }
  return out;
}

/** Hull moving average (lengths truncated to whole bars, as TradingView does). */
export function hma(src, n) {
  const half = wma(src, Math.max(1, Math.floor(n / 2)));
  const full = wma(src, n);
  const diff = half.map((h, i) => (ok(h) && ok(full[i]) ? 2 * h - full[i] : null));
  return wma(diff, Math.max(1, Math.floor(Math.sqrt(n))));
}

/** Volume-weighted moving average. */
export function vwma(candles, src, n) {
  const pv = src.map((v, i) => v * (candles[i].volume || 0));
  const vol = candles.map((b) => b.volume || 0);
  const a = sma(pv, n);
  const b = sma(vol, n);
  return a.map((v, i) => (ok(v) && b[i] ? v / b[i] : null));
}

export const MOVING_AVERAGES = { sma, ema, wma, hma, rma };

// ---- windows --------------------------------------------------------------------------
export function highest(src, n) {
  const out = nulls(src.length);
  for (let i = n - 1; i < src.length; i++) {
    let m = -Infinity;
    for (let k = i - n + 1; k <= i; k++) if (src[k] > m) m = src[k];
    out[i] = m;
  }
  return out;
}
export function lowest(src, n) {
  const out = nulls(src.length);
  for (let i = n - 1; i < src.length; i++) {
    let m = Infinity;
    for (let k = i - n + 1; k <= i; k++) if (src[k] < m) m = src[k];
    out[i] = m;
  }
  return out;
}
/** Population standard deviation over n values (TradingView's ta.stdev). */
export function stdev(src, n) {
  const mean = sma(src, n);
  return mean.map((m, i) => {
    if (!ok(m)) return null;
    let s = 0;
    for (let k = i - n + 1; k <= i; k++) s += (src[k] - m) ** 2;
    return Math.sqrt(s / n);
  });
}
const sumOf = (src, n) => sma(src, n).map((v) => (ok(v) ? v * n : null));
const change = (src, n = 1) => src.map((v, i) => (i >= n && ok(v) && ok(src[i - n]) ? v - src[i - n] : null));

// ---- bands and channels ---------------------------------------------------------------
export function bollinger(src, n = 20, mult = 2) {
  const mid = sma(src, n);
  const dev = stdev(src, n);
  return {
    mid, upper: mid.map((m, i) => (ok(m) ? m + mult * dev[i] : null)), lower: mid.map((m, i) => (ok(m) ? m - mult * dev[i] : null)),
  };
}

export function trueRange(candles) {
  return candles.map((b, i) => {
    if (i === 0) return b.high - b.low;
    const pc = candles[i - 1].close;
    return Math.max(b.high - b.low, Math.abs(b.high - pc), Math.abs(b.low - pc));
  });
}
export const atr = (candles, n = 14) => rma(trueRange(candles), n);

/** Keltner channels: EMA of the source, ± mult × ATR. */
export function keltner(candles, n = 20, mult = 2, atrLength = 10) {
  const mid = ema(closes(candles), n);
  const range = atr(candles, atrLength);
  return {
    mid, upper: mid.map((m, i) => (ok(m) && ok(range[i]) ? m + mult * range[i] : null)), lower: mid.map((m, i) => (ok(m) && ok(range[i]) ? m - mult * range[i] : null)),
  };
}

export function donchian(candles, n = 20) {
  const upper = highest(highs(candles), n);
  const lower = lowest(lows(candles), n);
  return { upper, lower, mid: upper.map((u, i) => (ok(u) ? (u + lower[i]) / 2 : null)) };
}

/**
 * Ichimoku cloud. The leading spans are drawn `displacement - 1` bars ahead and the lagging span as
 * far behind (TradingView's offsets), so spanA / spanB are longer than the input by that many bars.
 */
export function ichimoku(candles, conversion = 9, base = 26, spanBLength = 52, displacement = 26) {
  const mid = (n) => donchian(candles, n).mid;
  const tenkan = mid(conversion);
  const kijun = mid(base);
  const b = mid(spanBLength);
  const shift = displacement - 1;
  const n = candles.length;
  const spanA = nulls(n + shift);
  const spanB = nulls(n + shift);
  for (let i = 0; i < n; i++) {
    if (ok(tenkan[i]) && ok(kijun[i])) spanA[i + shift] = (tenkan[i] + kijun[i]) / 2;
    if (ok(b[i])) spanB[i + shift] = b[i];
  }
  const chikou = nulls(n);
  for (let i = shift; i < n; i++) chikou[i - shift] = candles[i].close;
  return { tenkan, kijun, spanA, spanB, chikou };
}

/** Parabolic SAR (TradingView's ta.sar). Returns { value, up } per bar (up: the dots are below price). */
export function psar(candles, start = 0.02, inc = 0.02, max = 0.2) {
  const out = nulls(candles.length);
  if (candles.length < 2) return out;
  let result; let maxMin; let accel; let below;
  for (let i = 1; i < candles.length; i++) {
    const b = candles[i];
    let firstBar = false;
    if (i === 1) {
      if (b.close > candles[0].close) { below = true; maxMin = b.high; result = candles[0].low; } else { below = false; maxMin = b.low; result = candles[0].high; }
      firstBar = true;
      accel = start;
    }
    result += accel * (maxMin - result);
    if (below) {
      if (result > b.low) { firstBar = true; below = false; result = Math.max(b.high, maxMin); maxMin = b.low; accel = start; }
    } else if (result < b.high) { firstBar = true; below = true; result = Math.min(b.low, maxMin); maxMin = b.high; accel = start; }
    if (!firstBar) {
      if (below) { if (b.high > maxMin) { maxMin = b.high; accel = Math.min(accel + inc, max); } }
      else if (b.low < maxMin) { maxMin = b.low; accel = Math.min(accel + inc, max); }
    }
    if (below) { result = Math.min(result, candles[i - 1].low); if (i > 1) result = Math.min(result, candles[i - 2].low); }
    else { result = Math.max(result, candles[i - 1].high); if (i > 1) result = Math.max(result, candles[i - 2].high); }
    out[i] = { value: result, up: below };
  }
  return out;
}

/** Supertrend (TradingView's ta.supertrend). Returns { value, up } per bar (up: an uptrend, the line is below price). */
export function supertrend(candles, atrPeriod = 10, factor = 3) {
  const range = atr(candles, atrPeriod);
  const mid = hl2(candles);
  const out = nulls(candles.length);
  let prevUpper = null; let prevLower = null; let prevST = null;
  for (let i = 0; i < candles.length; i++) {
    if (!ok(range[i])) continue;
    let upper = mid[i] + factor * range[i];
    let lower = mid[i] - factor * range[i];
    const pc = i > 0 ? candles[i - 1].close : null;
    const pl = prevLower ?? 0;
    const pu = prevUpper ?? 0;
    lower = lower > pl || (pc != null && pc < pl) ? lower : pl;
    upper = upper < pu || (pc != null && pc > pu) ? upper : pu;
    let dir;
    if (prevST == null) dir = 1;
    else if (prevST === pu) dir = candles[i].close > upper ? -1 : 1;
    else dir = candles[i].close < lower ? 1 : -1;
    const st = dir === -1 ? lower : upper;
    out[i] = { value: st, up: dir === -1 };
    prevUpper = upper; prevLower = lower; prevST = st;
  }
  return out;
}

/** VWAP that starts again at each new session (key(i) changes), weighted by volume; equal weights where there is no volume. */
export function vwap(candles, key) {
  const out = nulls(candles.length);
  const hasVolume = candles.some((b) => b.volume > 0);
  let k = null; let pv = 0; let vol = 0;
  for (let i = 0; i < candles.length; i++) {
    const b = candles[i];
    const kk = key(i);
    if (kk !== k) { k = kk; pv = 0; vol = 0; }
    const w = hasVolume ? b.volume || 0 : 1;
    pv += ((b.high + b.low + b.close) / 3) * w;
    vol += w;
    out[i] = vol ? pv / vol : null;
  }
  return out;
}

// ---- oscillators ----------------------------------------------------------------------
export function rsi(src, n = 14) {
  const ch = change(src);
  const gain = rma(ch.map((v) => (ok(v) ? Math.max(v, 0) : null)), n);
  const loss = rma(ch.map((v) => (ok(v) ? Math.max(-v, 0) : null)), n);
  return gain.map((g, i) => {
    const l = loss[i];
    if (!ok(g) || !ok(l)) return null;
    if (l === 0) return 100;
    if (g === 0) return 0;
    return 100 - 100 / (1 + g / l);
  });
}

export function macd(src, fast = 12, slow = 26, signal = 9) {
  const f = ema(src, fast);
  const s = ema(src, slow);
  const line = f.map((v, i) => (ok(v) && ok(s[i]) ? v - s[i] : null));
  const sig = ema(line, signal);
  return { macd: line, signal: sig, hist: line.map((v, i) => (ok(v) && ok(sig[i]) ? v - sig[i] : null)) };
}

function stochOf(close, high, low, n) {
  const hh = highest(high, n);
  const ll = lowest(low, n);
  return close.map((c, i) => (ok(c) && ok(hh[i]) && ok(ll[i]) ? (hh[i] === ll[i] ? 0 : (100 * (c - ll[i])) / (hh[i] - ll[i])) : null));
}

/** Stochastic: %K length, %K smoothing, %D smoothing (TradingView's defaults 14, 1, 3). */
export function stochastic(candles, kLength = 14, kSmooth = 1, dSmooth = 3) {
  const k = sma(stochOf(closes(candles), highs(candles), lows(candles), kLength), kSmooth);
  return { k, d: sma(k, dSmooth) };
}

export function stochRsi(src, rsiLength = 14, stochLength = 14, kSmooth = 3, dSmooth = 3) {
  const r = rsi(src, rsiLength);
  // highest/lowest over a series that starts with nulls: only once a full window of values exists
  const s = first(r);
  const tail = r.slice(s);
  const raw = [...nulls(s), ...stochOf(tail, tail, tail, stochLength)];
  const k = sma(raw, kSmooth);
  return { k, d: sma(k, dSmooth) };
}

/** Commodity Channel Index. */
export function cci(candles, n = 20) {
  const src = hlc3(candles);
  const ma = sma(src, n);
  return ma.map((m, i) => {
    if (!ok(m)) return null;
    let dev = 0;
    for (let k = i - n + 1; k <= i; k++) dev += Math.abs(src[k] - m);
    dev /= n;
    return dev ? (src[i] - m) / (0.015 * dev) : 0;
  });
}

/** Directional movement: +DI, −DI and ADX (TradingView's "ADX and DI"). */
export function dmi(candles, diLength = 14, adxSmoothing = 14) {
  const plusDM = nulls(candles.length);
  const minusDM = nulls(candles.length);
  for (let i = 1; i < candles.length; i++) {
    const up = candles[i].high - candles[i - 1].high;
    const down = candles[i - 1].low - candles[i].low;
    plusDM[i] = up > down && up > 0 ? up : 0;
    minusDM[i] = down > up && down > 0 ? down : 0;
  }
  const tr = rma(trueRange(candles).map((v, i) => (i === 0 ? null : v)), diLength);
  const p = rma(plusDM, diLength);
  const m = rma(minusDM, diLength);
  const plus = p.map((v, i) => (ok(v) && tr[i] ? (100 * v) / tr[i] : null));
  const minus = m.map((v, i) => (ok(v) && tr[i] ? (100 * v) / tr[i] : null));
  const dx = plus.map((v, i) => (ok(v) && ok(minus[i]) ? Math.abs(v - minus[i]) / (v + minus[i] || 1) : null));
  return { plus, minus, adx: rma(dx, adxSmoothing).map((v) => (ok(v) ? 100 * v : null)) };
}

export function williamsR(candles, n = 14) {
  const hh = highest(highs(candles), n);
  const ll = lowest(lows(candles), n);
  return candles.map((b, i) => (ok(hh[i]) ? (hh[i] === ll[i] ? 0 : (100 * (b.close - hh[i])) / (hh[i] - ll[i])) : null));
}

export function obv(candles) {
  let v = 0;
  return candles.map((b, i) => {
    if (i > 0) v += Math.sign(b.close - candles[i - 1].close) * (b.volume || 0);
    return v;
  });
}

/** Money Flow Index. */
export function mfi(candles, n = 14) {
  const src = hlc3(candles);
  const up = src.map((v, i) => (i > 0 && v > src[i - 1] ? v * (candles[i].volume || 0) : 0));
  const down = src.map((v, i) => (i > 0 && v < src[i - 1] ? v * (candles[i].volume || 0) : 0));
  const u = sumOf(up, n);
  const d = sumOf(down, n);
  return u.map((x, i) => (!ok(x) || i < n ? null : d[i] === 0 ? 100 : 100 - 100 / (1 + x / d[i])));
}

/** Chaikin Money Flow. */
export function cmf(candles, n = 20) {
  const mfv = candles.map((b) => (b.high === b.low ? 0 : (((b.close - b.low) - (b.high - b.close)) / (b.high - b.low)) * (b.volume || 0)));
  const a = sumOf(mfv, n);
  const v = sumOf(candles.map((b) => b.volume || 0), n);
  return a.map((x, i) => (ok(x) && v[i] ? x / v[i] : null));
}

export const momentum = (src, n = 10) => change(src, n);
export const roc = (src, n = 9) => src.map((v, i) => (i >= n && ok(v) && src[i - n] ? (100 * (v - src[i - n])) / src[i - n] : null));

/** Awesome Oscillator. */
export function ao(candles) {
  const m = hl2(candles);
  const fast = sma(m, 5);
  const slow = sma(m, 34);
  return fast.map((v, i) => (ok(v) && ok(slow[i]) ? v - slow[i] : null));
}
