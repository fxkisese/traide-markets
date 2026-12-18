/* Indicators + "honest" auto-analysis. Everything here only sees the
 * candles on screen (never the hidden future or the engine's map).
 * Candles are { t, o, h, l, c, v }; a Series is an array of numbers or null. */
export function sma(v, n) {
  const out = new Array(v.length).fill(null);
  let sum = 0;
  for (let i = 0; i < v.length; i++) {
    sum += v[i];
    if (i >= n)
      sum -= v[i - n];
    if (i >= n - 1)
      out[i] = sum / n;
  }
  return out;
}
export function ema(v, n) {
  const out = new Array(v.length).fill(null);
  const k = 2 / (n + 1);
  let e = 0;
  for (let i = 0; i < v.length; i++) {
    if (i < n - 1) {
      e += v[i];
      continue;
    }
    if (i === n - 1) {
      e = (e + v[i]) / n;
      out[i] = e;
      continue;
    }
    e = v[i] * k + e * (1 - k);
    out[i] = e;
  }
  return out;
}
export function bollinger(v, n = 20, k = 2) {
  const mid = sma(v, n);
  const up = new Array(v.length).fill(null), lo = new Array(v.length).fill(null);
  for (let i = n - 1; i < v.length; i++) {
    let s2 = 0;
    const m = mid[i];
    for (let j = i - n + 1; j <= i; j++)
      s2 += (v[j] - m) ** 2;
    const sd = Math.sqrt(s2 / n);
    up[i] = m + k * sd;
    lo[i] = m - k * sd;
  }
  return { mid, up, lo };
}
export function rsi(v, n = 14) {
  const out = new Array(v.length).fill(null);
  let g = 0, l = 0;
  for (let i = 1; i < v.length; i++) {
    const d = v[i] - v[i - 1];
    const up = Math.max(d, 0), dn = Math.max(-d, 0);
    if (i <= n) {
      g += up;
      l += dn;
      if (i === n) {
        g /= n;
        l /= n;
        out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
      }
      continue;
    }
    g = (g * (n - 1) + up) / n;
    l = (l * (n - 1) + dn) / n;
    out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
  }
  return out;
}
export function atr(c, n = 14) {
  const out = new Array(c.length).fill(0);
  let a = 0;
  for (let i = 0; i < c.length; i++) {
    const tr = i === 0 ? c[i].h - c[i].l : Math.max(c[i].h - c[i].l, Math.abs(c[i].h - c[i - 1].c), Math.abs(c[i].l - c[i - 1].c));
    a = i < n ? (a * i + tr) / (i + 1) : (a * (n - 1) + tr) / n;
    out[i] = a || 1e-9;
  }
  return out;
}
export function heikinAshi(c) {
  const out = [];
  for (let i = 0; i < c.length; i++) {
    const x = c[i];
    const hc = (x.o + x.h + x.l + x.c) / 4;
    const ho = i === 0 ? (x.o + x.c) / 2 : (out[i - 1].o + out[i - 1].c) / 2;
    out.push({ t: x.t, o: ho, c: hc, h: Math.max(x.h, ho, hc), l: Math.min(x.l, ho, hc), v: x.v });
  }
  return out;
}
export function findSwings(c, k = 3) {
  const out = [];
  for (let i = k; i < c.length - k; i++) {
    let isH = true, isL = true;
    for (let j = i - k; j <= i + k; j++) {
      if (j === i)
        continue;
      if (c[j].h > c[i].h || (j > i && c[j].h === c[i].h))
        isH = false;
      if (c[j].l < c[i].l || (j > i && c[j].l === c[i].l))
        isL = false;
    }
    if (isH)
      out.push({ i, price: c[i].h, kind: 'H' });
    if (isL)
      out.push({ i, price: c[i].l, kind: 'L' });
  }
  let lastH = null, lastL = null;
  for (const s of out) {
    if (s.kind === 'H') {
      if (lastH !== null)
        s.label = s.price > lastH ? 'HH' : 'LH';
      lastH = s.price;
    }
    else {
      if (lastL !== null)
        s.label = s.price > lastL ? 'HL' : 'LL';
      lastL = s.price;
    }
  }
  return out;
}
export function srLevels(c, sw, a, max = 6) {
  if (!sw.length)
    return [];
  const pts = [...sw].sort((x, y) => x.price - y.price);
  const clusters = [];
  for (const p of pts) {
    const cl = clusters[clusters.length - 1];
    if (cl && Math.abs(p.price - cl.sum / cl.n) <= 0.5 * a) {
      cl.sum += p.price;
      cl.n++;
      cl.first = Math.min(cl.first, p.i);
      cl.last = Math.max(cl.last, p.i);
    }
    else
      clusters.push({ sum: p.price, n: 1, first: p.i, last: p.i });
  }
  const recent = new Set(sw.slice(-4).map(s => s.i));
  const last = c[c.length - 1].c;
  return clusters
    .map(cl => ({ price: cl.sum / cl.n, touches: cl.n, first: cl.first, last: cl.last }))
    .filter(l => l.touches >= 2 || recent.has(l.last))
    .map(l => ({ l, score: l.touches * 2 + (l.last / c.length) * 3 - Math.abs(l.price - last) / (a * 8) }))
    .sort((x, y) => y.score - x.score)
    .slice(0, max)
    .map(x => x.l);
}
/** Base (small-body candles) followed by an explosive departure = zone. Keeps unbroken ones. */
export function sdZones(c, at, max = 6) {
  const found = [];
  for (let i = 2; i < c.length; i++) {
    const a = at[i - 1];
    const x = c[i];
    const rg = x.h - x.l, body = Math.abs(x.c - x.o);
    const two = i + 1 < c.length ? Math.abs(c[i + 1].c - x.o) : 0;
    const explosive = (rg >= 1.6 * a && body >= 0.55 * rg) || (two >= 2.4 * a && Math.sign(c[i + 1].c - c[i + 1].o) === Math.sign(x.c - x.o) && body >= 0.5 * rg);
    if (!explosive)
      continue;
    const dir = x.c > x.o ? 1 : -1;
    const baseIdx = [];
    for (let j = i - 1; j >= 0 && baseIdx.length < 3; j--) {
      const b = c[j], br = b.h - b.l;
      if (Math.abs(b.c - b.o) <= 0.55 * br || br <= 0.9 * a)
        baseIdx.push(j);
      else
        break;
    }
    if (!baseIdx.length)
      continue;
    let lo, hi;
    if (dir > 0) {
      lo = Math.min(...baseIdx.map(j => c[j].l));
      hi = Math.max(...baseIdx.map(j => Math.max(c[j].o, c[j].c)));
    }
    else {
      hi = Math.max(...baseIdx.map(j => c[j].h));
      lo = Math.min(...baseIdx.map(j => Math.min(c[j].o, c[j].c)));
    }
    if (hi - lo < 0.15 * a) {
      if (dir > 0)
        hi = lo + 0.15 * a;
      else
        lo = hi - 0.15 * a;
    }
    if (hi - lo > 2.5 * a)
      continue;
    // status
    let departed = false, tests = 0, broken = false, inside = false;
    for (let m = i + 1; m < c.length; m++) {
      const y = c[m];
      if (dir > 0) {
        if (y.c < lo) {
          broken = true;
          break;
        }
        if (!departed && y.l > hi + 0.5 * a)
          departed = true;
        const now = departed && y.l <= hi;
        if (now && !inside)
          tests++;
        inside = now;
      }
      else {
        if (y.c > hi) {
          broken = true;
          break;
        }
        if (!departed && y.h < lo - 0.5 * a)
          departed = true;
        const now = departed && y.h >= lo;
        if (now && !inside)
          tests++;
        inside = now;
      }
    }
    if (broken || !departed)
      continue;
    found.push({ kind: dir > 0 ? 'demand' : 'supply', lo, hi, i0: Math.min(...baseIdx), tests });
  }
  const out = [];
  for (const z of found.reverse()) {
    if (out.some(o => o.kind === z.kind && z.lo <= o.hi && z.hi >= o.lo))
      continue;
    out.push(z);
    if (out.length >= max)
      break;
  }
  return out;
}
export function autoTrendlines(c, sw, at) {
  const res = [];
  for (const dir of [1, -1]) {
    const pts = sw.filter(s => s.kind === (dir > 0 ? 'L' : 'H')).slice(-7);
    let best = null;
    for (let k = pts.length - 1; k >= 1; k--) {
      for (let j = k - 1; j >= 0 && j >= k - 5; j--) {
        const A = pts[j], B = pts[k];
        if ((B.price - A.price) * dir <= 0)
          continue;
        const slope = (B.price - A.price) / (B.i - A.i);
        let ok = true;
        for (let m = A.i; m < c.length; m++) {
          const v = A.price + slope * (m - A.i);
          const tol = 0.25 * at[m];
          if (dir > 0 ? c[m].c < v - tol : c[m].c > v + tol) {
            ok = false;
            break;
          }
        }
        if (!ok)
          continue;
        let touches = 0;
        for (const p of pts) {
          if (p.i < A.i)
            continue;
          const v = A.price + slope * (p.i - A.i);
          if (Math.abs(p.price - v) <= 0.3 * at[p.i])
            touches++;
        }
        if (!best || touches > best.touches || (touches === best.touches && B.i > best.i2))
          best = { i1: A.i, p1: A.price, i2: B.i, p2: B.price, dir, touches };
      }
    }
    if (best)
      res.push(best);
  }
  return res;
}

/* --------------------------- Chart read ------------------------------ */
const fx = (v) => (v >= 0 ? '+' : '') + v.toFixed(1);

/**
 * A plain-language read of the visible chart, built only from the tools above (no future data).
 * Each signal votes +1 (bullish), −1 (bearish) or 0 (no edge); notes carry no vote.
 * Returns { lean: 'bullish' | 'bearish' | 'range', score, signals: [{ label, text, vote }], notes } or null.
 */
export function readChart(c) {
  if (!c || c.length < 30) return null;
  const closes = c.map((x) => x.c);
  const at = atr(c, 14);
  const a = at[at.length - 1];
  const last = c[c.length - 1];
  const signals = [];
  const notes = [];

  // 1. Market structure: the latest labelled swing high and swing low.
  const sw = findSwings(c, 3);
  const lastH = [...sw].reverse().find((s) => s.kind === 'H' && s.label);
  const lastL = [...sw].reverse().find((s) => s.kind === 'L' && s.label);
  if (lastH && lastL) {
    const up = lastH.label === 'HH' && lastL.label === 'HL';
    const down = lastH.label === 'LH' && lastL.label === 'LL';
    let vote = up ? 1 : down ? -1 : 0;
    let text = up ? 'Higher highs and higher lows: an uptrend.'
      : down ? 'Lower highs and lower lows: a downtrend.'
        : `Mixed swings (last high ${lastH.label}, last low ${lastL.label}): no clean trend.`;
    if (up && last.c < lastL.price) { vote = -1; text = 'The uptrend’s last higher low has broken: a possible change of character.'; }
    if (down && last.c > lastH.price) { vote = 1; text = 'The downtrend’s last lower high has broken: a possible change of character.'; }
    signals.push({ label: 'Structure', text, vote });
  }

  // 2. Moving averages: price, EMA 20 and EMA 50 stacked in order.
  const e20 = ema(closes, 20).at(-1), e50 = c.length >= 50 ? ema(closes, 50).at(-1) : null;
  if (e20 != null && e50 != null) {
    const vote = last.c > e20 && e20 > e50 ? 1 : last.c < e20 && e20 < e50 ? -1 : 0;
    signals.push({
      label: 'Moving averages',
      vote,
      text: vote > 0 ? 'Price above EMA 20, and EMA 20 above EMA 50.'
        : vote < 0 ? 'Price below EMA 20, and EMA 20 below EMA 50.'
          : 'Price and the EMAs are tangled: they don’t agree on a direction.',
    });
  }

  // 3. Location: at a zone or level, or in the middle of nowhere?
  const zones = sdZones(c, at);
  const near = zones
    .map((z) => ({ z, d: last.c < z.lo ? z.lo - last.c : last.c > z.hi ? last.c - z.hi : 0 }))
    .filter((x) => x.d <= 0.75 * a)
    .sort((x, y) => x.d - y.d)[0];
  if (near) {
    const { z } = near;
    const fresh = z.tests === 0 ? 'fresh' : `tested ${z.tests}×`;
    // Demand below price supports longs; supply above price caps them.
    const vote = z.kind === 'demand' && last.c >= z.lo ? 1 : z.kind === 'supply' && last.c <= z.hi ? -1 : 0;
    signals.push({
      label: 'Location',
      vote,
      text: `Price is at a ${z.kind} zone (${fresh})${z.tests >= 2 ? ': each test weakens it' : ''}.`,
    });
  } else {
    const lv = srLevels(c, sw, a, 6).find((l) => Math.abs(l.price - last.c) <= 0.5 * a);
    signals.push({
      label: 'Location',
      vote: 0,
      text: lv ? `Price is at a level touched ${lv.touches}×: expect a reaction, either way.` : 'Price is between levels: no zone or level to lean on.',
    });
  }

  // 4. Momentum: the last five candles in ATRs.
  if (c.length > 6) {
    const m = (last.c - c[c.length - 6].c) / a;
    const vote = m > 2 ? 1 : m < -2 ? -1 : 0;
    signals.push({ label: 'Momentum', vote, text: `Last 5 candles moved ${fx(m)} ATR${vote ? ` (${vote > 0 ? 'strong buying' : 'strong selling'})` : ': no strong push'}.` });
  }

  // Notes: context without a vote.
  const box = c.slice(-30);
  const width = (Math.max(...box.map((x) => x.h)) - Math.min(...box.map((x) => x.l))) / a;
  const rangeBound = width < 6;
  if (rangeBound) notes.push(`The last 30 candles fit in a ${width.toFixed(1)} ATR box: range conditions.`);
  const r = rsi(closes, 14).at(-1);
  if (r != null && (r >= 70 || r <= 30)) notes.push(`RSI ${r.toFixed(0)}: ${r >= 70 ? 'overbought' : 'oversold'}. Stretched moves often pause, but trends can stay stretched.`);

  const score = signals.reduce((s, x) => s + x.vote, 0);
  const lean = score >= 2 && !(rangeBound && score < 3) ? 'bullish' : score <= -2 && !(rangeBound && score > -3) ? 'bearish' : 'range';
  return { lean, score, signals, notes };
}
