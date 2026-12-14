export const sma = (vals, n) =>
  vals.map((_, i) => (i < n - 1 ? null : vals.slice(i - n + 1, i + 1).reduce((a, b) => a + b, 0) / n));

export const ema = (vals, n) => {
  const k = 2 / (n + 1);
  const out = [];
  vals.forEach((v, i) => out.push(i === 0 ? v : v * k + out[i - 1] * (1 - k)));
  return out;
};

export const rsi = (vals, n = 14) => {
  const out = Array(vals.length).fill(null);
  if (vals.length <= n) return out;
  let gain = 0, loss = 0;
  for (let i = 1; i <= n; i++) {
    const d = vals[i] - vals[i - 1];
    if (d >= 0) gain += d; else loss -= d;
  }
  gain /= n; loss /= n;
  out[n] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  for (let i = n + 1; i < vals.length; i++) {
    const d = vals[i] - vals[i - 1];
    gain = (gain * (n - 1) + Math.max(d, 0)) / n;
    loss = (loss * (n - 1) + Math.max(-d, 0)) / n;
    out[i] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  }
  return out;
};

export const macd = (vals, f = 12, s = 26, sig = 9) => {
  const ef = ema(vals, f), es = ema(vals, s);
  const line = vals.map((_, i) => ef[i] - es[i]);
  const signal = ema(line, sig);
  return line.map((m, i) => ({ macd: m, signal: signal[i], hist: m - signal[i] }));
};

export const stdev = (vals) => {
  const m = vals.reduce((a, b) => a + b, 0) / vals.length;
  return Math.sqrt(vals.reduce((a, b) => a + (b - m) ** 2, 0) / vals.length);
};

export const bollinger = (vals, n = 20, k = 2) =>
  vals.map((_, i) => {
    if (i < n - 1) return { mid: null, upper: null, lower: null };
    const w = vals.slice(i - n + 1, i + 1);
    const m = w.reduce((a, b) => a + b, 0) / n;
    const sd = stdev(w);
    return { mid: m, upper: m + k * sd, lower: m - k * sd };
  });

export const atr = (candles, n = 14) => {
  const tr = candles.map((c, i) =>
    i === 0 ? c.high - c.low : Math.max(c.high - c.low, Math.abs(c.high - candles[i - 1].close), Math.abs(c.low - candles[i - 1].close))
  );
  return sma(tr, n);
};

export const returns = (vals) => vals.slice(1).map((v, i) => (v - vals[i]) / vals[i]);

export const maxDrawdown = (equity) => {
  let peak = -Infinity, mdd = 0;
  for (const v of equity) {
    peak = Math.max(peak, v);
    if (peak > 0) mdd = Math.max(mdd, (peak - v) / peak);
  }
  return mdd * 100;
};

/** Simple swing-based supply/demand zone detection on daily candles. */
export const detectZones = (candles, lookback = 3) => {
  const zones = [];
  for (let i = lookback; i < candles.length - lookback; i++) {
    const c = candles[i];
    const win = candles.slice(i - lookback, i + lookback + 1);
    if (win.every((w) => w.low >= c.low)) zones.push({ type: 'demand', price_low: c.low, price_high: Math.max(c.open, c.close), date: c.date });
    if (win.every((w) => w.high <= c.high)) zones.push({ type: 'supply', price_low: Math.min(c.open, c.close), price_high: c.high, date: c.date });
  }
  return zones.slice(-6);
};
