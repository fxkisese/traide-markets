import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  createChart, CandlestickSeries, BarSeries, LineSeries, AreaSeries, HistogramSeries, CrosshairMode, LineStyle, LineType, ColorType, PriceScaleMode,
} from 'lightweight-charts';
import { Activity, Camera, ChartCandlestick, ChevronDown, Maximize2, Minimize2, RotateCcw, Undo2, Trash2, Eye, EyeOff, Settings2, X } from 'lucide-react';
import { priceStore } from './priceEngine';
import { useCandles, useIntradayCandles, useLivePrice, useMarketStatus } from './useLivePrice';
import TradingViewChart from './TradingViewChart';
import ChartToolbar, { TOOL_KEYS } from './chart/ChartToolbar';
import { IndicatorPicker, IndicatorSettings } from './chart/IndicatorPicker';
import { INDICATORS, makeIndicator, cleanIndicators, defaultIndicators, plotColor, plotWidth, UP, DOWN } from './chart/indicators';
import { DrawingEngine, cleanDrawings, COLORS, drawingLabel } from './chart/drawings';
import { ZonesPrimitive, BandFill } from './chart/primitives';
import { TIMEFRAMES, TF, isIntraday, fromDaily, fromIntraday, groupDaily, heikinAshi, barStep, futureTimes, dayKey, formatChartTime } from './chart/timeframes';
import { sessionOf } from '../../lib/candles';
import { Segmented } from '../ui';
import { cn, fmtNum } from '../../lib/utils';

/**
 * The analysis chart, drawn with TradingView's Lightweight Charts: timeframes from 1 minute to
 * 1 month, candles / hollow / Heikin Ashi / bars / line / area, an indicator library (overlays and
 * panes, src/components/market/chart/indicators.js), drawing tools (chart/drawings.js), linear,
 * log and percent scales, full screen and a PNG snapshot.
 *
 * Daily candles are trading sessions (src/lib/candles.js) with the current one moving with live
 * prices; intraday candles come from GET /api/market/candles, their last bar moving the same way.
 * Volume is shown only where it is real exchange volume (stocks, crypto), not for forex or spot metals.
 *
 * Saved in localStorage: per chart layout (layoutKey) the timeframe, chart type, scale and
 * indicators; per instrument the drawings.
 *
 * Chart source: Traide (this chart), TradingView (their widget, for instruments with a `tv` symbol),
 * or Auto: this chart while its prices are real-time (or the market is closed) and it has candles
 * for the timeframe, TradingView's otherwise.
 */
const SOURCES = [{ value: 'auto', label: 'Auto' }, { value: 'traide', label: 'Traide' }, { value: 'tv', label: 'TradingView' }];
const SOURCE_KEY = 'traide:chartSource';
const readSource = () => {
  try { const v = localStorage.getItem(SOURCE_KEY); return SOURCES.some((s) => s.value === v) ? v : 'auto'; } catch { return 'auto'; }
};
const load = (key) => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } };
const save = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private mode or full */ } };

/**
 * Auto mode's choice, with patience so it does not flicker: a first look waits a few seconds for a
 * real-time price when one may be coming; later it moves to TradingView after 8 s of delayed prices
 * and back after 15 s of live ones.
 */
function useAutoView(ticker, want, ready, canTick) {
  const [auto, setAuto] = useState({ ticker, view: null });
  const current = auto.ticker === ticker ? auto.view : null;
  useEffect(() => {
    if (!ready || current === want) return undefined;
    const delay = current == null ? (want === 'traide' || !canTick ? 0 : 6000) : want === 'tv' ? 8000 : 15000;
    const id = setTimeout(() => setAuto({ ticker, view: want }), delay);
    return () => clearTimeout(id);
  }, [ticker, want, ready, current]); // eslint-disable-line react-hooks/exhaustive-deps
  return current ?? 'traide';
}

const RANGES = { '1M': 22, '3M': 66, '6M': 130, '1Y': 260, All: 0 };
const CHART_TYPES = [
  { value: 'candles', label: 'Candles' }, { value: 'hollow', label: 'Hollow candles' }, { value: 'ha', label: 'Heikin Ashi' },
  { value: 'bars', label: 'Bars' }, { value: 'line', label: 'Line' }, { value: 'area', label: 'Area' },
];
const SCALES = [{ value: 'normal', label: 'Lin' }, { value: 'log', label: 'Log' }, { value: 'percent', label: '%' }];
const PANE_H = 120;
const THEME = {
  light: { text: '#6b6b6b', grid: 'rgba(0, 0, 0, 0.05)', cross: '#9a9a9a', label: '#404040', sep: 'rgba(0, 0, 0, 0.1)', level: 'rgba(0, 0, 0, 0.25)', bg: '#ffffff' },
  dark: { text: '#8b8b8b', grid: 'rgba(255, 255, 255, 0.05)', cross: '#6b6b6b', label: '#2e2e2e', sep: 'rgba(255, 255, 255, 0.08)', level: 'rgba(255, 255, 255, 0.22)', bg: '#131313' },
};

const isDark = () => typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
function useDark() {
  const [dark, setDark] = useState(isDark);
  useEffect(() => {
    const on = () => setDark(isDark());
    window.addEventListener('traide:themeapplied', on);
    return () => window.removeEventListener('traide:themeapplied', on);
  }, []);
  return dark;
}

const fmtDate = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const fmtVolume = (v) => (v >= 1e9 ? `${(v / 1e9).toFixed(2)}B` : v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}K` : String(Math.round(v)));
const fmtTime = (iso) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const tzLabel = () => {
  const m = -new Date().getTimezoneOffset();
  return `UTC${m >= 0 ? '+' : '−'}${Math.floor(Math.abs(m) / 60)}${m % 60 ? `:${String(Math.abs(m) % 60).padStart(2, '0')}` : ''}`;
};

/** Where the prices on the chart come from, in a word: Live / Delayed / End of day / Simulated. */
function DataStatus({ q, own = false }) {
  const pre = own ? 'Traide prices: ' : ''; // next to TradingView's chart, whose prices are its own
  if (priceStore.isSimulated) return <span className="chip border-slate-800 text-slate-500">{pre}Simulated</span>;
  if (!q?.real) return <span className="chip border-slate-800 text-slate-500">{pre}No live data</span>;
  const src = q.source ? ` · ${q.source}` : '';
  if (q.status === 'live') {
    return (
      <span className="chip border-emerald-500/30 bg-emerald-500/10 text-emerald-400" title={`Real-time${src}`}>
        <span className="relative mr-1.5 flex h-1.5 w-1.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" /><span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" /></span>
        {pre}Live{src}
      </span>
    );
  }
  if (q.status === 'delayed') return <span className="chip border-amber-500/30 bg-amber-500/10 text-amber-400" title={q.asOf ? `Last price ${fmtTime(q.asOf)}` : undefined}>{pre}{q.marketOpen === false ? 'Market closed' : 'Delayed'}{src}{q.asOf ? ` · ${fmtTime(q.asOf)}` : ''}</span>;
  return <span className="chip border-slate-800 text-slate-400" title="Not real-time: the last daily close">{pre}End of day{src}{q.asOf ? ` · ${fmtDate(String(q.asOf).slice(0, 10))}` : ''}</span>;
}

/** The chart's saved layout: timeframe, chart type, scale, indicators. */
function useLayout(layoutKey, extra) {
  const key = `traide:chart:${layoutKey}`;
  const [layout, setLayout] = useState(() => {
    const s = load(key);
    return {
      tf: TF[s?.tf] ? s.tf : 'D',
      type: CHART_TYPES.some((t) => t.value === s?.type) ? s.type : 'candles',
      scale: SCALES.some((t) => t.value === s?.scale) ? s.scale : 'normal',
      indicators: cleanIndicators(s?.indicators) ?? defaultIndicators(extra),
    };
  });
  const update = useCallback((patch) => setLayout((l) => {
    const next = { ...l, ...(typeof patch === 'function' ? patch(l) : patch) };
    save(key, next);
    return next;
  }), [key]);
  return [layout, update];
}

const priceFormatOf = (format, dp) => (format === 'volume' ? { type: 'volume' } : typeof format === 'number' ? { type: 'price', precision: format, minMove: 1 / 10 ** format } : { type: 'price', precision: dp, minMove: 1 / 10 ** dp });
const valueText = (v, format, dp) => (v == null || !Number.isFinite(v) ? '—' : format === 'volume' ? fmtVolume(v) : fmtNum(v, typeof format === 'number' ? format : dp));

/** One indicator in the legend: its name, values, and (on hover) hide / settings / remove. */
function LegendItem({ inst, values, dp, onToggle, onSettings, onRemove }) {
  const def = INDICATORS[inst.id];
  return (
    <div className="group pointer-events-auto flex max-w-full items-center gap-1.5 rounded px-1 text-xs leading-5 hover:bg-slate-800/50">
      <span className={cn('whitespace-nowrap', inst.hidden ? 'text-slate-600' : 'text-slate-400')}>{def.title(inst.params)}</span>
      {!inst.hidden && (
        <span className="num flex gap-1.5 truncate">
          {def.plots.map((p) => (values?.[p.key] != null ? (
            <span key={p.key} style={{ color: p.colorOf ? values[`${p.key}:color`] || plotColor(inst, p) : plotColor(inst, p) }}>{valueText(values[p.key], def.format, dp)}</span>
          ) : null))}
        </span>
      )}
      <span className="flex items-center opacity-0 transition-opacity group-hover:opacity-100 [@media(hover:none)]:opacity-100">
        <button type="button" title={inst.hidden ? 'Show' : 'Hide'} onClick={() => onToggle(inst.uid)} className="rounded p-0.5 text-slate-500 hover:text-slate-200">{inst.hidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}</button>
        <button type="button" title="Settings" onClick={() => onSettings(inst.uid)} className="rounded p-0.5 text-slate-500 hover:text-slate-200"><Settings2 className="h-3 w-3" /></button>
        <button type="button" title="Remove" onClick={() => onRemove(inst.uid)} className="rounded p-0.5 text-slate-500 hover:text-rose-400"><X className="h-3 w-3" /></button>
      </span>
    </div>
  );
}

/** A small menu button (chart type). */
function Menu({ label, icon: Icon, options, value, onChange, title }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);
  return (
    <div ref={box} className="relative">
      <button type="button" title={title} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}
        className="flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-slate-300 hover:bg-slate-800">
        {Icon && <Icon className="h-4 w-4" />}<span className="hidden sm:inline">{label}</span><ChevronDown className="h-3 w-3 text-slate-500" />
      </button>
      {open && (
        <div role="menu" className="absolute left-0 top-full z-40 mt-1 w-44 rounded-lg border border-slate-800 bg-surface p-1 shadow-pop">
          {options.map((o) => (
            <button key={o.value} type="button" role="menuitemradio" aria-checked={o.value === value} onClick={() => { onChange(o.value); setOpen(false); }}
              className={cn('block w-full rounded-md px-2 py-1.5 text-left text-xs', o.value === value ? 'bg-blue-500/15 text-blue-300' : 'text-slate-300 hover:bg-slate-800')}>
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const IconBtn = ({ title, onClick, children, active, disabled }) => (
  <button type="button" title={title} aria-label={title} aria-pressed={active} disabled={disabled} onClick={onClick}
    className={cn('grid h-7 w-7 place-items-center rounded-md transition-colors disabled:opacity-40', active ? 'bg-blue-500/15 text-blue-400' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100')}>
    {children}
  </button>
);

export default function AdvancedPriceChart({
  ticker, height = 360, defaultRange = '3M', zones = [], showControls = true, levels = [], layoutKey = 'default', defaultIndicators: extraIndicators = [],
}) {
  const [layout, setLayout] = useLayout(layoutKey, extraIndicators);
  const { tf, type, scale, indicators } = layout;
  const [range, setRange] = useState(RANGES[defaultRange] != null ? defaultRange : '3M');
  const [hover, setHover] = useState(null); // logical index under the crosshair
  const [tool, setTool] = useState('cursor');
  const [magnet, setMagnet] = useState(false);
  const [drawingsHidden, setDrawingsHidden] = useState(false);
  const [drawCount, setDrawCount] = useState(0);
  const [selected, setSelected] = useState(null); // the selected drawing
  const [editing, setEditing] = useState(null); // { id, text, x, y, isNew }
  const [picker, setPicker] = useState(false);
  const [settingsFor, setSettingsFor] = useState(null);
  const [full, setFull] = useState(false);
  const [paneTops, setPaneTops] = useState([]);
  const [canUndo, setCanUndo] = useState(false);

  const q = useLivePrice(ticker);
  const daily = useCandles(ticker);
  const intraTf = isIntraday(tf) ? tf : null;
  const intra = useIntradayCandles(ticker, intraTf);
  const market = useMarketStatus();
  const dark = useDark();
  const dp = q?.dp ?? 2;
  const session = useMemo(() => sessionOf(q || {}), [q?.cls, q?.market]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- source (Traide / TradingView / Auto) ----
  const [source, setSourceState] = useState(readSource);
  const setSource = (v) => { setSourceState(v); try { localStorage.setItem(SOURCE_KEY, v); } catch { /* private mode */ } };
  const tv = q?.tv || null;
  const ownOk = priceStore.isSimulated || (q?.real && (q.status === 'live' || q.marketOpen === false));
  const intraMissing = !!intraTf && ['empty', 'error'].includes(intra.status);
  const intraLoading = !!intraTf && ['idle', 'loading'].includes(intra.status);
  const noData = intraTf ? intraMissing : !daily.length;
  const want = !tv ? 'traide' : noData ? 'tv' : ownOk ? 'traide' : 'tv';
  const autoView = useAutoView(`${ticker}|${intraTf || 'D'}`, want, market.mode !== 'loading' && !intraLoading, !!q?.tick);
  const view = !tv ? 'traide' : source === 'auto' ? autoView : source;
  const onTv = view === 'tv';

  // ---- bars on the chart ----
  const rawBars = useMemo(() => {
    if (intraTf) return fromIntraday(intra.bars);
    if (tf === 'W' || tf === 'M') return fromDaily(groupDaily(daily, tf));
    return fromDaily(daily);
  }, [intraTf, intra.bars, tf, daily]);
  const bars = useMemo(() => (type === 'ha' ? heikinAshi(rawBars) : rawBars), [rawBars, type]);
  const hasVolume = useMemo(() => bars.slice(-80).some((b) => b.volume > 0), [bars]);
  const step = useMemo(() => barStep(rawBars, tf), [rawBars, tf]);

  const visible = useMemo(() => indicators.filter((x) => !x.hidden && INDICATORS[x.id]), [indicators]);
  const panes = useMemo(() => visible.filter((x) => INDICATORS[x.id].place === 'pane'), [visible]);
  const computed = useMemo(() => {
    const ctx = {
      session,
      dayKey: (b) => dayKey(b, session),
      weekOf: (d) => { const x = new Date(`${d}T12:00:00Z`); return new Date(x.getTime() - ((x.getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10); },
    };
    const out = {};
    for (const inst of visible) {
      try { out[inst.uid] = INDICATORS[inst.id].calc(bars, inst.params, ctx); } catch (e) { out[inst.uid] = {}; console.warn('[chart] indicator failed', inst.id, e); }
    }
    return out;
  }, [bars, visible, session]);

  const wrapRef = useRef(null);
  const boxRef = useRef(null);
  const api = useRef(null);
  const shown = useRef({ key: null, bars: null });
  const barsRef = useRef(bars);
  barsRef.current = bars;

  useEffect(() => priceStore.focus(ticker), [ticker]); // ticks every few seconds while on screen and live

  // ---- chart: created once, removed on unmount ----
  useEffect(() => {
    const chart = createChart(boxRef.current, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: 'transparent' }, fontSize: 11, fontFamily: "'Inter Variable', Inter, system-ui, sans-serif", attributionLogo: true, panes: { enableResize: true } },
      rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.1, bottom: 0.08 } },
      timeScale: { borderVisible: false, rightOffset: 6, minBarSpacing: 0.5 },
      crosshair: { mode: CrosshairMode.Normal },
      handleScroll: { vertTouchDrag: false }, // let the page scroll on phones
    });
    const zonesLayer = new ZonesPrimitive();
    const engine = new DrawingEngine({
      chart,
      container: boxRef.current,
      on: {
        change: (list) => { setDrawCount(list.length); setCanUndo(engine.undoStack.length > 0); saveDrawings(); },
        select: (d) => setSelected(d ? { ...d } : null),
        toolDone: () => setTool('cursor'),
        editText: (d, isNew) => openEditor(d, isNew),
        formatTime: (rt) => formatChartTime(api.current?.tfNow && TF[api.current.tfNow]?.daily ? rt : rt - new Date(rt * 1000).getTimezoneOffset() * 60, api.current?.tfNow || 'D'),
      },
    });
    const onMove = (p) => setHover(p.logical != null && p.point ? Math.round(p.logical) : null);
    chart.subscribeCrosshairMove(onMove);
    api.current = { chart, engine, zonesLayer, main: null, mainType: null, levelLines: [], ind: new Map(), needFull: true, tfNow: 'D', ticker: null };
    return () => {
      chart.unsubscribeCrosshairMove(onMove);
      engine.destroy();
      chart.remove();
      api.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- drawings: per instrument, saved as they change ----
  const saveTimer = useRef(null);
  const drawKey = `traide:drawings:${ticker}`;
  const drawKeyRef = useRef(drawKey);
  drawKeyRef.current = drawKey;
  function saveDrawings() {
    clearTimeout(saveTimer.current);
    const key = drawKeyRef.current;
    saveTimer.current = setTimeout(() => { const e = api.current?.engine; if (e) save(key, e.drawings); }, 250);
  }
  useEffect(() => {
    const e = api.current?.engine;
    if (!e) return;
    clearTimeout(saveTimer.current);
    const list = cleanDrawings(load(drawKey));
    e.setDrawings(list);
    setDrawCount(list.length);
    setSelected(null);
    setCanUndo(false);
    setEditing(null);
  }, [drawKey]);
  useEffect(() => () => { // leaving: what is pending is saved now
    clearTimeout(saveTimer.current);
    const e = api.current?.engine;
    if (e) save(drawKeyRef.current, e.drawings);
  }, []);

  useEffect(() => { api.current?.engine.setTool(tool); }, [tool]);
  useEffect(() => { api.current?.engine.setMagnet(magnet); }, [magnet]);
  useEffect(() => { api.current?.engine.setHidden(drawingsHidden); }, [drawingsHidden]);

  function openEditor(d, isNew) {
    const e = api.current?.engine;
    const at = e?.screenOf(d);
    if (!at || at.x == null || at.y == null) return;
    setEditing({ id: d.id, text: d.text || '', x: at.x, y: at.y, isNew });
  }
  const commitEditor = (ed = editing) => {
    if (!ed) return;
    const e = api.current?.engine;
    if (e) {
      if (!ed.text.trim()) { if (ed.isNew) e.remove(ed.id); } else e.update(ed.id, { text: ed.text.trim().slice(0, 200) });
    }
    setEditing(null);
  };

  // ---- theme ----
  useEffect(() => {
    const t = dark ? THEME.dark : THEME.light;
    api.current?.chart.applyOptions({
      layout: { textColor: t.text, panes: { separatorColor: t.sep, separatorHoverColor: dark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.15)' } },
      grid: { vertLines: { color: t.grid }, horzLines: { color: t.grid } },
      crosshair: { vertLine: { color: t.cross, labelBackgroundColor: t.label }, horzLine: { color: t.cross, labelBackgroundColor: t.label } },
    });
    api.current?.engine.setDark(dark);
    if (api.current) api.current.needFull = true; // level lines take the theme's colour on the next build
  }, [dark]);

  // ---- prices with the instrument's decimals; times in the timeframe's format ----
  useEffect(() => {
    const a = api.current;
    if (!a) return;
    a.tfNow = tf;
    a.chart.applyOptions({
      localization: { priceFormatter: (p) => fmtNum(p, dp), timeFormatter: (t) => formatChartTime(t, tf) },
      timeScale: { timeVisible: isIntraday(tf), secondsVisible: false },
    });
    a.engine.setFormat((p) => fmtNum(p, dp));
  }, [dp, tf]);

  // ---- the main series, made again when the chart type changes ----
  useEffect(() => {
    const a = api.current;
    if (!a) return;
    const kind = type === 'bars' ? 'bars' : type === 'line' ? 'line' : type === 'area' ? 'area' : 'candles';
    const fmt = { priceFormat: { type: 'price', precision: dp, minMove: 1 / 10 ** dp }, priceLineStyle: LineStyle.Dashed };
    let s;
    if (kind === 'bars') s = a.chart.addSeries(BarSeries, { ...fmt, upColor: UP, downColor: DOWN, thinBars: false }, 0);
    else if (kind === 'line') s = a.chart.addSeries(LineSeries, { ...fmt, color: '#2962ff', lineWidth: 2 }, 0);
    else if (kind === 'area') s = a.chart.addSeries(AreaSeries, { ...fmt, lineWidth: 2 }, 0);
    else {
      const hollow = type === 'hollow';
      s = a.chart.addSeries(CandlestickSeries, {
        ...fmt, upColor: hollow ? 'rgba(0,0,0,0)' : UP, downColor: DOWN, borderVisible: hollow, borderUpColor: UP, borderDownColor: DOWN, wickUpColor: UP, wickDownColor: DOWN,
      }, 0);
    }
    const old = a.main;
    if (old) {
      a.levelLines.forEach((l) => { try { old.removePriceLine(l); } catch { /* gone */ } });
      try { old.detachPrimitive(a.zonesLayer); } catch { /* not attached */ }
    }
    a.main = s;
    a.mainType = kind;
    s.attachPrimitive(a.zonesLayer);
    a.engine.setSeries(s);
    if (old) a.chart.removeSeries(old); // after the new one is in pane 0, so the pane stays
    a.levelLines = [];
    a.levelKey = null;
    a.needFull = true;
  }, [type]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const a = api.current;
    a?.main?.applyOptions({ priceFormat: { type: 'price', precision: dp, minMove: 1 / 10 ** dp } });
  }, [dp, type]);

  // ---- price scale: linear, log, percent ----
  useEffect(() => {
    api.current?.chart.priceScale('right').applyOptions({ mode: scale === 'log' ? PriceScaleMode.Logarithmic : scale === 'percent' ? PriceScaleMode.Percentage : PriceScaleMode.Normal });
  }, [scale]);

  // ---- indicator series: built again when indicators are added, removed or restyled ----
  const structKey = JSON.stringify([visible.map((x) => [x.uid, x.id, x.colors, x.widths]), dp, dark, type]);
  useEffect(() => {
    const a = api.current;
    if (!a) return;
    const { chart } = a;
    for (const e of a.ind.values()) {
      for (const f of e.fills) { try { f.host.detachPrimitive(f.prim); } catch { /* removed */ } }
      for (const s of Object.values(e.series)) chart.removeSeries(s);
    }
    a.ind = new Map();
    const t = dark ? THEME.dark : THEME.light;
    let pane = 0;
    let volume = false;
    for (const inst of visible) {
      const def = INDICATORS[inst.id];
      const paneIndex = def.place === 'pane' ? ++pane : 0;
      const fmt = priceFormatOf(def.format, dp);
      const series = {};
      for (const p of def.plots) {
        const color = plotColor(inst, p);
        const common = {
          priceFormat: fmt, priceLineVisible: false, crosshairMarkerVisible: false, title: '',
          // values on the price scale: averages and pane indicators; bands, the cloud and SAR dots would only crowd it
          lastValueVisible: def.place === 'pane' || (def.place === 'main' && !def.fills && def.id !== 'psar'),
          ...(def.place === 'volume' ? { priceScaleId: 'vol' } : {}),
          ...(def.range ? { autoscaleInfoProvider: () => ({ priceRange: { minValue: def.range[0], maxValue: def.range[1] } }) } : {}),
        };
        let s;
        if (p.type === 'hist') s = chart.addSeries(HistogramSeries, { ...common, color, base: 0 }, paneIndex);
        else {
          const opts = { ...common, color, lineWidth: plotWidth(inst, p), lineStyle: p.dashed ? LineStyle.Dashed : LineStyle.Solid };
          if (p.type === 'dots') Object.assign(opts, { lineVisible: false, pointMarkersVisible: true, pointMarkersRadius: 1.5 });
          if (p.type === 'step') opts.lineType = LineType.WithSteps;
          s = chart.addSeries(LineSeries, opts, paneIndex);
        }
        series[p.key] = s;
      }
      if (def.place === 'volume') {
        volume = true;
        Object.values(series)[0]?.priceScale().applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
      }
      const host = Object.values(series)[0];
      const fills = (def.fills || []).map((f) => {
        const prim = new BandFill(chart, f);
        host.attachPrimitive(prim);
        return { prim, host, spec: f };
      });
      if (host) for (const lv of def.levels || []) host.createPriceLine({ price: lv.value, color: t.level, lineWidth: 1, lineStyle: lv.faint ? LineStyle.Dotted : LineStyle.Dashed, axisLabelVisible: false });
      a.ind.set(inst.uid, { inst, def, series, fills, paneIndex });
    }
    a.volume = volume;
    // Panes below: the main chart keeps its height, each pane PANE_H (they can be dragged).
    const list = chart.panes();
    list[0]?.setStretchFactor(height);
    for (let i = 1; i < list.length; i++) list[i].setStretchFactor(PANE_H);
    a.needFull = true;
  }, [structKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- data: everything when the instrument, timeframe or indicators change; a live tick only moves the last bar ----
  const dataKey = `${ticker}|${tf}`;
  useEffect(() => {
    const a = api.current;
    if (!a?.main) return;
    const prev = shown.current;
    const n = bars.length;
    const pb = prev.bars;
    const tickOnly = !a.needFull && prev.key === dataKey && pb && n >= 2 && (n === pb.length || n === pb.length + 1)
      && pb[0].rt === bars[0].rt && pb[n - 2]?.rt === bars[n - 2].rt && pb[n - 2].close === bars[n - 2].close;
    const mainPoint = (b) => (a.mainType === 'line' || a.mainType === 'area' ? { time: b.time, value: b.close } : { time: b.time, open: b.open, high: b.high, low: b.low, close: b.close });
    const ahead = new Map(); // indicators drawn ahead of price need times after the last bar
    const timeAt = (i) => {
      if (i < n) return bars[i].time;
      if (!ahead.has('t')) ahead.set('t', futureTimes(bars, tf, 60, session.kind === 'crypto'));
      return ahead.get('t')[i - n]?.time;
    };
    const pointsOf = (vals, p) => {
      const out = [];
      const len = vals?.length || 0;
      for (let i = 0; i < len; i++) {
        const time = timeAt(i);
        if (time == null) break;
        const v = vals[i];
        if (v == null || !Number.isFinite(v)) { out.push({ time }); continue; }
        out.push(p.colorOf ? { time, value: v, color: p.colorOf(i, vals, bars) } : { time, value: v });
      }
      return out;
    };
    if (tickOnly) {
      a.main.update(mainPoint(bars[n - 1]));
      for (const e of a.ind.values()) {
        const out = computed[e.inst.uid] || {};
        const shifted = !!e.def.ahead || e.def.id === 'ichimoku';
        for (const p of e.def.plots) {
          const s = e.series[p.key];
          const vals = out[p.key];
          if (!s || !vals) continue;
          if (shifted) { s.setData(pointsOf(vals, p)); continue; }
          const v = vals[n - 1];
          const time = bars[n - 1].time;
          s.update(v == null || !Number.isFinite(v) ? { time } : p.colorOf ? { time, value: v, color: p.colorOf(n - 1, vals, bars) } : { time, value: v });
        }
        for (const f of e.fills) f.prim.set(typeof f.spec.a === 'number' ? f.spec.a : out[f.spec.a], typeof f.spec.b === 'number' ? f.spec.b : out[f.spec.b]);
      }
    } else {
      a.main.setData(bars.map(mainPoint));
      for (const e of a.ind.values()) {
        const out = computed[e.inst.uid] || {};
        for (const p of e.def.plots) e.series[p.key]?.setData(pointsOf(out[p.key], p));
        for (const f of e.fills) f.prim.set(typeof f.spec.a === 'number' ? f.spec.a : out[f.spec.a], typeof f.spec.b === 'number' ? f.spec.b : out[f.spec.b]);
      }
      a.chart.priceScale('right').applyOptions({ scaleMargins: { top: 0.1, bottom: a.volume && hasVolume ? 0.22 : 0.08 } });
      if (prev.key !== dataKey || !pb?.length) showRange(range);
    }
    if (a.mainType === 'area') {
      const up = n > 1 ? bars[n - 1].close >= bars[0].close : true;
      const c = up ? UP : DOWN;
      a.main.applyOptions({ lineColor: c, topColor: `${c}4d`, bottomColor: `${c}00` });
    }
    a.engine.setBars(rawBars, step);
    a.needFull = false;
    shown.current = { key: dataKey, bars };
    if (prev.key !== dataKey) setHover(null);
  }, [dataKey, bars, computed, structKey]); // eslint-disable-line react-hooks/exhaustive-deps

  /** The default view for the timeframe: the chosen range on daily charts, the last 150 bars otherwise. */
  function showRange(r = range) {
    const a = api.current;
    const len = barsRef.current.length;
    if (!a || !len) return;
    const want = tf === 'D' ? RANGES[r] : tf === 'W' ? (RANGES[r] ? Math.max(26, Math.ceil(RANGES[r] / 5)) : 0) : tf === 'M' ? 0 : 150;
    if (!want) { a.chart.timeScale().fitContent(); return; }
    a.chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, len - want) - 0.5, to: len - 1 + 6 });
  }
  const resetView = () => {
    api.current?.chart.priceScale('right').applyOptions({ autoScale: true });
    for (const p of api.current?.chart.panes() || []) p.priceScale('right')?.applyOptions({ autoScale: true });
    showRange();
  };
  useEffect(() => { showRange(range); }, [range]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- pivots and zones ----
  const levelKey = JSON.stringify([levels.map((l) => [l.value, l.label, l.color]), type]);
  useEffect(() => {
    const a = api.current;
    if (!a?.main || a.levelKey === levelKey) return;
    a.levelLines.forEach((l) => { try { a.main.removePriceLine(l); } catch { /* gone */ } });
    a.levelLines = levels.filter((l) => Number.isFinite(l.value)).map((l) => a.main.createPriceLine({
      price: l.value, color: l.color, lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true, title: l.label,
    }));
    a.levelKey = levelKey;
  }, [levelKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const zoneKey = JSON.stringify(zones.slice(-4).map((z) => [z.type, z.price_low, z.price_high]));
  useEffect(() => { api.current?.zonesLayer.set(tf === 'D' ? zones.slice(-4) : []); }, [zoneKey, tf]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- legends of the panes below sit at each pane's top ----
  const measurePanes = useCallback(() => {
    const a = api.current;
    const box = boxRef.current;
    if (!a || !box) return;
    const top = box.getBoundingClientRect().top;
    const tops = a.chart.panes().map((p) => { const el = p.getHTMLElement(); return el ? el.getBoundingClientRect().top - top : 0; });
    setPaneTops((old) => (old.length === tops.length && old.every((v, i) => Math.abs(v - tops[i]) < 0.5) ? old : tops));
  }, []);
  useLayoutEffect(() => { const id = requestAnimationFrame(measurePanes); return () => cancelAnimationFrame(id); }, [structKey, full, height, measurePanes, onTv]);
  useEffect(() => {
    const box = boxRef.current;
    if (!box || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => requestAnimationFrame(measurePanes));
    ro.observe(box);
    const up = () => requestAnimationFrame(measurePanes); // after a pane separator is dragged
    box.addEventListener('pointerup', up);
    return () => { ro.disconnect(); box.removeEventListener('pointerup', up); };
  }, [measurePanes]);

  // ---- full screen: the browser's own where it has one, else the window ----
  const toggleFull = () => {
    const el = wrapRef.current;
    if (!el) return;
    if (full) {
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
      setFull(false);
      return;
    }
    if (el.requestFullscreen && document.fullscreenEnabled) el.requestFullscreen().then(() => setFull(true)).catch(() => setFull(true));
    else setFull(true);
  };
  useEffect(() => {
    const on = () => { if (!document.fullscreenElement && full) setFull(false); };
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, [full]);
  useEffect(() => {
    if (!full || document.fullscreenElement) return undefined;
    // Without the browser's full screen (iPhone, some app web views) the chart covers the window
    // with position: fixed. A parent with a transform, filter or a finished fade-in animation would
    // hold it inside that parent (and under the header), so those are switched off meanwhile.
    const lifted = [];
    for (let e = wrapRef.current?.parentElement; e && e !== document.body; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.animationName !== 'none' || s.transform !== 'none' || s.filter !== 'none' || s.willChange !== 'auto' || (s.contain && s.contain !== 'none') || (s.backdropFilter && s.backdropFilter !== 'none')) {
        lifted.push([e, { transform: e.style.transform, filter: e.style.filter, willChange: e.style.willChange, contain: e.style.contain, backdropFilter: e.style.backdropFilter }]);
        Object.assign(e.style, { animation: 'none', transform: 'none', filter: 'none', willChange: 'auto', contain: 'none', backdropFilter: 'none' });
      }
    }
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = before;
      // the fade-in animation stays off: it has played, and playing it again would flash the page
      for (const [e, style] of lifted) Object.assign(e.style, style);
    };
  }, [full]);

  // ---- keyboard: while the pointer is over the chart, or it has focus, or is full screen ----
  const activeRef = useRef(false);
  useEffect(() => {
    const down = (e) => { activeRef.current = !!wrapRef.current?.contains(e.target); };
    document.addEventListener('pointerdown', down, true);
    return () => document.removeEventListener('pointerdown', down, true);
  }, []);
  useEffect(() => {
    const onKey = (e) => {
      if (!activeRef.current && !full) return;
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) || e.target?.isContentEditable;
      if (typing) return;
      const eng = api.current?.engine;
      if (e.key === 'Escape') {
        if (picker || settingsFor) return; // the panel closes itself
        if (eng?.cancel()) { e.preventDefault(); return; }
        if (tool !== 'cursor') { setTool('cursor'); e.preventDefault(); return; }
        if (full) { toggleFull(); e.preventDefault(); }
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && eng?.removeSelected()) { e.preventDefault(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) { if (eng?.undo()) e.preventDefault(); return; }
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const t = TOOL_KEYS[e.code?.startsWith('Key') ? e.code.slice(3).toLowerCase() : e.key.toLowerCase()];
        if (t) { setTool(t); e.preventDefault(); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }); // every render: reads the latest state

  // ---- snapshot ----
  const snapshot = () => {
    const a = api.current;
    if (!a) return;
    const shot = a.chart.takeScreenshot(true, false);
    const ratio = shot.width / Math.max(1, boxRef.current.clientWidth);
    const head = Math.round(28 * ratio);
    const c = document.createElement('canvas');
    c.width = shot.width;
    c.height = shot.height + head;
    const ctx = c.getContext('2d');
    ctx.fillStyle = dark ? THEME.dark.bg : THEME.light.bg;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(shot, 0, head);
    ctx.fillStyle = dark ? '#e5e5e5' : '#262626';
    ctx.font = `600 ${Math.round(13 * ratio)}px Inter, system-ui, sans-serif`;
    ctx.textBaseline = 'middle';
    const last = bars.at(-1);
    ctx.fillText(`${q?.label || ticker} · ${TF[tf].name}${last ? ` · ${fmtNum(last.close, dp)}` : ''}`, 10 * ratio, head / 2);
    ctx.textAlign = 'right';
    ctx.font = `${Math.round(11 * ratio)}px Inter, system-ui, sans-serif`;
    ctx.fillStyle = '#8b8b8b';
    ctx.fillText(`Traide Markets · ${new Date().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}`, c.width - 10 * ratio, head / 2);
    c.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${String(q?.label || ticker).replace(/[^\w.-]+/g, '_')}-${tf}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, 'image/png');
  };

  // ---- indicators ----
  const updateIndicators = (fn) => setLayout((l) => ({ indicators: fn(l.indicators) }));
  const addIndicator = (id) => {
    const inst = makeIndicator(id);
    if (inst) updateIndicators((list) => [...list, inst]);
  };
  const toggleIndicator = (uid) => updateIndicators((list) => list.map((x) => (x.uid === uid ? { ...x, hidden: !x.hidden } : x)));
  const removeIndicator = (uid) => { updateIndicators((list) => list.filter((x) => x.uid !== uid)); if (settingsFor === uid) setSettingsFor(null); };
  const changeIndicator = (inst) => updateIndicators((list) => list.map((x) => (x.uid === inst.uid ? inst : x)));
  const settingsInst = indicators.find((x) => x.uid === settingsFor) || null;

  // ---- legend values: the bar under the crosshair, else the latest ----
  const n = bars.length;
  const i = hover != null && hover >= 0 && hover < n ? hover : n - 1;
  const bar = bars[i];
  const before = bars[i - 1];
  const chg = bar && before ? bar.close - before.close : null;
  const chgPct = chg != null && before.close ? (chg / before.close) * 100 : null;
  const tone = (chg ?? 0) >= 0 ? 'text-emerald-500' : 'text-rose-500';
  const legendValues = (inst) => {
    const out = computed[inst.uid];
    if (!out) return null;
    const def = INDICATORS[inst.id];
    const v = {};
    for (const p of def.plots) {
      const val = out[p.key]?.[i];
      v[p.key] = val;
      if (p.colorOf && val != null) v[`${p.key}:color`] = p.colorOf(i, out[p.key], bars);
    }
    return v;
  };
  const barLabel = bar ? (TF[tf].daily ? (tf === 'M' ? formatChartTime(bar.time, 'M') : fmtDate(new Date(bar.time * 1000).toISOString().slice(0, 10))) : formatChartTime(bar.time, tf)) : '';
  const overlayList = indicators.filter((x) => INDICATORS[x.id] && INDICATORS[x.id].place !== 'pane');
  const paneList = indicators.filter((x) => INDICATORS[x.id]?.place === 'pane');
  const chartHeight = height + panes.length * PANE_H;

  const sourceSwitch = tv && (
    <Segmented options={SOURCES} value={source} onChange={setSource} ariaLabel="Chart source"
      title={source === 'auto' ? `Auto: ${onTv ? "TradingView's real-time chart, while Traide's prices are delayed or it has no candles for this timeframe" : "Traide's chart, while its prices are live or the market is closed"}` : undefined} />
  );
  const legendProps = { dp, onToggle: toggleIndicator, onSettings: setSettingsFor, onRemove: removeIndicator };
  const sel = selected;
  const selDef = sel && ['trend', 'ray', 'extended', 'hray', 'hline', 'vline', 'channel', 'rect', 'text', 'arrowUp', 'arrowDown'].includes(sel.type);

  return (
    <div ref={wrapRef}
      className={cn('flex flex-col', full && 'fixed inset-0 z-[80] bg-surface p-2', full && dark && 'bg-[#131313]')}
      onPointerEnter={() => { activeRef.current = true; }} onFocusCapture={() => { activeRef.current = true; }}>
      {showControls && (
        <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <div role="group" aria-label="Timeframe" className="flex max-w-full items-center overflow-x-auto rounded-lg bg-slate-900 p-0.5">
            {TIMEFRAMES.map((t) => (
              <button key={t.id} type="button" title={t.name} aria-pressed={t.id === tf} onClick={() => setLayout({ tf: t.id })}
                className={cn('whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium transition-colors', t.id === tf ? 'bg-surface text-slate-100 shadow-sm' : 'text-slate-500 hover:text-slate-200')}>
                {t.label}
              </button>
            ))}
          </div>
          {!onTv && <Menu title="Chart type" icon={ChartCandlestick} label={CHART_TYPES.find((t) => t.value === type)?.label} options={CHART_TYPES} value={type} onChange={(v) => setLayout({ type: v })} />}
          {!onTv && (
            <button type="button" onClick={() => setPicker(true)} title="Indicators"
              className="flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-slate-300 hover:bg-slate-800">
              <Activity className="h-4 w-4" /> Indicators{visible.length ? <span className="text-slate-500">· {visible.length}</span> : null}
            </button>
          )}
          {sourceSwitch}
          <DataStatus q={q} own={onTv} />
          {onTv && (zones.length > 0 || levels.length > 0) && <span className="text-xs text-slate-500">Zones and pivots are on the Traide chart.</span>}
          <div className="ml-auto flex items-center gap-0.5">
            {!onTv && <IconBtn title="Undo (Ctrl+Z)" disabled={!canUndo} onClick={() => api.current?.engine.undo()}><Undo2 className="h-4 w-4" /></IconBtn>}
            {!onTv && <IconBtn title="Reset the view" onClick={resetView}><RotateCcw className="h-4 w-4" /></IconBtn>}
            {!onTv && <IconBtn title="Download a picture of the chart" onClick={snapshot}><Camera className="h-4 w-4" /></IconBtn>}
            <IconBtn title={full ? 'Exit full screen (Esc)' : 'Full screen'} onClick={toggleFull}>{full ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}</IconBtn>
          </div>
        </div>
      )}

      {onTv && <div className={cn(full && 'min-h-0 flex-1')}><TradingViewChart symbol={tv} dark={dark} height={full ? '100%' : chartHeight} interval={TF[tf].tv} /></div>}

      <div className={cn('relative flex', onTv && 'hidden', full && 'min-h-0 flex-1')} style={full ? undefined : { height: chartHeight }}>
        {showControls && (
          <ChartToolbar tool={tool} onTool={setTool} magnet={magnet} onMagnet={setMagnet} hidden={drawingsHidden} onHidden={setDrawingsHidden}
            count={drawCount} onClear={() => { if (window.confirm(`Remove all ${drawCount} drawings on ${q?.label || ticker}?`)) api.current?.engine.clear(); }} />
        )}
        <div className="relative min-w-0 flex-1">
          <div ref={boxRef} className={cn('absolute inset-0', tool !== 'cursor' && 'cursor-crosshair')} />

          {n > 0 && (
            <div className="pointer-events-none absolute left-1 top-0 z-10 flex max-w-[calc(100%-4.5rem)] flex-col items-start gap-0.5 text-xs">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-1">
                <span className="font-semibold text-slate-200">{q?.label || ticker} <span className="font-normal text-slate-500">· {TF[tf].label}{type === 'ha' ? ' · Heikin Ashi' : ''}</span></span>
                {bar && (
                  <span className="num flex flex-wrap gap-x-2 text-slate-500">
                    <span>{barLabel}{bar.live ? ' (live)' : ''}</span>
                    <span>O <span className={tone}>{fmtNum(bar.open, dp)}</span></span>
                    <span>H <span className={tone}>{fmtNum(bar.high, dp)}</span></span>
                    <span>L <span className={tone}>{fmtNum(bar.low, dp)}</span></span>
                    <span>C <span className={tone}>{fmtNum(bar.close, dp)}</span></span>
                    {chg != null && <span className={tone}>{chg >= 0 ? '+' : ''}{fmtNum(chg, dp)} ({chgPct >= 0 ? '+' : ''}{chgPct.toFixed(2)}%)</span>}
                  </span>
                )}
                {!showControls && <span className="pointer-events-auto"><DataStatus q={q} /></span>}
              </div>
              {showControls && overlayList.map((x) => (
                (INDICATORS[x.id].needsVolume && !hasVolume && INDICATORS[x.id].place === 'volume') ? null : <LegendItem key={x.uid} inst={x} values={legendValues(x)} {...legendProps} />
              ))}
            </div>
          )}

          {showControls && n > 0 && paneList.map((x) => {
            const k = panes.findIndex((p) => p.uid === x.uid);
            if (k < 0) return null; // hidden: its pane is gone; it stays listed in the indicators panel
            const top = paneTops[k + 1];
            if (top == null) return null;
            return (
              <div key={x.uid} className="pointer-events-none absolute left-1 z-10 max-w-[calc(100%-4.5rem)]" style={{ top: top + 2 }}>
                <LegendItem inst={x} values={legendValues(x)} {...legendProps} />
              </div>
            );
          })}

          {sel && !drawingsHidden && (
            <div className="absolute left-1/2 top-7 z-20 flex -translate-x-1/2 items-center gap-1 rounded-lg border border-slate-800 bg-surface/95 px-1.5 py-1 shadow-pop">
              <span className="px-1 text-2xs text-slate-500">{drawingLabel(sel.type)}</span>
              {selDef && COLORS.map((c) => (
                <button key={c} type="button" aria-label={`Colour ${c}`} onClick={() => api.current?.engine.update(sel.id, { color: c })}
                  className={cn('h-4 w-4 rounded-full border', sel.color === c ? 'border-white' : 'border-slate-700')} style={{ background: c }} />
              ))}
              {selDef && !['text', 'arrowUp', 'arrowDown'].includes(sel.type) && (
                <>
                  <select aria-label="Line width" value={sel.width || 1} onChange={(e) => api.current?.engine.update(sel.id, { width: Number(e.target.value) })}
                    className="h-6 rounded bg-slate-900 px-1 text-2xs text-slate-300 outline-none">
                    {[1, 2, 3, 4].map((w) => <option key={w} value={w}>{w}px</option>)}
                  </select>
                  <button type="button" onClick={() => api.current?.engine.update(sel.id, { dashed: !sel.dashed })} aria-pressed={!!sel.dashed}
                    className={cn('rounded px-1.5 text-2xs', sel.dashed ? 'bg-blue-500/15 text-blue-300' : 'text-slate-400 hover:text-slate-200')}>Dashed</button>
                </>
              )}
              {sel.type === 'trend' && (
                <button type="button" onClick={() => api.current?.engine.update(sel.id, { extendRight: !sel.extendRight })} aria-pressed={!!sel.extendRight}
                  className={cn('rounded px-1.5 text-2xs', sel.extendRight ? 'bg-blue-500/15 text-blue-300' : 'text-slate-400 hover:text-slate-200')}>Extend</button>
              )}
              {sel.type === 'fib' && (
                <button type="button" onClick={() => api.current?.engine.update(sel.id, { extendRight: !sel.extendRight })} aria-pressed={!!sel.extendRight}
                  className={cn('rounded px-1.5 text-2xs', sel.extendRight ? 'bg-blue-500/15 text-blue-300' : 'text-slate-400 hover:text-slate-200')}>Extend right</button>
              )}
              {sel.type === 'text' && <button type="button" onClick={() => openEditor(sel, false)} className="rounded px-1.5 text-2xs text-slate-400 hover:text-slate-200">Edit text</button>}
              <button type="button" title="Delete (Del)" aria-label="Delete drawing" onClick={() => api.current?.engine.remove(sel.id)} className="rounded p-1 text-slate-400 hover:text-rose-400"><Trash2 className="h-3.5 w-3.5" /></button>
            </div>
          )}

          {editing && (
            <input autoFocus value={editing.text} maxLength={200} placeholder="Text"
              onChange={(e) => setEditing({ ...editing, text: e.target.value })}
              onKeyDown={(e) => { if (e.key === 'Enter') commitEditor(); if (e.key === 'Escape') { e.stopPropagation(); if (editing.isNew && !editing.text.trim()) api.current?.engine.remove(editing.id); setEditing(null); } }}
              onBlur={() => commitEditor()}
              className="absolute z-30 h-7 w-48 rounded border border-blue-500 bg-surface px-1.5 text-[13px] text-slate-100 outline-none"
              style={{ left: Math.max(0, editing.x - 2), top: Math.max(0, editing.y - 22) }} />
          )}

          {!n && (
            <div className="absolute inset-0 z-10 grid place-items-center p-4 text-center text-sm text-slate-500">
              {intraTf ? (
                intraMissing ? (
                  <div className="max-w-sm space-y-3">
                    <p>
                      {intra.reason === 'budget'
                        ? `${TF[tf].name} candles for ${q?.label || ticker} are not available right now: this minute's data credits are used up. Trying again shortly.`
                        : `No ${TF[tf].name} candles for ${q?.label || ticker} on this server.`}
                    </p>
                    <div className="flex flex-wrap justify-center gap-2">
                      <button type="button" onClick={() => setLayout({ tf: 'D' })} className="rounded-md border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800">Daily chart</button>
                      {tv && <button type="button" onClick={() => setSource('tv')} className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500">Open TradingView chart</button>}
                    </div>
                  </div>
                ) : `Loading ${TF[tf].name} candles…`
              ) : market.mode === 'loading' ? 'Loading prices…' : `No price history for ${q?.label || ticker} yet.`}
            </div>
          )}

          {picker && (
            <IndicatorPicker onClose={() => setPicker(false)} onAdd={addIndicator} active={indicators} hasVolume={hasVolume}
              onToggle={toggleIndicator} onRemove={removeIndicator} onSettings={(uid) => { setPicker(false); setSettingsFor(uid); }} />
          )}
          {settingsInst && (
            <IndicatorSettings inst={settingsInst} onClose={() => setSettingsFor(null)} onChange={changeIndicator}
              onReset={() => { const fresh = makeIndicator(settingsInst.id); changeIndicator({ ...fresh, uid: settingsInst.uid }); }} />
          )}
        </div>
      </div>

      {showControls && !onTv && (
        <div className="mt-1 flex flex-wrap items-center gap-2 pl-10 text-xs">
          {tf === 'D' || tf === 'W' ? <Segmented options={Object.keys(RANGES)} value={range} onChange={(r) => { setRange(r); showRange(r); }} ariaLabel="Chart range" /> : null}
          {intraTf && intra.source && <span className="text-2xs text-slate-500">{TF[tf].name} candles · {intra.source}</span>}
          <span className="ml-auto flex items-center gap-2">
            {intraTf && <span className="text-2xs text-slate-500" title="Times on the chart are in your time zone">{tzLabel()}</span>}
            <Segmented options={SCALES} value={scale} onChange={(v) => setLayout({ scale: v })} ariaLabel="Price scale" />
          </span>
        </div>
      )}
    </div>
  );
}
