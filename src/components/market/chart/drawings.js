/**
 * Drawing tools for the analysis chart (Lightweight Charts has none of its own): trend lines, rays,
 * horizontal and vertical lines, parallel channels, Fibonacci retracements, rectangles, text,
 * arrows, a measure tool and long / short positions.
 *
 * Drawings are kept in real time and price ({ rt: unix seconds, price }), not in screen positions,
 * so they stay on the same moment when the timeframe changes. Points snap to bars (as on
 * TradingView); with the magnet on, prices snap to the nearest open, high, low or close.
 *
 * Placing: pick a tool, then click each point (or press and drag for two-point tools). Editing:
 * click a drawing to select it, drag it or its handles; Delete removes it, Ctrl+Z undoes.
 * While placing or dragging, the chart's own panning is held back for that gesture only.
 *
 * A drawing: { id, type, points: [{ rt, price }], color, width, dashed, text?, offset? (channel),
 *              end?, target?, stop? (positions), extendLeft?, extendRight? }
 */
import { atr } from '../../../lib/ta';

export const FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
const FIB_COLORS = ['#787b86', '#f23645', '#ff9800', '#4caf50', '#089981', '#00bcd4', '#787b86'];
export const COLORS = ['#2962ff', '#f23645', '#089981', '#ff9800', '#9c27b0', '#00bcd4', '#787b86', '#f5f5f5'];
const UP = '#089981';
const DOWN = '#f23645';

/** Points each tool needs. */
const NEEDS = { trend: 2, ray: 2, extended: 2, hline: 1, hray: 1, vline: 1, channel: 3, fib: 2, rect: 2, text: 1, measure: 2, long: 1, short: 1, arrowUp: 1, arrowDown: 1 };
export const DRAWING_TYPES = Object.keys(NEEDS);
const DEFAULT_COLOR = { fib: '#787b86', measure: '#2962ff', arrowUp: UP, arrowDown: DOWN, text: '#2962ff' };
const LABELS = {
  trend: 'Trend line', ray: 'Ray', extended: 'Extended line', hline: 'Horizontal line', hray: 'Horizontal ray', vline: 'Vertical line',
  channel: 'Parallel channel', fib: 'Fib retracement', rect: 'Rectangle', text: 'Text', measure: 'Measure', long: 'Long position', short: 'Short position',
  arrowUp: 'Arrow up', arrowDown: 'Arrow down',
};
export const drawingLabel = (type) => LABELS[type] || type;

const HANDLE_R = 5;
const HIT = 6;
const FONT = "11px 'Inter Variable', Inter, system-ui, sans-serif";
const TEXT_FONT = "13px 'Inter Variable', Inter, system-ui, sans-serif";

let seq = 0;
const newId = () => `d${Date.now().toString(36)}${(seq++).toString(36)}`;
const clone = (v) => JSON.parse(JSON.stringify(v));

// ---- geometry -----------------------------------------------------------------------------
function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
/** A segment a→b extended to the pane edges (left, right or both). */
function extend(a, b, left, right, width) {
  const dx = b.x - a.x;
  if (Math.abs(dx) < 1e-6) return [a, b];
  const slope = (b.y - a.y) / dx;
  const at = (x) => ({ x, y: a.y + slope * (x - a.x) });
  const dir = Math.sign(dx);
  const pa = left ? at(dir > 0 ? -10 : width + 10) : a;
  const pb = right ? at(dir > 0 ? width + 10 : -10) : b;
  return [pa, pb];
}
const inRect = (px, py, x1, y1, x2, y2, pad = 0) => px >= Math.min(x1, x2) - pad && px <= Math.max(x1, x2) + pad && py >= Math.min(y1, y2) - pad && py <= Math.max(y1, y2) + pad;

let measureCtx = null;
function textWidth(text, font = FONT) {
  measureCtx ??= typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;
  if (!measureCtx) return text.length * 7;
  measureCtx.font = font;
  return measureCtx.measureText(text).width;
}

function span(seconds) {
  const s = Math.abs(seconds);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.round((s % 3600) / 60);
  if (d >= 3) return `${d}d`;
  if (d) return `${d}d ${h}h`;
  if (h) return m ? `${h}h ${m}m` : `${h}h`;
  return `${m}m`;
}

function label(ctx, text, x, y, { bg = 'rgba(0,0,0,0.75)', color = '#fff', align = 'center', baseline = 'middle' } = {}) {
  ctx.font = FONT;
  const lines = String(text).split('\n');
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 12;
  const h = lines.length * 14 + 6;
  let left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  let top = baseline === 'middle' ? y - h / 2 : baseline === 'bottom' ? y - h : y;
  left = Math.round(left); top = Math.round(top);
  ctx.fillStyle = bg;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(left, top, w, h, 3); else ctx.rect(left, top, w, h);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((l, i) => ctx.fillText(l, left + w / 2, top + 3 + 7 + i * 14));
}

// ---- the layer drawn on the chart ----------------------------------------------------------
class DrawingsPrimitive {
  constructor(engine) {
    this.engine = engine;
    this.requestUpdate = null;
    this.paneView = { zOrder: () => 'top', renderer: () => ({ draw: (target) => this.engine.draw(target) }) };
    this.axisViews = [];
    this.timeViews = [];
  }
  attached({ requestUpdate }) { this.requestUpdate = requestUpdate; }
  detached() { this.requestUpdate = null; }
  updateAllViews() { const v = this.engine.axisLabels(); this.axisViews = v.price; this.timeViews = v.time; }
  paneViews() { return [this.paneView]; }
  priceAxisViews() { return this.axisViews; }
  timeAxisViews() { return this.timeViews; }
  hitTest(x, y) {
    const e = this.engine;
    if (e.tool !== 'cursor' || e.hidden) return null;
    const hit = e.hitAt(x, y);
    if (!hit) return null;
    return { externalId: hit.id, zOrder: 'top', cursorStyle: hit.part === 'body' ? 'move' : 'pointer' };
  }
}

const axisView = (coordinate, text, back, color = '#fff') => ({
  coordinate: () => coordinate, text: () => text, textColor: () => color, backColor: () => back, visible: () => coordinate != null, tickVisible: () => true,
});

export class DrawingEngine {
  /**
   * chart: the Lightweight Charts chart; container: its element (events are listened to here).
   * on: { change(list), select(drawing | null), toolDone(), editText(drawing, isNew) }
   */
  constructor({ chart, container, on = {} }) {
    this.chart = chart;
    this.container = container;
    this.on = on;
    this.series = null;
    this.primitive = new DrawingsPrimitive(this);
    this.drawings = [];
    this.bars = [];
    this.step = 86400;
    this.tool = 'cursor';
    this.magnet = false;
    this.hidden = false;
    this.selectedId = null;
    this.draft = null; // { d, stage, down: { x, y }, moved }
    this.drag = null; // { id, part, start, orig, before }
    this.taking = false;
    this.undoStack = [];
    this.fmt = (p) => String(p);
    this.dark = true;

    this.onDown = this.onDown.bind(this);
    this.onMove = this.onMove.bind(this);
    this.onUp = this.onUp.bind(this);
    this.block = this.block.bind(this);
    this.onDblClick = this.onDblClick.bind(this);
    container.addEventListener('pointerdown', this.onDown, true);
    container.addEventListener('pointermove', this.onMove, true);
    container.addEventListener('pointerup', this.onUp, true);
    container.addEventListener('pointercancel', this.onUp, true);
    container.addEventListener('mousedown', this.block, true);
    container.addEventListener('touchstart', this.block, { capture: true, passive: true });
    container.addEventListener('dblclick', this.onDblClick, true);
  }

  destroy() {
    const c = this.container;
    c.removeEventListener('pointerdown', this.onDown, true);
    c.removeEventListener('pointermove', this.onMove, true);
    c.removeEventListener('pointerup', this.onUp, true);
    c.removeEventListener('pointercancel', this.onUp, true);
    c.removeEventListener('mousedown', this.block, true);
    c.removeEventListener('touchstart', this.block, { capture: true });
    c.removeEventListener('dblclick', this.onDblClick, true);
    if (this.series) { try { this.series.detachPrimitive(this.primitive); } catch { /* chart removed */ } }
    this.series = null;
  }

  // ---- inputs from the chart component ----
  setSeries(series) {
    if (this.series === series) return;
    if (this.series) { try { this.series.detachPrimitive(this.primitive); } catch { /* removed with the chart */ } }
    this.series = series;
    series?.attachPrimitive(this.primitive);
  }
  setBars(bars, step) { this.bars = bars; this.step = step || 86400; this.redraw(); }
  setDrawings(list) { this.drawings = Array.isArray(list) ? list : []; this.selectedId = null; this.draft = null; this.undoStack = []; this.redraw(); }
  setTool(tool) {
    this.tool = NEEDS[tool] ? tool : 'cursor';
    this.draft = null;
    this.container.style.touchAction = this.tool === 'cursor' ? '' : 'none';
    this.redraw();
  }
  setMagnet(on) { this.magnet = !!on; }
  setHidden(on) { this.hidden = !!on; if (on) this.select(null); this.redraw(); }
  setFormat(fmt) { this.fmt = fmt; this.redraw(); }
  setDark(dark) { this.dark = dark; this.redraw(); }
  redraw() { this.primitive.requestUpdate?.(); }

  // ---- edits ----
  snapshot() { this.undoStack.push(clone(this.drawings)); if (this.undoStack.length > 50) this.undoStack.shift(); }
  changed() { this.redraw(); this.on.change?.(this.drawings); }
  get selected() { return this.drawings.find((d) => d.id === this.selectedId) || null; }
  select(id) {
    if (this.selectedId === id) return;
    this.selectedId = id;
    this.redraw();
    this.on.select?.(this.selected);
  }
  update(id, patch) {
    const d = this.drawings.find((x) => x.id === id);
    if (!d) return;
    this.snapshot();
    Object.assign(d, patch);
    this.changed();
    if (id === this.selectedId) this.on.select?.({ ...d });
  }
  remove(id) {
    if (!this.drawings.some((d) => d.id === id)) return;
    this.snapshot();
    this.drawings = this.drawings.filter((d) => d.id !== id);
    if (this.selectedId === id) this.select(null);
    this.changed();
  }
  removeSelected() { if (this.selectedId) { this.remove(this.selectedId); return true; } return false; }
  clear() { if (!this.drawings.length) return; this.snapshot(); this.drawings = []; this.select(null); this.changed(); }
  undo() {
    const prev = this.undoStack.pop();
    if (!prev) return false;
    this.drawings = prev;
    if (!prev.some((d) => d.id === this.selectedId)) this.select(null);
    this.changed();
    return true;
  }
  /** Esc: drops a drawing being placed, else the selection. Returns true if it did something. */
  cancel() {
    if (this.draft) { this.draft = null; this.redraw(); return true; }
    if (this.selectedId) { this.select(null); return true; }
    return false;
  }

  // ---- time and price <-> screen ----
  logicalOf(rt) {
    const b = this.bars;
    const n = b.length;
    if (!n || rt == null) return null;
    if (rt <= b[0].rt) return (rt - b[0].rt) / this.step;
    if (rt >= b[n - 1].rt) return n - 1 + (rt - b[n - 1].rt) / this.step;
    let lo = 0;
    let hi = n - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (b[mid].rt <= rt) lo = mid; else hi = mid; }
    return lo + (rt - b[lo].rt) / (b[hi].rt - b[lo].rt || 1);
  }
  rtOf(logical) {
    const b = this.bars;
    const n = b.length;
    if (!n || logical == null) return null;
    if (logical <= 0) return Math.round(b[0].rt + logical * this.step);
    if (logical >= n - 1) return Math.round(b[n - 1].rt + (logical - (n - 1)) * this.step);
    const i = Math.floor(logical);
    return Math.round(b[i].rt + (logical - i) * (b[i + 1].rt - b[i].rt));
  }
  x(rt) { const l = this.logicalOf(rt); return l == null ? null : this.chart.timeScale().logicalToCoordinate(l); }
  y(price) { return price == null || !this.series ? null : this.series.priceToCoordinate(price); }
  logicalAt(x) {
    const ts = this.chart.timeScale();
    const a = ts.logicalToCoordinate(0);
    const b = ts.logicalToCoordinate(1);
    if (a == null || b == null || a === b) return null;
    return (x - a) / (b - a);
  }
  /** The chart point under a screen position, snapped to a bar (and to its prices with the magnet on). */
  pointAt(x, y, { snap = true } = {}) {
    let l = this.logicalAt(x);
    if (l == null || !this.series) return null;
    if (snap) l = Math.round(l);
    let price = this.series.coordinateToPrice(y);
    if (price == null) return null;
    if (this.magnet) {
      const bar = this.bars[Math.max(0, Math.min(this.bars.length - 1, Math.round(l)))];
      if (bar) {
        const near = [bar.open, bar.high, bar.low, bar.close].map((p) => [p, Math.abs((this.y(p) ?? 1e9) - y)]).sort((a, b) => a[1] - b[1])[0];
        if (near && near[1] < 40) price = near[0];
      }
    }
    return { rt: this.rtOf(l), price, logical: l };
  }
  size() { return { width: this.chart.timeScale().width(), height: this.chart.panes()[0]?.getHeight() || 0 }; }
  local(e) {
    const el = this.chart.panes()[0]?.getHTMLElement();
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const { width, height } = this.size();
    return x >= 0 && y >= 0 && x <= width && y <= height ? { x, y } : null;
  }

  // ---- geometry of each drawing on screen ----
  geometry(d) {
    const { width, height } = this.size();
    const P = d.points.map((p) => ({ x: this.x(p.rt), y: this.y(p.price) }));
    if (P.some((p) => p.x == null || p.y == null)) {
      if (d.type === 'vline' && P[0]?.x != null) return { handles: [{ x: P[0].x, y: height / 2 }], P };
      if (d.type === 'hline' && P[0]?.y != null) return { handles: [{ x: width / 2, y: P[0].y }], P };
      return null;
    }
    const g = { P, handles: P.slice() };
    switch (d.type) {
      case 'trend': case 'ray': case 'extended': {
        const left = d.type === 'extended' || d.extendLeft;
        const right = d.type !== 'trend' || d.extendRight;
        g.seg = extend(P[0], P[1], left, right, width);
        break;
      }
      case 'hline': g.handles = [{ x: width / 2, y: P[0].y }]; break;
      case 'vline': g.handles = [{ x: P[0].x, y: height / 2 }]; break;
      case 'channel': {
        const off = d.offset ?? 0;
        const Q = d.points.map((p) => ({ x: this.x(p.rt), y: this.y(p.price + off) }));
        const M = d.points.map((p) => ({ x: this.x(p.rt), y: this.y(p.price + off / 2) }));
        if (Q.some((q) => q.y == null)) return null;
        g.Q = Q; g.M = M;
        g.handles = [P[0], P[1], { x: (Q[0].x + Q[1].x) / 2, y: (Q[0].y + Q[1].y) / 2 }];
        break;
      }
      case 'rect': g.handles = [P[0], P[1], { x: P[0].x, y: P[1].y }, { x: P[1].x, y: P[0].y }]; break;
      case 'long': case 'short': {
        const xe = this.x(d.end);
        const yt = this.y(d.target);
        const ys = this.y(d.stop);
        if (xe == null || yt == null || ys == null) return null;
        g.xe = xe; g.yt = yt; g.ys = ys;
        g.handles = [P[0], { x: P[0].x, y: yt }, { x: P[0].x, y: ys }, { x: xe, y: P[0].y }];
        break;
      }
      case 'fib': {
        const [a, b] = d.points;
        g.levels = FIB_LEVELS.map((lv, i) => ({ lv, price: b.price + (a.price - b.price) * lv, y: this.y(b.price + (a.price - b.price) * lv), color: FIB_COLORS[i] }));
        g.x1 = Math.min(P[0].x, P[1].x);
        g.x2 = d.extendRight ? width : Math.max(P[0].x, P[1].x);
        break;
      }
      case 'text': {
        const w = textWidth(d.text || 'Text', TEXT_FONT);
        g.box = { x: P[0].x, y: P[0].y - 16, w, h: 18 };
        g.handles = [];
        break;
      }
      default: break;
    }
    return g;
  }

  /** The drawing (and part: 'body' or a handle 'h0', 'h1', …) at a screen position. */
  hitAt(x, y) {
    if (this.hidden) return null;
    const { width, height } = this.size();
    const sel = this.selected;
    if (sel) {
      const g = this.geometry(sel);
      const k = g?.handles.findIndex((h) => Math.hypot(h.x - x, h.y - y) <= HANDLE_R + 3);
      if (k >= 0) return { id: sel.id, part: `h${k}` };
    }
    for (let i = this.drawings.length - 1; i >= 0; i--) {
      const d = this.drawings[i];
      const g = this.geometry(d);
      if (!g) continue;
      const { P } = g;
      let hit = false;
      switch (d.type) {
        case 'trend': case 'ray': case 'extended': hit = distToSegment(x, y, g.seg[0].x, g.seg[0].y, g.seg[1].x, g.seg[1].y) <= HIT; break;
        case 'hline': hit = Math.abs(y - P[0].y) <= HIT; break;
        case 'hray': hit = x >= P[0].x - HIT && Math.abs(y - P[0].y) <= HIT; break;
        case 'vline': hit = Math.abs(x - P[0].x) <= HIT && y <= height; break;
        case 'channel': hit = distToSegment(x, y, P[0].x, P[0].y, P[1].x, P[1].y) <= HIT || distToSegment(x, y, g.Q[0].x, g.Q[0].y, g.Q[1].x, g.Q[1].y) <= HIT
          || pointInQuad(x, y, [P[0], P[1], g.Q[1], g.Q[0]]); break;
        case 'fib': hit = x >= g.x1 - HIT && x <= g.x2 + HIT && y >= Math.min(...g.levels.map((l) => l.y)) - HIT && y <= Math.max(...g.levels.map((l) => l.y)) + HIT; break;
        case 'rect': case 'measure': hit = inRect(x, y, P[0].x, P[0].y, P[1].x, P[1].y, HIT / 2); break;
        case 'long': case 'short': hit = inRect(x, y, P[0].x, Math.min(g.yt, g.ys), g.xe, Math.max(g.yt, g.ys)); break;
        case 'text': hit = inRect(x, y, g.box.x, g.box.y, g.box.x + g.box.w, g.box.y + g.box.h, 3); break;
        case 'arrowUp': case 'arrowDown': hit = Math.abs(x - P[0].x) <= 9 && Math.abs(y - (P[0].y + (d.type === 'arrowUp' ? 10 : -10))) <= 13; break;
        default: break;
      }
      if (hit && x <= width + 1) return { id: d.id, part: 'body' };
    }
    return null;
  }

  // ---- drawing ----
  draw(target) {
    if (this.hidden) return;
    const list = this.draft ? [...this.drawings, this.draft.d] : this.drawings;
    if (!list.length) return;
    target.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
      for (const d of list) {
        const g = this.geometry(d);
        if (!g) continue;
        ctx.save();
        this.paint(ctx, d, g, mediaSize);
        ctx.restore();
        if (d.id === this.selectedId || d === this.draft?.d) this.paintHandles(ctx, d, g);
      }
    });
  }

  paint(ctx, d, g, size) {
    const { P } = g;
    const color = d.color || '#2962ff';
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = d.width || 1;
    ctx.setLineDash(d.dashed ? [6, 4] : []);
    const line = (a, b) => { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); };
    const alpha = (c, a) => {
      if (c.startsWith('#') && c.length === 7) return `${c}${Math.round(a * 255).toString(16).padStart(2, '0')}`;
      return c;
    };
    switch (d.type) {
      case 'trend': case 'ray': case 'extended': line(g.seg[0], g.seg[1]); break;
      case 'hline': line({ x: 0, y: P[0].y }, { x: size.width, y: P[0].y }); break;
      case 'hray': line(P[0], { x: size.width, y: P[0].y }); break;
      case 'vline': line({ x: P[0].x, y: 0 }, { x: P[0].x, y: size.height }); break;
      case 'channel': {
        ctx.fillStyle = alpha(color, 0.1);
        ctx.beginPath(); ctx.moveTo(P[0].x, P[0].y); ctx.lineTo(P[1].x, P[1].y); ctx.lineTo(g.Q[1].x, g.Q[1].y); ctx.lineTo(g.Q[0].x, g.Q[0].y); ctx.closePath(); ctx.fill();
        line(P[0], P[1]); line(g.Q[0], g.Q[1]);
        ctx.setLineDash([4, 4]); ctx.globalAlpha = 0.7; line(g.M[0], g.M[1]);
        break;
      }
      case 'rect': {
        ctx.fillStyle = alpha(color, 0.12);
        const x = Math.min(P[0].x, P[1].x); const y = Math.min(P[0].y, P[1].y);
        ctx.fillRect(x, y, Math.abs(P[1].x - P[0].x), Math.abs(P[1].y - P[0].y));
        ctx.strokeRect(x, y, Math.abs(P[1].x - P[0].x), Math.abs(P[1].y - P[0].y));
        break;
      }
      case 'fib': {
        const { levels, x1, x2 } = g;
        for (let i = 0; i < levels.length - 1; i++) {
          ctx.fillStyle = alpha(levels[i + 1].color, 0.08);
          ctx.fillRect(x1, Math.min(levels[i].y, levels[i + 1].y), x2 - x1, Math.abs(levels[i + 1].y - levels[i].y));
        }
        ctx.setLineDash([]);
        for (const l of levels) {
          ctx.strokeStyle = l.color;
          line({ x: x1, y: l.y }, { x: x2, y: l.y });
          ctx.font = FONT; ctx.fillStyle = l.color; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
          ctx.fillText(`${l.lv} (${this.fmt(l.price)})`, x1 - 4, l.y);
        }
        ctx.strokeStyle = alpha('#787b86', 0.8); ctx.setLineDash([4, 4]);
        line(P[0], P[1]);
        break;
      }
      case 'text': {
        ctx.font = TEXT_FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        ctx.fillText(d.text || 'Text', P[0].x, P[0].y);
        if (d.id === this.selectedId) { ctx.setLineDash([3, 3]); ctx.lineWidth = 1; ctx.strokeRect(g.box.x - 3, g.box.y - 2, g.box.w + 6, g.box.h + 4); }
        break;
      }
      case 'arrowUp': case 'arrowDown': {
        const up = d.type === 'arrowUp';
        const { x, y } = P[0];
        const s = up ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(x, y + 2 * s); ctx.lineTo(x + 8, y + 11 * s); ctx.lineTo(x + 3, y + 11 * s); ctx.lineTo(x + 3, y + 22 * s);
        ctx.lineTo(x - 3, y + 22 * s); ctx.lineTo(x - 3, y + 11 * s); ctx.lineTo(x - 8, y + 11 * s); ctx.closePath();
        ctx.fill();
        break;
      }
      case 'measure': {
        const [a, b] = P;
        const [pa, pb] = d.points;
        const upMove = pb.price >= pa.price;
        const c = upMove ? '#2962ff' : DOWN;
        ctx.fillStyle = alpha(c, 0.15);
        ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
        ctx.strokeStyle = c; ctx.setLineDash([]); ctx.lineWidth = 1;
        const mx = (a.x + b.x) / 2; const my = (a.y + b.y) / 2;
        line({ x: mx, y: a.y }, { x: mx, y: b.y });
        line({ x: a.x, y: my }, { x: b.x, y: my });
        const diff = pb.price - pa.price;
        const pct = pa.price ? (diff / pa.price) * 100 : 0;
        const bars = Math.round((this.logicalOf(pb.rt) ?? 0) - (this.logicalOf(pa.rt) ?? 0));
        label(ctx, `${diff >= 0 ? '+' : ''}${this.fmt(diff)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%)\n${bars} bars, ${span(pb.rt - pa.rt)}`, mx, upMove ? Math.min(a.y, b.y) - 4 : Math.max(a.y, b.y) + 4,
          { bg: c, baseline: upMove ? 'bottom' : 'top' });
        break;
      }
      case 'long': case 'short': {
        const long = d.type === 'long';
        const x1 = P[0].x; const x2 = g.xe; const ye = P[0].y;
        const w = x2 - x1;
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(8, 153, 129, 0.18)'; ctx.fillRect(x1, Math.min(ye, g.yt), w, Math.abs(g.yt - ye));
        ctx.fillStyle = 'rgba(242, 54, 69, 0.18)'; ctx.fillRect(x1, Math.min(ye, g.ys), w, Math.abs(g.ys - ye));
        ctx.strokeStyle = '#787b86'; ctx.lineWidth = 1; line({ x: x1, y: ye }, { x: x2, y: ye });
        const entry = d.points[0].price;
        const reward = Math.abs(d.target - entry);
        const risk = Math.abs(entry - d.stop);
        const pct = (p) => `${(((p - entry) / entry) * 100 * (long ? 1 : -1)).toFixed(2)}%`;
        const mid = (x1 + x2) / 2;
        const topIsTarget = long ? g.yt < ye : g.yt < ye;
        label(ctx, `Target ${this.fmt(d.target)} (${pct(d.target).replace(/^(?!-)/, '+')})`, mid, g.yt + (topIsTarget ? -3 : 3), { bg: UP, baseline: topIsTarget ? 'bottom' : 'top' });
        label(ctx, `Stop ${this.fmt(d.stop)} (${pct(d.stop)})`, mid, g.ys + (g.ys > ye ? 3 : -3), { bg: DOWN, baseline: g.ys > ye ? 'top' : 'bottom' });
        if (d.id === this.selectedId || Math.abs(w) > 60) {
          label(ctx, `${long ? 'Long' : 'Short'} ${this.fmt(entry)} · R:R ${risk ? (reward / risk).toFixed(2) : '—'}`, mid, ye, { bg: this.dark ? 'rgba(30,30,30,0.9)' : 'rgba(60,60,60,0.9)' });
        }
        break;
      }
      default: break;
    }
  }

  paintHandles(ctx, d, g) {
    ctx.save();
    ctx.setLineDash([]);
    for (const h of g.handles) {
      ctx.beginPath();
      ctx.arc(h.x, h.y, HANDLE_R, 0, Math.PI * 2);
      ctx.fillStyle = this.dark ? '#131313' : '#ffffff';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = ['long', 'short', 'fib', 'measure'].includes(d.type) ? '#2962ff' : d.color || '#2962ff';
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Labels on the price and time axes: horizontal lines always, positions' prices, the selected drawing's points. */
  axisLabels() {
    const price = [];
    const time = [];
    if (this.hidden) return { price, time };
    const fmtTime = this.on.formatTime;
    for (const d of this.drawings) {
      const sel = d.id === this.selectedId;
      const c = d.color || '#2962ff';
      if (d.type === 'hline' || d.type === 'hray') price.push(axisView(this.y(d.points[0].price), this.fmt(d.points[0].price), c));
      else if (d.type === 'vline' && fmtTime) time.push(axisView(this.x(d.points[0].rt), fmtTime(d.points[0].rt), c));
      else if (d.type === 'long' || d.type === 'short') {
        if (sel) {
          price.push(axisView(this.y(d.target), this.fmt(d.target), UP));
          price.push(axisView(this.y(d.stop), this.fmt(d.stop), DOWN));
          price.push(axisView(this.y(d.points[0].price), this.fmt(d.points[0].price), '#787b86'));
        }
      } else if (sel && d.type !== 'text') {
        for (const p of d.points) price.push(axisView(this.y(p.price), this.fmt(p.price), '#2962ff'));
        if (fmtTime) for (const p of d.points) time.push(axisView(this.x(p.rt), fmtTime(p.rt), '#2962ff'));
      }
    }
    return { price, time };
  }

  // ---- pointer handling ----
  take(e) {
    this.taking = true;
    e.preventDefault();
    e.stopPropagation();
    try { this.container.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
  }
  block(e) { if (this.taking) e.stopPropagation(); }

  create(type, p) {
    const d = { id: newId(), type, points: [{ rt: p.rt, price: p.price }], color: DEFAULT_COLOR[type] || '#2962ff', width: type === 'fib' ? 1 : 2, dashed: false };
    if (NEEDS[type] >= 2) d.points.push({ rt: p.rt, price: p.price });
    if (type === 'channel') { d.points.push({ rt: p.rt, price: p.price }); d.offset = 0; }
    if (type === 'text') d.text = '';
    if (type === 'long' || type === 'short') {
      const recent = this.bars.slice(-120);
      const a = atr(recent, 14).at(-1) || Math.abs(p.price) * 0.01;
      const s = type === 'long' ? 1 : -1;
      const l = p.logical ?? this.logicalOf(p.rt);
      const visible = this.chart.timeScale().getVisibleLogicalRange();
      const widthBars = Math.max(8, Math.round(visible ? (visible.to - visible.from) / 6 : 20));
      d.end = this.rtOf(l + widthBars);
      d.stop = p.price - s * 1.5 * a;
      d.target = p.price + s * 3 * a;
      d.width = 1;
    }
    return d;
  }

  finish() {
    const { d } = this.draft;
    this.draft = null;
    if (d.type === 'trend' || d.type === 'ray' || d.type === 'extended' || d.type === 'rect' || d.type === 'fib' || d.type === 'measure') {
      const [a, b] = d.points;
      if (a.rt === b.rt && a.price === b.price) { this.redraw(); return; } // a click without a second point
    }
    this.snapshot();
    this.drawings = [...this.drawings, d];
    this.selectedId = d.id;
    this.changed();
    this.on.select?.(d);
    this.on.toolDone?.();
    if (d.type === 'text') this.on.editText?.(d, true);
  }

  onDown(e) {
    if (e.button !== 0 || this.hidden) return;
    const p = this.local(e);
    if (!p) return;
    if (this.tool !== 'cursor') {
      this.take(e);
      const pt = this.pointAt(p.x, p.y);
      if (!pt) return;
      if (!this.draft) {
        const d = this.create(this.tool, pt);
        this.draft = { d, stage: NEEDS[this.tool] === 1 ? 1 : 1, down: p, moved: false };
      } else {
        this.setStage(pt);
        this.draft.stage++;
        this.draft.down = p;
        this.draft.moved = false;
      }
      this.redraw();
      return;
    }
    const hit = this.hitAt(p.x, p.y);
    if (hit) {
      this.take(e);
      if (hit.id !== this.selectedId) this.select(hit.id);
      const d = this.selected;
      this.drag = { id: hit.id, part: hit.part, start: p, startPt: this.pointAt(p.x, p.y, { snap: false }), orig: clone(d), before: clone(this.drawings), moved: false };
      return;
    }
    if (this.selectedId) this.select(null); // and the chart pans as usual
  }

  /** The point being placed follows the pointer. */
  setStage(pt) {
    const { d, stage } = this.draft;
    if (d.type === 'channel' && stage >= 2) {
      // the third point sets the channel's width: its distance from the first line, in price
      const [a, b] = d.points;
      const la = this.logicalOf(a.rt);
      const lb = this.logicalOf(b.rt);
      const t = lb !== la ? (pt.logical - la) / (lb - la) : 0;
      d.offset = pt.price - (a.price + (b.price - a.price) * t);
      d.points[2] = { rt: pt.rt, price: pt.price };
      return;
    }
    for (let i = stage; i < d.points.length; i++) d.points[i] = { rt: pt.rt, price: pt.price };
  }

  onMove(e) {
    if (this.draft) {
      const p = this.local(e);
      if (!p) return;
      const pt = this.pointAt(p.x, p.y);
      if (!pt) return;
      if (Math.hypot(p.x - this.draft.down.x, p.y - this.draft.down.y) > 4) this.draft.moved = true;
      if (NEEDS[this.draft.d.type] > 1) { this.setStage(pt); this.redraw(); }
      return;
    }
    if (!this.drag) return;
    const p = this.local(e) || this.clampLocal(e);
    if (!p) return;
    const pt = this.pointAt(p.x, p.y, { snap: true });
    const free = this.pointAt(p.x, p.y, { snap: false });
    if (!pt || !free) return;
    if (Math.hypot(p.x - this.drag.start.x, p.y - this.drag.start.y) > 2) this.drag.moved = true;
    const d = this.drawings.find((x) => x.id === this.drag.id);
    if (!d) return;
    const o = this.drag.orig;
    const dL = Math.round(free.logical - this.drag.startPt.logical);
    const dP = free.price - this.drag.startPt.price;
    const shift = (q) => ({ rt: this.rtOf((this.logicalOf(q.rt) ?? 0) + dL), price: q.price + dP });
    const part = this.drag.part;
    if (part === 'body') {
      d.points = o.points.map(shift);
      if (d.type === 'hline') d.points = [{ rt: o.points[0].rt, price: o.points[0].price + dP }];
      if (d.type === 'vline') d.points = [{ rt: shift(o.points[0]).rt, price: o.points[0].price }];
      if (o.end != null) { d.end = this.rtOf((this.logicalOf(o.end) ?? 0) + dL); d.target = o.target + dP; d.stop = o.stop + dP; }
    } else {
      const k = Number(part.slice(1));
      if (d.type === 'long' || d.type === 'short') {
        if (k === 0) d.points = [{ rt: pt.rt, price: pt.price }];
        else if (k === 1) d.target = pt.price;
        else if (k === 2) d.stop = pt.price;
        else d.end = pt.rt;
      } else if (d.type === 'channel' && k === 2) {
        const [a, b] = d.points;
        const la = this.logicalOf(a.rt);
        const lb = this.logicalOf(b.rt);
        const t = lb !== la ? (free.logical - la) / (lb - la) : 0;
        d.offset = free.price - (a.price + (b.price - a.price) * t);
      } else if (d.type === 'rect' && k >= 2) {
        if (k === 2) { d.points[0] = { ...d.points[0], rt: pt.rt }; d.points[1] = { ...d.points[1], price: pt.price }; }
        else { d.points[1] = { ...d.points[1], rt: pt.rt }; d.points[0] = { ...d.points[0], price: pt.price }; }
      } else if (d.type === 'hline') d.points = [{ rt: o.points[0].rt, price: pt.price }];
      else if (d.type === 'vline') d.points = [{ rt: pt.rt, price: o.points[0].price }];
      else if (d.points[k]) d.points[k] = { rt: pt.rt, price: pt.price };
    }
    this.redraw();
  }

  /** A pointer position clamped into the main pane (dragging past its edge). */
  clampLocal(e) {
    const el = this.chart.panes()[0]?.getHTMLElement();
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const { width, height } = this.size();
    return { x: Math.max(0, Math.min(width, e.clientX - r.left)), y: Math.max(0, Math.min(height, e.clientY - r.top)) };
  }

  onUp(e) {
    const wasTaking = this.taking;
    this.taking = false;
    if (wasTaking) { try { this.container.releasePointerCapture(e.pointerId); } catch { /* released */ } }
    if (this.draft) {
      const need = NEEDS[this.draft.d.type];
      if (need === 1) { this.finish(); return; }
      // press-and-drag places the next point where the pointer was let go
      if (this.draft.moved) {
        const p = this.local(e) || this.clampLocal(e);
        const pt = p && this.pointAt(p.x, p.y);
        if (pt) this.setStage(pt);
        this.draft.stage++;
        this.draft.moved = false;
        this.draft.down = p || this.draft.down;
      }
      if (this.draft.stage >= need) this.finish();
      else this.redraw();
      return;
    }
    if (this.drag) {
      const { moved, before } = this.drag;
      this.drag = null;
      if (moved) {
        this.undoStack.push(before);
        if (this.undoStack.length > 50) this.undoStack.shift();
        this.changed();
        this.on.select?.(this.selected && { ...this.selected });
      }
    }
  }

  onDblClick(e) {
    if (this.tool !== 'cursor') return;
    const p = this.local(e);
    if (!p) return;
    const hit = this.hitAt(p.x, p.y);
    const d = hit && this.drawings.find((x) => x.id === hit.id);
    if (d?.type === 'text') { e.stopPropagation(); this.on.editText?.(d, false); }
  }

  /** Where a drawing's first point is on screen (for the text editor), relative to the main pane. */
  screenOf(d) {
    const p = d?.points?.[0];
    return p ? { x: this.x(p.rt), y: this.y(p.price) } : null;
  }
}

function pointInQuad(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i]; const b = pts[j];
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y || 1e-9) + a.x) inside = !inside;
  }
  return inside;
}

/** Drawings read back from storage: anything malformed is left out. */
export function cleanDrawings(list) {
  if (!Array.isArray(list)) return [];
  const okPt = (p) => p && Number.isFinite(p.rt) && Number.isFinite(p.price);
  return list.filter((d) => d && NEEDS[d.type] && Array.isArray(d.points) && d.points.length >= NEEDS[d.type] && d.points.every(okPt)
    && (!['long', 'short'].includes(d.type) || (Number.isFinite(d.end) && Number.isFinite(d.target) && Number.isFinite(d.stop))))
    .slice(0, 300);
}
