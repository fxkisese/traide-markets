/* Framework-agnostic canvas chart for the price-action drill (no dependencies).
 * Pan (drag), zoom (wheel / pinch), price-axis drag to rescale, crosshair,
 * 6 chart types, indicators, auto-analysis, drawing tools, trade (position)
 * lines and the engine's hidden map.
 *
 * Input (update): { candles, tf, tfMs, tz, decimals, chartType, ind, ov, fitCount,
 *   futureSlots, cutEndT, showFutureMask, drawings, trade, engineMap, tool, watermark }
 * Callbacks: onDraw(drawing) when a drawing is finished, onPick(tool, price) for
 *   the "pick on chart" trade tools. */
import * as A from './analysis';

/* Colours. Surfaces, grid and text come from the app theme (the --c-* CSS variables
 * in tailwind.config.js), so the chart follows light and dark mode. Data colours are
 * fixed and match the app's other charts: emerald up, rose down, amber/blue/violet/cyan
 * indicators. RGB holds "r,g,b" channels; C.x is the solid colour, rgba('x', a) adds alpha. */
const RGB = {
  up: '16,185,129', down: '244,63,94',
  ema20: '245,158,11', ema50: '59,130,246', sma200: '139,92,246', bb: '6,182,212', rsi: '139,92,246',
  news: '245,158,11', sweep: '139,92,246',
  // Theme colours: light-mode fallbacks, replaced by loadTheme().
  bg: '255,255,255', grid: '236,236,236', text: '115,115,115', textHi: '23,23,23', line: '229,229,229',
  ink: '23,23,23', inkFg: '255,255,255', draw: '180,83,9',
};
const C = {};
const rgba = (name, alpha) => `rgba(${RGB[name]},${alpha})`;
function loadTheme() {
  if (typeof document !== 'undefined') {
    const css = getComputedStyle(document.documentElement);
    const take = (key, v) => { const ch = css.getPropertyValue(`--c-${v}`).trim(); if (ch) RGB[key] = ch.split(/\s+/).join(','); };
    take('bg', 'surface'); take('grid', 'chart-grid'); take('text', 'slate-500'); take('textHi', 'slate-100');
    take('line', 'slate-800'); take('ink', 'primary'); take('inkFg', 'primary-fg'); take('draw', 'amber-400');
  }
  for (const k of Object.keys(RGB)) C[k] = `rgb(${RGB[k]})`;
}
loadTheme();
const AXIS_W = 70, TIME_H = 24;
const FONT = '11px Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
export class TraideChart {
  constructor(canvas, cb) {
    this.canvas = canvas;
    this.cb = cb;
    this.W = 0;
    this.H = 0;
    this.dpr = 1;
    this.inp = null;
    this.spacing = 8;
    this.right = 0;
    this.autoY = true;
    this.yMin = 0;
    this.yMax = 1;
    this.mY0 = 0;
    this.mY1 = 1;
    this.hover = null;
    this.draft = null;
    this.drag = null;
    this.pointers = new Map();
    this.pinch = null;
    this.raf = 0;
    this.cacheKey = '';
    this.cache = {};
    this.analysisN = -1;
    this.lastLen = 0;
    this.lastTF = '';
    this.onDown = (e) => {
      if (!this.inp)
        return;
      const p = this.pos(e);
      this.canvas.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, p);
      if (this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()];
        const mx = (a.x + b.x) / 2;
        this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, s0: this.spacing, idx: this.idxAt(mx), mx };
        this.drag = null;
        return;
      }
      const tool = this.inp.tool;
      if (p.x > this.plotW()) {
        this.drag = { type: 'yscale', x0: p.x, y0: p.y, r0: this.right, a: this.yMin, b: this.yMax, moved: false };
        return;
      }
      if (p.y > this.panes().mainH && tool !== 'cursor')
        return;
      if (tool === 'cursor') {
        this.hover = p;
        this.drag = { type: 'pan', x0: p.x, y0: p.y, r0: this.right, a: this.yMin, b: this.yMax, moved: false };
        this.canvas.style.cursor = 'grabbing';
      }
      else if (tool === 'hline') {
        this.cb.onDraw({ kind: 'hline', price: this.snap(p.x, p.y).p });
      }
      else if (tool === 'trend' || tool === 'zone') {
        const s = this.snap(p.x, p.y);
        if (this.draft && this.draft.awaiting) {
          const d = this.draft;
          this.draft = null;
          this.cb.onDraw({ kind: d.kind, t1: d.t1, p1: d.p1, t2: s.t, p2: s.p });
        }
        else {
          this.draft = { kind: tool, t1: s.t, p1: s.p, t2: s.t, p2: s.p, awaiting: false, x0: p.x, y0: p.y };
          this.drag = { type: 'draw', x0: p.x, y0: p.y, r0: this.right, a: 0, b: 0, moved: false };
        }
      }
      else {
        this.cb.onPick(tool, this.priceAt(p.y));
      }
      this.request();
    };
    this.onMove = (e) => {
      if (!this.inp)
        return;
      const p = this.pos(e);
      if (this.pointers.has(e.pointerId))
        this.pointers.set(e.pointerId, p);
      if (this.pinch && this.pointers.size >= 2) {
        const [a, b] = [...this.pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        this.spacing = Math.max(1.5, Math.min(60, this.pinch.s0 * (d / this.pinch.d)));
        this.right = this.pinch.idx - 0.5 + (this.plotW() - this.pinch.mx) / this.spacing;
        this.request();
        return;
      }
      const dr = this.drag;
      if (dr) {
        if (Math.abs(p.x - dr.x0) + Math.abs(p.y - dr.y0) > 4)
          dr.moved = true;
        if (dr.type === 'pan') {
          this.right = dr.r0 - (p.x - dr.x0) / this.spacing;
          if (!this.autoY) {
            const span = dr.b - dr.a;
            const dy = ((p.y - dr.y0) / (this.panes().mainH - 16)) * span;
            this.mY0 = dr.a + dy;
            this.mY1 = dr.b + dy;
          }
          if (e.pointerType !== 'mouse' && dr.moved)
            this.hover = null;
          else
            this.hover = p;
        }
        else if (dr.type === 'yscale') {
          const f = Math.exp((p.y - dr.y0) / 140);
          const mid = (dr.a + dr.b) / 2, half = ((dr.b - dr.a) / 2) * f;
          this.autoY = false;
          this.mY0 = mid - half;
          this.mY1 = mid + half;
        }
        else if (dr.type === 'draw' && this.draft) {
          const s = this.snap(p.x, p.y);
          this.draft.t2 = s.t;
          this.draft.p2 = s.p;
          this.hover = p;
        }
      }
      else {
        if (this.draft && this.draft.awaiting) {
          const s = this.snap(p.x, p.y);
          this.draft.t2 = s.t;
          this.draft.p2 = s.p;
        }
        this.hover = e.pointerType === 'mouse' ? p : this.hover;
      }
      this.request();
    };
    this.onUp = (e) => {
      this.pointers.delete(e.pointerId);
      if (this.pointers.size < 2)
        this.pinch = null;
      const dr = this.drag;
      this.drag = null;
      this.canvas.style.cursor = this.inp && this.inp.tool !== 'cursor' ? 'crosshair' : 'default';
      if (dr && dr.type === 'draw' && this.draft) {
        if (dr.moved) {
          const d = this.draft;
          this.draft = null;
          this.cb.onDraw({ kind: d.kind, t1: d.t1, p1: d.p1, t2: d.t2, p2: d.p2 });
        }
        else
          this.draft.awaiting = true;
      }
      this.request();
    };
    this.onLeave = (e) => { if (e.pointerType === 'mouse' && !this.drag) {
      this.hover = null;
      this.request();
    } };
    this.onWheel = (e) => {
      if (!this.inp)
        return;
      e.preventDefault();
      const p = this.pos(e);
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        this.right += e.deltaX / this.spacing;
        this.request();
        return;
      }
      if (p.x > this.plotW()) {
        const f = Math.exp(e.deltaY * 0.002);
        const mid = (this.yMin + this.yMax) / 2, half = ((this.yMax - this.yMin) / 2) * f;
        this.autoY = false;
        this.mY0 = mid - half;
        this.mY1 = mid + half;
        this.request();
        return;
      }
      const idx = this.idxAt(p.x);
      this.spacing = Math.max(1.5, Math.min(60, this.spacing * Math.exp(-e.deltaY * 0.0015)));
      this.right = idx - 0.5 + (this.plotW() - p.x) / this.spacing;
      this.request();
    };
    this.onDbl = (e) => { const p = this.pos(e); if (p.x > this.plotW()) {
      this.autoY = true;
      this.request();
    }
    else if (this.inp?.tool === 'cursor')
      this.fit(); };
    this.used = [];
    this.ctx = canvas.getContext('2d');
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    // Vertical swipes scroll the page; horizontal drags pan; pinch zooms. Drawing tools take every gesture (see update).
    canvas.style.touchAction = 'pan-y';
    this.onTheme = () => { loadTheme(); this.request(); };
    window.addEventListener('traide:themeapplied', this.onTheme);
    loadTheme();
    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointerup', this.onUp);
    canvas.addEventListener('pointercancel', this.onUp);
    canvas.addEventListener('pointerleave', this.onLeave);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    canvas.addEventListener('dblclick', this.onDbl);
    this.resize();
  }
  destroy() {
    this.ro.disconnect();
    window.removeEventListener('traide:themeapplied', this.onTheme);
    cancelAnimationFrame(this.raf);
    const c = this.canvas;
    c.removeEventListener('pointerdown', this.onDown);
    c.removeEventListener('pointermove', this.onMove);
    c.removeEventListener('pointerup', this.onUp);
    c.removeEventListener('pointercancel', this.onUp);
    c.removeEventListener('pointerleave', this.onLeave);
    c.removeEventListener('wheel', this.onWheel);
    c.removeEventListener('dblclick', this.onDbl);
  }
  update(inp, reset = false) {
    const prevLen = this.lastLen;
    const tfChanged = inp.tf !== this.lastTF;
    this.inp = inp;
    this.canvas.style.touchAction = inp.tool === 'cursor' ? 'pan-y' : 'none';
    if (inp.tool !== 'trend' && inp.tool !== 'zone')
      this.draft = null;
    const n = inp.candles.length;
    if (reset || tfChanged || !prevLen)
      this.fit();
    else if (n > prevLen && n - 1 > this.right - 2 && prevLen - 1 <= this.right + 1)
      this.right = n - 1 + 3;
    this.lastLen = n;
    this.lastTF = inp.tf;
    this.computeCache();
    this.request();
  }
  fit() {
    if (!this.inp)
      return;
    const n = this.inp.candles.length;
    const pw = this.plotW();
    const slots = Math.min(n, this.inp.fitCount) + this.inp.futureSlots + 3;
    this.spacing = Math.max(pw < 600 ? 5.5 : 1.5, Math.min(40, pw / slots));
    this.right = n - 1 + this.inp.futureSlots + 2;
    this.autoY = true;
    this.request();
  }
  /* ---------------- geometry ---------------- */
  plotW() { return Math.max(50, this.W - AXIS_W); }
  panes() {
    const total = this.H - TIME_H;
    const rsiH = this.inp?.ind.rsi ? Math.round(total * 0.2) : 0;
    return { mainH: total - rsiH, rsiTop: total - rsiH, rsiH, total };
  }
  xOf(i) { return this.plotW() - (this.right - i + 0.5) * this.spacing; }
  idxAt(x) { return this.right + 0.5 - (this.plotW() - x) / this.spacing; }
  yOf(p) { const { mainH } = this.panes(); return 8 + ((this.yMax - p) / (this.yMax - this.yMin)) * (mainH - 16); }
  priceAt(y) { const { mainH } = this.panes(); return this.yMax - ((y - 8) / (mainH - 16)) * (this.yMax - this.yMin); }
  timeToIdx(t) {
    const c = this.inp.candles, n = c.length, ms = this.inp.tfMs;
    if (!n)
      return 0;
    if (t <= c[0].t)
      return (t - c[0].t) / ms;
    if (t >= c[n - 1].t)
      return n - 1 + (t - c[n - 1].t) / ms;
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (c[m].t <= t)
        lo = m;
      else
        hi = m;
    }
    return lo + Math.min(1, (t - c[lo].t) / Math.min(ms, c[lo + 1].t - c[lo].t));
  }
  idxToTime(idx) {
    const c = this.inp.candles, n = c.length, ms = this.inp.tfMs;
    if (!n)
      return 0;
    if (idx >= n - 1)
      return c[n - 1].t + (idx - (n - 1)) * ms;
    if (idx <= 0)
      return c[0].t + idx * ms;
    const i = Math.floor(idx);
    return c[i].t + (idx - i) * Math.min(ms, c[i + 1].t - c[i].t);
  }
  fmt(p) { return p.toFixed(this.inp?.decimals ?? 2); }
  resize() {
    const r = this.canvas.getBoundingClientRect();
    this.dpr = window.devicePixelRatio || 1;
    this.W = Math.max(100, r.width);
    this.H = Math.max(100, r.height);
    this.canvas.width = Math.round(this.W * this.dpr);
    this.canvas.height = Math.round(this.H * this.dpr);
    this.request();
  }
  request() { if (!this.raf)
    this.raf = requestAnimationFrame(() => { this.raf = 0; this.render(); }); }
  computeCache() {
    const inp = this.inp;
    const c = inp.candles;
    const key = inp.tf + '|' + c.length + '|' + (c.length ? c[c.length - 1].c + ':' + c[c.length - 1].h + ':' + c[c.length - 1].l : '');
    if (key === this.cacheKey)
      return;
    this.cacheKey = key;
    const closes = c.map(x => x.c);
    this.cache.ha = A.heikinAshi(c);
    this.cache.ema20 = A.ema(closes, 20);
    this.cache.ema50 = A.ema(closes, 50);
    this.cache.sma200 = A.sma(closes, 200);
    this.cache.bb = A.bollinger(closes, 20, 2);
    this.cache.rsi = A.rsi(closes, 14);
    this.cache.atr = A.atr(c, 14);
    // heavier structure analysis only when a new candle appears
    if (c.length !== this.analysisN) {
      this.analysisN = c.length;
      const off = Math.max(0, c.length - 400);
      const sub = c.slice(off);
      const at = this.cache.atr.slice(off);
      const sw = A.findSwings(sub, 3);
      const a = at[at.length - 1] || 1;
      this.cache.swings = sw.map(s => ({ ...s, i: s.i + off }));
      this.cache.sr = A.srLevels(sub, sw, a, 4).map(l => ({ ...l, first: l.first + off, last: l.last + off }));
      this.cache.zones = A.sdZones(sub, at).map(z => ({ ...z, i0: z.i0 + off }));
      this.cache.tl = A.autoTrendlines(sub, sw, at).map(t => ({ ...t, i1: t.i1 + off, i2: t.i2 + off }));
    }
  }
  /* ---------------- events ---------------- */
  pos(e) { const r = this.canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  snap(x, y) {
    const inp = this.inp;
    let idx = Math.round(this.idxAt(x));
    let price = this.priceAt(y);
    const c = inp.candles[Math.max(0, Math.min(inp.candles.length - 1, idx))];
    if (c && idx >= 0 && idx < inp.candles.length) {
      let best = Infinity;
      for (const p of [c.o, c.h, c.l, c.c]) {
        const d = Math.abs(this.yOf(p) - y);
        if (d < 10 && d < best) {
          best = d;
          price = p;
        }
      }
    }
    return { t: this.idxToTime(idx), p: price };
  }
  /* ---------------- render ---------------- */
  render() {
    const inp = this.inp;
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, this.W, this.H);
    if (!inp || !inp.candles.length)
      return;
    const pw = this.plotW();
    const { mainH, rsiTop, rsiH, total } = this.panes();
    const cs = inp.chartType === 'heikin' ? this.cache.ha : inp.candles;
    const n = cs.length;
    const i0 = Math.max(0, Math.floor(this.idxAt(0)) - 1);
    const i1 = Math.min(n - 1, Math.ceil(this.idxAt(pw)) + 1);
    // y-range
    if (this.autoY) {
      let lo = Infinity, hi = -Infinity;
      for (let i = i0; i <= i1; i++) {
        if (cs[i].l < lo)
          lo = cs[i].l;
        if (cs[i].h > hi)
          hi = cs[i].h;
      }
      if (!isFinite(lo)) {
        lo = cs[n - 1].l;
        hi = cs[n - 1].h;
      }
      const span0 = hi - lo || hi * 0.01 || 1;
      const tr = inp.trade;
      if (tr)
        for (const v of [tr.entry, tr.sl, tr.tp])
          if (v != null && v > lo - span0 * 0.6 && v < hi + span0 * 0.6) {
            lo = Math.min(lo, v);
            hi = Math.max(hi, v);
          }
      const pad = (hi - lo || span0) * 0.08;
      this.yMin = lo - pad;
      this.yMax = hi + pad;
    }
    else {
      this.yMin = this.mY0;
      this.yMax = this.mY1;
    }
    ctx.font = FONT;
    ctx.textBaseline = 'middle';
    // watermark
    ctx.save();
    ctx.fillStyle = rgba('textHi', 0.04);
    ctx.font = '600 ' + Math.round(Math.min(pw / 9, 64)) + 'px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(inp.watermark, pw / 2, mainH / 2);
    ctx.restore();
    // grid + price axis ticks
    const step = niceStep(this.yMax - this.yMin, Math.max(3, mainH / 55));
    const ticks = [];
    for (let v = Math.ceil(this.yMin / step) * step; v <= this.yMax; v += step)
      ticks.push(v);
    ctx.strokeStyle = C.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const v of ticks) {
      const y = Math.round(this.yOf(v)) + 0.5;
      ctx.moveTo(0, y);
      ctx.lineTo(pw, y);
    }
    const k = Math.max(1, Math.ceil(80 / this.spacing));
    const kNice = niceInt(k);
    for (let i = Math.ceil(i0 / kNice) * kNice; i <= i1 + inp.futureSlots; i += kNice) {
      const x = Math.round(this.xOf(i)) + 0.5;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, total);
    }
    ctx.stroke();
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, pw, mainH);
    ctx.clip();
    // future mask
    if (inp.showFutureMask && inp.futureSlots > 0) {
      const xa = this.xOf(n - 1) + this.spacing / 2, xb = this.xOf(n - 1 + inp.futureSlots) + this.spacing / 2;
      ctx.fillStyle = rgba('ink', 0.035);
      ctx.fillRect(xa, 0, xb - xa, mainH);
      ctx.strokeStyle = rgba('ink', 0.35);
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(xa + 0.5, 0);
      ctx.lineTo(xa + 0.5, mainH);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = rgba('ink', 0.6);
      ctx.textAlign = 'center';
      ctx.font = '600 22px Inter, system-ui, sans-serif';
      ctx.fillText('?', (xa + xb) / 2, mainH / 2 - 10);
      ctx.font = FONT;
      ctx.fillText('next ' + inp.futureSlots, (xa + xb) / 2, mainH / 2 + 12);
    }
    // cut line (after reveal)
    if (inp.cutEndT != null && !inp.showFutureMask) {
      const x = Math.round(this.xOf(this.timeToIdx(inp.cutEndT) - 0.5)) + 0.5;
      ctx.strokeStyle = rgba('ink', 0.45);
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, mainH);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = rgba('ink', 0.7);
      ctx.textAlign = 'left';
      ctx.fillText('your cut', x + 4, 12);
    }
    this.used = [];
    if (inp.engineMap)
      this.drawEngineMap(inp.engineMap, pw, mainH);
    this.drawAnalysis(inp, cs, i0, i1, pw);
    // Bollinger
    if (inp.ind.bb && this.cache.bb) {
      const bb = this.cache.bb;
      ctx.fillStyle = rgba('bb', 0.06);
      ctx.beginPath();
      let started = false;
      for (let i = i0; i <= i1; i++) {
        const v = bb.up[i];
        if (v == null)
          continue;
        const x = this.xOf(i), y = this.yOf(v);
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        }
        else
          ctx.lineTo(x, y);
      }
      for (let i = i1; i >= i0; i--) {
        const v = bb.lo[i];
        if (v == null)
          continue;
        ctx.lineTo(this.xOf(i), this.yOf(v));
      }
      ctx.fill();
      this.line(bb.up, i0, i1, rgba('bb', 0.7), 1);
      this.line(bb.lo, i0, i1, rgba('bb', 0.7), 1);
      this.line(bb.mid, i0, i1, rgba('bb', 0.35), 1);
    }
    // volume
    if (inp.ind.volume) {
      let vmax = 1;
      for (let i = i0; i <= i1; i++)
        vmax = Math.max(vmax, inp.candles[i].v);
      const vh = mainH * 0.18;
      const w = Math.max(1, this.spacing * 0.7);
      for (let i = i0; i <= i1; i++) {
        const c = inp.candles[i];
        const h = (c.v / vmax) * vh;
        ctx.fillStyle = c.c >= c.o ? rgba('up', 0.25) : rgba('down', 0.25);
        ctx.fillRect(Math.round(this.xOf(i) - w / 2), mainH - h, Math.max(1, Math.round(w)), h);
      }
    }
    // price series
    this.drawSeries(inp.chartType, cs, i0, i1, mainH);
    if (inp.ind.sma200)
      this.line(this.cache.sma200, i0, i1, C.sma200, 1.4);
    if (inp.ind.ema50)
      this.line(this.cache.ema50, i0, i1, C.ema50, 1.4);
    if (inp.ind.ema20)
      this.line(this.cache.ema20, i0, i1, C.ema20, 1.4);
    if (inp.ov.structure && this.cache.swings) {
      ctx.font = '600 10px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      for (const s of this.cache.swings) {
        if (s.i < i0 || s.i > i1 || !s.label)
          continue;
        const x = this.xOf(s.i);
        const up = s.kind === 'H';
        ctx.fillStyle = s.label === 'HH' || s.label === 'HL' ? C.up : C.down;
        ctx.fillText(s.label, x, this.yOf(s.price) + (up ? -10 : 11));
      }
      ctx.font = FONT;
    }
    this.drawDrawings(inp, pw);
    if (inp.trade)
      this.drawTrade(inp.trade, pw);
    ctx.restore();
    // RSI pane
    if (rsiH > 0)
      this.drawRSI(i0, i1, rsiTop, rsiH, pw);
    // axes
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pw + 0.5, 0);
    ctx.lineTo(pw + 0.5, this.H);
    ctx.moveTo(0, total + 0.5);
    ctx.lineTo(this.W, total + 0.5);
    if (rsiH) {
      ctx.moveTo(0, rsiTop + 0.5);
      ctx.lineTo(pw, rsiTop + 0.5);
    }
    ctx.stroke();
    ctx.fillStyle = C.text;
    ctx.textAlign = 'left';
    for (const v of ticks) {
      const y = this.yOf(v);
      if (y > 6 && y < mainH - 6)
        ctx.fillText(this.fmt(v), pw + 8, y);
    }
    // time labels
    ctx.textAlign = 'center';
    let lastDay = -1;
    for (let i = Math.ceil(i0 / kNice) * kNice; i <= i1; i += kNice) {
      if (i < 0)
        continue;
      const lbl = this.timeLabel(inp.candles[i].t, inp.tf, lastDay);
      lastDay = lbl.day;
      ctx.fillStyle = lbl.strong ? C.textHi : C.text;
      ctx.fillText(lbl.text, this.xOf(i), total + TIME_H / 2);
    }
    // last price tag
    const last = inp.candles[n - 1];
    this.tag(this.yOf(last.c), this.fmt(last.c), last.c >= last.o ? C.up : C.down, pw);
    if (inp.trade) {
      const tr = inp.trade;
      if (tr.sl != null)
        this.tag(this.yOf(tr.sl), this.fmt(tr.sl), C.down, pw);
      if (tr.tp != null)
        this.tag(this.yOf(tr.tp), this.fmt(tr.tp), C.up, pw);
      if (tr.entry != null)
        this.tag(this.yOf(tr.entry), this.fmt(tr.entry), C.text, pw);
    }
    for (const d of inp.drawings)
      if (d.kind === 'hline')
        this.tag(this.yOf(d.price), this.fmt(d.price), C.draw, pw);
    // crosshair + legend
    let hi = n - 1;
    if (this.hover && this.hover.x < pw) {
      const { x, y } = this.hover;
      const idx = Math.round(this.idxAt(x));
      ctx.strokeStyle = rgba('text', 0.7);
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      const cx = Math.round(this.xOf(idx)) + 0.5;
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, total);
      if (y < mainH) {
        ctx.moveTo(0, Math.round(y) + 0.5);
        ctx.lineTo(pw, Math.round(y) + 0.5);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      if (y < mainH)
        this.tag(y, this.fmt(this.priceAt(y)), C.ink, pw, C.inkFg);
      if (idx >= 0 && idx < n) {
        hi = idx;
        const tl = this.timeLabel(inp.candles[idx].t, inp.tf, -2, true).text;
        ctx.font = FONT;
        const tw = ctx.measureText(tl).width + 12;
        ctx.fillStyle = C.ink;
        ctx.fillRect(cx - tw / 2, total + 2, tw, TIME_H - 4);
        ctx.fillStyle = C.inkFg;
        ctx.textAlign = 'center';
        ctx.fillText(tl, cx, total + TIME_H / 2);
      }
    }
    this.legend(inp, hi);
  }
  legend(inp, i) {
    const ctx = this.ctx;
    const c = inp.candles[i];
    const prev = inp.candles[i - 1];
    const ch = prev ? ((c.c - prev.c) / prev.c) * 100 : 0;
    ctx.textAlign = 'left';
    ctx.font = FONT;
    let x = 8;
    const y = 12;
    const put = (s, col) => { ctx.fillStyle = col; ctx.fillText(s, x, y); x += ctx.measureText(s).width + 6; };
    const col = c.c >= c.o ? C.up : C.down;
    put(inp.tf, C.textHi);
    put('O', C.text);
    put(this.fmt(c.o), col);
    put('H', C.text);
    put(this.fmt(c.h), col);
    put('L', C.text);
    put(this.fmt(c.l), col);
    put('C', C.text);
    put(this.fmt(c.c), col);
    put((ch >= 0 ? '+' : '') + ch.toFixed(2) + '%', col);
    if (inp.ind.volume)
      put('Vol ' + compact(c.v), C.text);
    x = 8;
    const y2 = 28;
    const tags = [[inp.ind.ema20, 'EMA 20', C.ema20], [inp.ind.ema50, 'EMA 50', C.ema50], [inp.ind.sma200, 'SMA 200', C.sma200], [inp.ind.bb, 'BB 20,2', C.bb]];
    for (const [on, s, cl] of tags)
      if (on) {
        ctx.fillStyle = cl;
        ctx.fillText(s, x, y2);
        x += ctx.measureText(s).width + 10;
      }
  }
  tag(y, text, bg, pw, fg = '#fff') {
    const { mainH } = this.panes();
    if (y < 0 || y > mainH)
      return;
    const ctx = this.ctx;
    ctx.fillStyle = bg;
    ctx.fillRect(pw + 1, y - 9, AXIS_W - 1, 18);
    ctx.fillStyle = fg;
    ctx.textAlign = 'left';
    ctx.font = FONT;
    ctx.fillText(text, pw + 8, y);
  }
  line(s, i0, i1, color, w) {
    const ctx = this.ctx;
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    let started = false;
    for (let i = i0; i <= i1; i++) {
      const v = s[i];
      if (v == null) {
        started = false;
        continue;
      }
      const x = this.xOf(i), y = this.yOf(v);
      if (!started) {
        ctx.moveTo(x, y);
        started = true;
      }
      else
        ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  drawSeries(type, cs, i0, i1, mainH) {
    const ctx = this.ctx;
    if (type === 'line' || type === 'area') {
      if (type === 'area') {
        const g = ctx.createLinearGradient(0, 0, 0, mainH);
        g.addColorStop(0, rgba('ink', 0.12));
        g.addColorStop(1, rgba('ink', 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(this.xOf(i0), mainH);
        for (let i = i0; i <= i1; i++)
          ctx.lineTo(this.xOf(i), this.yOf(cs[i].c));
        ctx.lineTo(this.xOf(i1), mainH);
        ctx.fill();
      }
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 1.8;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = i0; i <= i1; i++) {
        const x = this.xOf(i), y = this.yOf(cs[i].c);
        if (i === i0)
          ctx.moveTo(x, y);
        else
          ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.lineWidth = 1;
      return;
    }
    const bw = Math.max(1, Math.round(this.spacing * 0.72));
    for (let i = i0; i <= i1; i++) {
      const c = cs[i];
      const up = c.c >= c.o;
      const col = up ? C.up : C.down;
      const x = Math.round(this.xOf(i));
      const yh = this.yOf(c.h), yl = this.yOf(c.l), yo = this.yOf(c.o), yc = this.yOf(c.c);
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      if (type === 'bars') {
        const tk = Math.max(2, Math.round(bw / 2));
        ctx.beginPath();
        ctx.moveTo(x + 0.5, yh);
        ctx.lineTo(x + 0.5, yl);
        ctx.moveTo(x - tk, Math.round(yo) + 0.5);
        ctx.lineTo(x + 0.5, Math.round(yo) + 0.5);
        ctx.moveTo(x + 0.5, Math.round(yc) + 0.5);
        ctx.lineTo(x + tk + 1, Math.round(yc) + 0.5);
        ctx.stroke();
        continue;
      }
      ctx.beginPath();
      ctx.moveTo(x + 0.5, yh);
      ctx.lineTo(x + 0.5, yl);
      ctx.stroke();
      if (bw < 2)
        continue;
      const top = Math.round(Math.min(yo, yc)), h = Math.max(1, Math.round(Math.abs(yc - yo)));
      const left = x - Math.floor(bw / 2);
      if (type === 'hollow' && up) {
        ctx.fillStyle = C.bg;
        ctx.fillRect(left, top, bw, h);
        ctx.strokeRect(left + 0.5, top + 0.5, bw - 1, Math.max(0, h - 1));
      }
      else
        ctx.fillRect(left, top, bw, h);
    }
  }
  freeLabel(y) { if (this.used.some(u => Math.abs(u - y) < 12))
    return false; this.used.push(y); return true; }
  drawEngineMap(m, pw, mainH) {
    const ctx = this.ctx;
    ctx.font = '10px Inter, system-ui, sans-serif';
    for (const z of m.zones) {
      const xa = this.xOf(this.timeToIdx(z.t0));
      const xb = z.brokenT !== undefined ? this.xOf(this.timeToIdx(z.brokenT)) : pw;
      if (xb < 0 || xa > pw)
        continue;
      const ya = this.yOf(z.hi), yb = this.yOf(z.lo);
      const rgb = RGB[z.kind === 'demand' ? 'up' : 'down'];
      ctx.fillStyle = `rgba(${rgb},${z.brokenT !== undefined ? 0.06 : 0.14})`;
      ctx.fillRect(xa, ya, Math.max(1, xb - xa), Math.max(1, yb - ya));
      ctx.strokeStyle = `rgba(${rgb},0.55)`;
      ctx.setLineDash([3, 3]);
      ctx.strokeRect(xa + 0.5, ya + 0.5, Math.max(1, xb - xa), Math.max(1, yb - ya));
      ctx.setLineDash([]);
      if (z.brokenT === undefined && this.freeLabel((ya + yb) / 2)) {
        ctx.fillStyle = `rgba(${rgb},0.95)`;
        ctx.textAlign = 'right';
        ctx.fillText(`engine ${z.kind}${z.flipped ? ' (flip)' : ''}${z.tests ? ' · ' + z.tests + '×' : ''}`, pw - 6, (ya + yb) / 2);
      }
    }
    if (m.range) {
      const xa = this.xOf(this.timeToIdx(m.range.t0));
      const xb = m.range.t1 ? this.xOf(this.timeToIdx(m.range.t1)) : pw;
      ctx.strokeStyle = rgba('draw', 0.7);
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      for (const v of [m.range.hi, m.range.lo]) {
        const y = this.yOf(v);
        ctx.moveTo(xa, y);
        ctx.lineTo(xb, y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const l of m.trendlines) {
      const a = this.timeToIdx(l.t1), b = this.timeToIdx(l.t2);
      if (b <= a)
        continue;
      const slope = (l.p2 - l.p1) / (b - a);
      const end = this.idxAt(pw);
      ctx.strokeStyle = rgba('ink', 0.55);
      ctx.lineWidth = 1.5;
      ctx.setLineDash([10, 4]);
      ctx.beginPath();
      ctx.moveTo(this.xOf(a), this.yOf(l.p1));
      ctx.lineTo(this.xOf(end), this.yOf(l.p1 + slope * (end - a)));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineWidth = 1;
    }
    for (const s of m.swings) {
      const x = this.xOf(this.timeToIdx(s.t));
      if (x < 0 || x > pw)
        continue;
      ctx.fillStyle = rgba('ink', 0.55);
      ctx.beginPath();
      ctx.arc(x, this.yOf(s.price), 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.textAlign = 'center';
    for (const e of m.events) {
      const x = this.xOf(this.timeToIdx(e.t));
      if (x < 0 || x > pw)
        continue;
      const col = e.label === 'News shock' ? C.news : e.label === 'Liquidity sweep' ? C.sweep : C.ink;
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 40);
      ctx.lineTo(x + 0.5, mainH);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(x - 4, 36);
      ctx.lineTo(x + 4, 36);
      ctx.lineTo(x, 42);
      ctx.fill();
      ctx.fillText(e.label === 'Liquidity sweep' ? 'sweep' : e.label === 'News shock' ? 'news' : e.label, x, 46 + 6);
    }
    ctx.font = FONT;
  }
  drawAnalysis(inp, cs, i0, i1, pw) {
    const ctx = this.ctx;
    ctx.font = '10px Inter, system-ui, sans-serif';
    if (inp.ov.zones && this.cache.zones) {
      for (const z of this.cache.zones) {
        const xa = this.xOf(z.i0) - this.spacing / 2;
        const ya = this.yOf(z.hi), yb = this.yOf(z.lo);
        const rgb = RGB[z.kind === 'demand' ? 'up' : 'down'];
        ctx.fillStyle = `rgba(${rgb},${z.tests === 0 ? 0.16 : 0.09})`;
        ctx.fillRect(xa, ya, pw - xa, Math.max(1, yb - ya));
        ctx.strokeStyle = `rgba(${rgb},0.6)`;
        ctx.beginPath();
        ctx.moveTo(xa, Math.round(ya) + 0.5);
        ctx.lineTo(pw, Math.round(ya) + 0.5);
        ctx.moveTo(xa, Math.round(yb) + 0.5);
        ctx.lineTo(pw, Math.round(yb) + 0.5);
        ctx.stroke();
        ctx.fillStyle = `rgba(${rgb},1)`;
        ctx.textAlign = 'left';
        ctx.fillText(`${z.kind === 'demand' ? 'Demand' : 'Supply'} · ${z.tests === 0 ? 'fresh' : 'tested ' + z.tests + '×'}`, Math.max(xa + 4, 4), (ya + yb) / 2);
      }
    }
    if (inp.ov.sr && this.cache.sr) {
      ctx.setLineDash([6, 4]);
      for (const l of this.cache.sr) {
        const y = Math.round(this.yOf(l.price)) + 0.5;
        const xa = Math.max(0, this.xOf(l.first));
        ctx.strokeStyle = rgba('text', 0.7);
        ctx.beginPath();
        ctx.moveTo(xa, y);
        ctx.lineTo(pw, y);
        ctx.stroke();
        if (this.freeLabel(y - 7)) {
          ctx.fillStyle = C.text;
          ctx.textAlign = 'right';
          ctx.fillText(`S/R ${l.touches}×`, pw - 6, y - 7);
        }
      }
      ctx.setLineDash([]);
    }
    if (inp.ov.trend && this.cache.tl) {
      for (const t of this.cache.tl) {
        const slope = (t.p2 - t.p1) / (t.i2 - t.i1);
        const end = this.idxAt(pw);
        ctx.strokeStyle = t.dir > 0 ? C.up : C.down;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(this.xOf(t.i1), this.yOf(t.p1));
        ctx.lineTo(this.xOf(end), this.yOf(t.p1 + slope * (end - t.i1)));
        ctx.stroke();
        ctx.lineWidth = 1;
        for (const i of [t.i1, t.i2]) {
          ctx.fillStyle = t.dir > 0 ? C.up : C.down;
          ctx.beginPath();
          ctx.arc(this.xOf(i), this.yOf(t.p1 + slope * (i - t.i1)), 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.font = FONT;
    void cs;
    void i0;
    void i1;
  }
  drawDrawings(inp, pw) {
    const ctx = this.ctx;
    const all = [...inp.drawings];
    if (this.draft)
      all.push({ id: -1, kind: this.draft.kind, t1: this.draft.t1, p1: this.draft.p1, t2: this.draft.t2, p2: this.draft.p2 });
    for (const d of all) {
      ctx.strokeStyle = C.draw;
      ctx.lineWidth = 1.5;
      if (d.kind === 'hline') {
        const y = Math.round(this.yOf(d.price)) + 0.5;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(pw, y);
        ctx.stroke();
      }
      else if (d.kind === 'trend') {
        const a = this.timeToIdx(d.t1), b = this.timeToIdx(d.t2);
        const x1 = this.xOf(a), y1 = this.yOf(d.p1), x2 = this.xOf(b), y2 = this.yOf(d.p2);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        if (Math.abs(b - a) > 0.01) {
          const end = this.idxAt(pw);
          const xe = this.xOf(end), ye = y1 + ((y2 - y1) * (xe - x1)) / (x2 - x1);
          ctx.lineTo(b > a ? xe : x2, b > a ? ye : y2);
        }
        else
          ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.fillStyle = C.draw;
        for (const [x, y] of [[x1, y1], [x2, y2]]) {
          ctx.beginPath();
          ctx.arc(x, y, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      else {
        const xa = this.xOf(Math.min(this.timeToIdx(d.t1), this.timeToIdx(d.t2)));
        const ya = this.yOf(Math.max(d.p1, d.p2)), yb = this.yOf(Math.min(d.p1, d.p2));
        ctx.fillStyle = rgba('draw', 0.12);
        ctx.fillRect(xa, ya, pw - xa, yb - ya);
        ctx.strokeRect(xa + 0.5, ya + 0.5, pw - xa, yb - ya);
      }
      ctx.lineWidth = 1;
    }
  }
  drawTrade(tr, pw) {
    const ctx = this.ctx;
    const xs = Math.max(0, this.xOf(this.timeToIdx(tr.startT)));
    const ye = tr.entry != null ? this.yOf(tr.entry) : null;
    if (ye != null && tr.sl != null) {
      const ys = this.yOf(tr.sl);
      ctx.fillStyle = rgba('down', 0.1);
      ctx.fillRect(xs, Math.min(ye, ys), pw - xs, Math.abs(ys - ye));
    }
    if (ye != null && tr.tp != null) {
      const yt = this.yOf(tr.tp);
      ctx.fillStyle = rgba('up', 0.1);
      ctx.fillRect(xs, Math.min(ye, yt), pw - xs, Math.abs(yt - ye));
    }
    const risk = tr.entry != null && tr.sl != null ? Math.abs(tr.entry - tr.sl) : 0;
    const lineAt = (v, col, label, dash, fg = '#fff') => {
      if (v == null)
        return;
      const y = Math.round(this.yOf(v)) + 0.5;
      ctx.strokeStyle = col;
      ctx.setLineDash(dash);
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(xs, y);
      ctx.lineTo(pw, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineWidth = 1;
      ctx.font = '600 10px Inter, system-ui, sans-serif';
      const tw = ctx.measureText(label).width + 10;
      const lx = Math.min(Math.max(xs + 4, 4), pw - tw - 4);
      ctx.fillStyle = col;
      ctx.fillRect(lx, y - 8, tw, 16);
      ctx.fillStyle = fg;
      ctx.textAlign = 'left';
      ctx.fillText(label, lx + 5, y);
      ctx.font = FONT;
    };
    const side = tr.side > 0 ? 'BUY' : 'SELL';
    lineAt(tr.entry, C.ink, `${side} ${tr.filled ? 'filled' : tr.market ? 'market' : 'limit'}`, tr.filled ? [] : [5, 4], C.inkFg);
    lineAt(tr.sl, C.down, 'SL −1R', []);
    if (tr.tp != null && tr.entry != null && risk > 0)
      lineAt(tr.tp, C.up, `TP ${(Math.abs(tr.tp - tr.entry) / risk).toFixed(1)}R`, []);
    if (tr.fillT != null && tr.entry != null) {
      const x = this.xOf(this.timeToIdx(tr.fillT)), y = this.yOf(tr.entry);
      ctx.fillStyle = tr.side > 0 ? C.up : C.down;
      ctx.beginPath();
      if (tr.side > 0) {
        ctx.moveTo(x, y + 4);
        ctx.lineTo(x - 6, y + 14);
        ctx.lineTo(x + 6, y + 14);
      }
      else {
        ctx.moveTo(x, y - 4);
        ctx.lineTo(x - 6, y - 14);
        ctx.lineTo(x + 6, y - 14);
      }
      ctx.fill();
    }
    if (tr.exitT != null && tr.exitPrice != null) {
      const x = this.xOf(this.timeToIdx(tr.exitT)), y = this.yOf(tr.exitPrice);
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
    }
  }
  drawRSI(i0, i1, top, h, pw) {
    const ctx = this.ctx;
    const y = (v) => top + 6 + ((100 - v) / 100) * (h - 12);
    ctx.fillStyle = rgba('rsi', 0.05);
    ctx.fillRect(0, y(70), pw, y(30) - y(70));
    ctx.strokeStyle = rgba('rsi', 0.3);
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    for (const v of [70, 30]) {
      ctx.moveTo(0, Math.round(y(v)) + 0.5);
      ctx.lineTo(pw, Math.round(y(v)) + 0.5);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    const s = this.cache.rsi;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, top, pw, h);
    ctx.clip();
    ctx.strokeStyle = C.rsi;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    let st = false;
    for (let i = i0; i <= i1; i++) {
      const v = s[i];
      if (v == null)
        continue;
      const x = this.xOf(i);
      if (!st) {
        ctx.moveTo(x, y(v));
        st = true;
      }
      else
        ctx.lineTo(x, y(v));
    }
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.restore();
    ctx.fillStyle = C.text;
    ctx.textAlign = 'left';
    for (const v of [70, 30])
      ctx.fillText(String(v), pw + 8, y(v));
    const last = s[Math.min(i1, s.length - 1)];
    ctx.fillStyle = C.rsi;
    ctx.fillText('RSI 14' + (last != null ? '  ' + last.toFixed(1) : ''), 8, top + 12);
  }
  timeLabel(t, tf, lastDay, full = false) {
    const d = new Date(t + this.inp.tz * 60000);
    const day = Math.floor((t + this.inp.tz * 60000) / 86400000);
    const mon = MONTHS[d.getUTCMonth()];
    const hm = String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0');
    const dm = d.getUTCDate() + ' ' + mon;
    if (full)
      return { text: tf === 'D1' || tf === 'W1' ? `${DOW[d.getUTCDay()]} ${dm} '${String(d.getUTCFullYear()).slice(2)}` : `${DOW[d.getUTCDay()]} ${dm} ${hm}`, day, strong: false };
    if (tf === 'W1')
      return { text: d.getUTCMonth() === 0 && d.getUTCDate() <= 7 ? String(d.getUTCFullYear()) : `${mon} '${String(d.getUTCFullYear()).slice(2)}`, day, strong: d.getUTCMonth() === 0 && d.getUTCDate() <= 7 };
    if (tf === 'D1')
      return { text: d.getUTCDate() <= 7 && lastDay !== -1 ? mon : dm, day, strong: d.getUTCDate() <= 7 };
    if (day !== lastDay)
      return { text: dm, day, strong: true };
    return { text: hm, day, strong: false };
  }
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function niceStep(range, target) {
  const raw = range / target;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / p;
  return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
}
function niceInt(k) { for (const v of [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 24, 30, 40, 50, 60, 100])
  if (v >= k)
    return v; return Math.ceil(k / 100) * 100; }
function compact(v) { return v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : v >= 1e3 ? (v / 1e3).toFixed(1) + 'K' : String(v); }
