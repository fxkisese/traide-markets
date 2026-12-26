import { useEffect, useMemo, useRef, useState } from 'react';
import { createChart, CandlestickSeries, LineSeries, AreaSeries, HistogramSeries, CrosshairMode, LineStyle, ColorType } from 'lightweight-charts';
import { priceStore } from './priceEngine';
import { useCandles, useLivePrice, useMarketStatus } from './useLivePrice';
import TradingViewChart from './TradingViewChart';
import { sma, bollinger } from '../../lib/indicators';
import { Segmented } from '../ui';
import { cn, fmtNum } from '../../lib/utils';

/**
 * Daily candlestick chart drawn with TradingView's Lightweight Charts, so candles look and behave as
 * on a trading platform: one candle per trading session (src/lib/candles.js), the current session's
 * candle moving with live prices, crosshair with O/H/L/C, scroll and zoom, last price on the axis.
 * Volume is shown only where it is real exchange volume (stocks, crypto), not for forex or spot metals.
 *
 * Chart source (kept in localStorage): Traide (this chart), TradingView (their real-time widget,
 * for instruments with a `tv` symbol), or Auto: this chart while its prices are real-time (or the
 * market is closed), TradingView's while they are delayed, switching back once they are live again.
 */
const SOURCES = [{ value: 'auto', label: 'Auto' }, { value: 'traide', label: 'Traide' }, { value: 'tv', label: 'TradingView' }];
const SOURCE_KEY = 'traide:chartSource';
const readSource = () => {
  try { const v = localStorage.getItem(SOURCE_KEY); return SOURCES.some((s) => s.value === v) ? v : 'auto'; } catch { return 'auto'; }
};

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

const RANGES = { '1M': 22, '3M': 66, '6M': 130, '1Y': 260 };
const UP = '#089981';
const DOWN = '#f23645';
const THEME = {
  light: { text: '#6b6b6b', grid: 'rgba(0, 0, 0, 0.05)', cross: '#9a9a9a', label: '#404040' },
  dark: { text: '#8b8b8b', grid: 'rgba(255, 255, 255, 0.05)', cross: '#6b6b6b', label: '#2e2e2e' },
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

/** Supply/demand zones as full-width bands behind the candles. */
class ZonesPrimitive {
  constructor() {
    this.zones = [];
    this.series = null;
    this.requestUpdate = null;
    this.views = [{ zOrder: () => 'bottom', renderer: () => ({ draw: (target) => this.draw(target) }) }];
  }
  attached({ series, requestUpdate }) { this.series = series; this.requestUpdate = requestUpdate; }
  detached() { this.series = null; this.requestUpdate = null; }
  paneViews() { return this.views; }
  set(zones) { this.zones = zones; this.requestUpdate?.(); }
  draw(target) {
    const s = this.series;
    if (!s || !this.zones.length) return;
    target.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
      for (const z of this.zones) {
        const top = s.priceToCoordinate(z.price_high);
        const bottom = s.priceToCoordinate(z.price_low);
        if (top == null || bottom == null) continue;
        const rgb = z.type === 'demand' ? '16, 185, 129' : '244, 63, 94';
        ctx.fillStyle = `rgba(${rgb}, 0.07)`;
        ctx.fillRect(0, top, mediaSize.width, bottom - top);
        ctx.strokeStyle = `rgba(${rgb}, 0.35)`;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(0, Math.round(top) + 0.5); ctx.lineTo(mediaSize.width, Math.round(top) + 0.5);
        ctx.moveTo(0, Math.round(bottom) - 0.5); ctx.lineTo(mediaSize.width, Math.round(bottom) - 0.5);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    });
  }
}

const fmtDate = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const fmtVolume = (v) => (v >= 1e9 ? `${(v / 1e9).toFixed(2)}B` : v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}K` : String(Math.round(v)));
const fmtTime = (iso) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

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

export default function AdvancedPriceChart({ ticker, height = 360, defaultRange = '3M', zones = [], showControls = true, levels = [] }) {
  const [range, setRange] = useState(defaultRange);
  const [mode, setMode] = useState('candles');
  const [overlays, setOverlays] = useState({ sma20: true, sma50: true, bb: false });
  const [hover, setHover] = useState(null); // index of the candle under the crosshair
  const q = useLivePrice(ticker);
  const candles = useCandles(ticker);
  const market = useMarketStatus();
  const dark = useDark();
  const dp = q?.dp ?? 2;
  const [source, setSourceState] = useState(readSource);
  const setSource = (v) => { setSourceState(v); try { localStorage.setItem(SOURCE_KEY, v); } catch { /* private mode */ } };
  const tv = q?.tv || null;
  const ownOk = priceStore.isSimulated || (q?.real && (q.status === 'live' || q.marketOpen === false));
  const want = !tv ? 'traide' : !candles.length ? 'tv' : ownOk ? 'traide' : 'tv';
  const autoView = useAutoView(ticker, want, market.mode !== 'loading', !!q?.tick);
  const view = !tv ? 'traide' : source === 'auto' ? autoView : source;

  const boxRef = useRef(null);
  const api = useRef(null);
  const shown = useRef({ ticker: null, candles: null });
  const candlesRef = useRef(candles);
  candlesRef.current = candles;

  useEffect(() => priceStore.focus(ticker), [ticker]); // ticks every few seconds while on screen and live

  // Chart and series: created once, removed on unmount.
  useEffect(() => {
    const chart = createChart(boxRef.current, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: 'transparent' }, fontSize: 11, fontFamily: "'Inter Variable', Inter, system-ui, sans-serif", attributionLogo: true },
      rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.12, bottom: 0.08 } },
      timeScale: { borderVisible: false, rightOffset: 4, minBarSpacing: 1.5 },
      crosshair: { mode: CrosshairMode.Normal },
      handleScroll: { vertTouchDrag: false }, // let the page scroll on phones
    });
    const vol = chart.addSeries(HistogramSeries, { priceScaleId: 'vol', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false });
    vol.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    const line = (color, extra = {}) => chart.addSeries(LineSeries, { color, lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, ...extra });
    const bbU = line('rgba(34, 211, 238, 0.55)');
    const bbL = line('rgba(34, 211, 238, 0.55)');
    const candle = chart.addSeries(CandlestickSeries, { upColor: UP, downColor: DOWN, borderVisible: false, wickUpColor: UP, wickDownColor: DOWN, priceLineStyle: LineStyle.Dashed });
    const area = chart.addSeries(AreaSeries, { lineWidth: 2, visible: false, priceLineStyle: LineStyle.Dashed });
    const sma20 = line('#f59e0b');
    const sma50 = line('#8b5cf6');
    const zonesLayer = new ZonesPrimitive();
    candle.attachPrimitive(zonesLayer);
    const onMove = (p) => setHover(p.time != null && p.logical != null ? Math.round(p.logical) : null);
    chart.subscribeCrosshairMove(onMove);
    api.current = { chart, vol, bbU, bbL, candle, area, sma20, sma50, zonesLayer, levelLines: [] };
    shown.current = { ticker: null, candles: null };
    return () => {
      chart.unsubscribeCrosshairMove(onMove);
      chart.remove();
      api.current = null;
    };
  }, []);

  // Colours follow the app's light / dark theme.
  useEffect(() => {
    const t = dark ? THEME.dark : THEME.light;
    api.current?.chart.applyOptions({
      layout: { textColor: t.text },
      grid: { vertLines: { color: t.grid }, horzLines: { color: t.grid } },
      crosshair: { vertLine: { color: t.cross, labelBackgroundColor: t.label }, horzLine: { color: t.cross, labelBackgroundColor: t.label } },
    });
  }, [dark]);

  // Prices with the instrument's decimals and thousands separators.
  useEffect(() => {
    const a = api.current;
    if (!a) return;
    a.chart.applyOptions({ localization: { priceFormatter: (p) => fmtNum(p, dp) } });
    const priceFormat = { type: 'price', precision: dp, minMove: 1 / 10 ** dp };
    for (const s of [a.candle, a.area, a.sma20, a.sma50, a.bbU, a.bbL]) s.applyOptions({ priceFormat });
  }, [dp]);

  const data = useMemo(() => {
    const closes = candles.map((c) => c.close);
    const s20 = sma(closes, 20);
    const s50 = sma(closes, 50);
    const bb = bollinger(closes, 20, 2);
    const line = (vals) => candles.map((c, i) => (vals[i] == null ? { time: c.date } : { time: c.date, value: vals[i] }));
    const hasVolume = candles.slice(-60).some((c) => c.volume > 0);
    return {
      bars: candles.map((c) => ({ time: c.date, open: c.open, high: c.high, low: c.low, close: c.close })),
      close: candles.map((c) => ({ time: c.date, value: c.close })),
      sma20: line(s20), sma50: line(s50), bbU: line(bb.map((b) => b.upper)), bbL: line(bb.map((b) => b.lower)),
      vol: hasVolume ? candles.map((c) => ({ time: c.date, value: c.volume || 0, color: c.close >= c.open ? `${UP}59` : `${DOWN}59` })) : [],
    };
  }, [candles]);

  const showRange = (n) => {
    const a = api.current;
    const len = candlesRef.current.length;
    if (a && len) a.chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, len - n) - 0.5, to: len - 1 + 4 });
  };

  // Data: everything when the instrument or the history changes; a live tick only moves the last candle.
  useEffect(() => {
    const a = api.current;
    if (!a) return;
    const prev = shown.current;
    const n = candles.length;
    const tickOnly = prev.ticker === ticker && prev.candles && n >= 2
      && (n === prev.candles.length || n === prev.candles.length + 1)
      && candles[n - 2] === prev.candles[n - 2];
    if (tickOnly) {
      for (const [s, rows] of [[a.candle, data.bars], [a.area, data.close], [a.sma20, data.sma20], [a.sma50, data.sma50], [a.bbU, data.bbU], [a.bbL, data.bbL], [a.vol, data.vol]]) {
        if (rows.length) s.update(rows.at(-1));
      }
    } else {
      a.candle.setData(data.bars);
      a.area.setData(data.close);
      a.sma20.setData(data.sma20);
      a.sma50.setData(data.sma50);
      a.bbU.setData(data.bbU);
      a.bbL.setData(data.bbL);
      a.vol.setData(data.vol);
      a.chart.priceScale('right').applyOptions({ scaleMargins: { top: 0.12, bottom: data.vol.length ? 0.2 : 0.08 } });
      if (prev.ticker !== ticker || !prev.candles?.length) showRange(RANGES[range]);
    }
    const up = n > 1 ? candles[n - 1].close >= candles[0].close : true;
    const c = up ? UP : DOWN;
    a.area.applyOptions({ lineColor: c, topColor: `${c}4d`, bottomColor: `${c}00` });
    shown.current = { ticker, candles };
    if (prev.ticker !== ticker) setHover(null);
  }, [ticker, candles, data]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { showRange(RANGES[range]); }, [range]);

  useEffect(() => {
    const a = api.current;
    if (!a) return;
    a.candle.applyOptions({ visible: mode === 'candles' });
    a.area.applyOptions({ visible: mode === 'area' });
    a.sma20.applyOptions({ visible: overlays.sma20 });
    a.sma50.applyOptions({ visible: overlays.sma50 });
    a.bbU.applyOptions({ visible: overlays.bb });
    a.bbL.applyOptions({ visible: overlays.bb });
  }, [mode, overlays]);

  const levelKey = JSON.stringify(levels.map((l) => [l.value, l.label, l.color]));
  useEffect(() => {
    const a = api.current;
    if (!a) return;
    a.levelLines.forEach((l) => a.candle.removePriceLine(l));
    a.levelLines = levels.filter((l) => Number.isFinite(l.value)).map((l) => a.candle.createPriceLine({
      price: l.value, color: l.color, lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true, title: l.label,
    }));
  }, [levelKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const zoneKey = JSON.stringify(zones.slice(-4).map((z) => [z.type, z.price_low, z.price_high]));
  useEffect(() => { api.current?.zonesLayer.set(zones.slice(-4)); }, [zoneKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Legend: the candle under the crosshair, else the latest one.
  const i = hover != null && hover >= 0 && hover < candles.length ? hover : candles.length - 1;
  const c = candles[i];
  const before = candles[i - 1];
  const chg = c && before ? c.close - before.close : null;
  const chgPct = chg != null && before.close ? (chg / before.close) * 100 : null;
  const tone = (chg ?? 0) >= 0 ? 'text-emerald-500' : 'text-rose-500';
  const empty = !candles.length;

  const onTv = view === 'tv';
  const sourceSwitch = tv && (
    <Segmented options={SOURCES} value={source} onChange={setSource} ariaLabel="Chart source"
      title={source === 'auto' ? `Auto: ${onTv ? "TradingView's real-time chart, while Traide's prices are delayed" : "Traide's chart, while its prices are live or the market is closed"}` : undefined} />
  );

  return (
    <div>
      {showControls && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {!onTv && <Segmented options={Object.keys(RANGES)} value={range} onChange={setRange} ariaLabel="Chart range" />}
          {!onTv && <Segmented options={[{ value: 'candles', label: 'Candles' }, { value: 'area', label: 'Area' }]} value={mode} onChange={setMode} ariaLabel="Chart type" />}
          {sourceSwitch}
          <DataStatus q={q} own={onTv} />
          {onTv && (zones.length > 0 || levels.length > 0) && <span className="text-xs text-slate-500">Zones and pivots are on the Traide chart.</span>}
          {!onTv && (
            <div className="ml-auto flex items-center gap-1">
              {[['sma20', 'SMA 20', 'text-amber-300 border-amber-500/30 bg-amber-500/10'], ['sma50', 'SMA 50', 'text-purple-300 border-purple-500/30 bg-purple-500/10'], ['bb', 'BB', 'text-cyan-300 border-cyan-500/30 bg-cyan-500/10']].map(([k, l, cls]) => (
                <button key={k} type="button" aria-pressed={overlays[k]} onClick={() => setOverlays((o) => ({ ...o, [k]: !o[k] }))} className={cn('chip transition', overlays[k] ? cls : 'border-slate-800 text-slate-500 hover:text-slate-300')}>{l}</button>
              ))}
            </div>
          )}
        </div>
      )}
      {onTv && <TradingViewChart symbol={tv} dark={dark} height={height} />}
      <div className={cn('relative', onTv && 'hidden')} style={{ height }}>
        <div ref={boxRef} className="absolute inset-0" />
        {!empty && (
          <div className="pointer-events-none absolute left-1 top-0 z-10 flex flex-wrap items-center gap-x-3 gap-y-1 pr-16 text-xs">
            <span className="font-semibold text-slate-200">{q?.label || ticker} <span className="font-normal text-slate-500">· 1D</span></span>
            {c && (
              <span className="num flex flex-wrap gap-x-2 text-slate-500">
                <span>{fmtDate(c.date)}{c.live ? ' (live)' : ''}</span>
                <span>O <span className={tone}>{fmtNum(c.open, dp)}</span></span>
                <span>H <span className={tone}>{fmtNum(c.high, dp)}</span></span>
                <span>L <span className={tone}>{fmtNum(c.low, dp)}</span></span>
                <span>C <span className={tone}>{fmtNum(c.close, dp)}</span></span>
                {chg != null && <span className={tone}>{chg >= 0 ? '+' : ''}{fmtNum(chg, dp)} ({chgPct >= 0 ? '+' : ''}{chgPct.toFixed(2)}%)</span>}
                {c.volume > 0 && <span>Vol {fmtVolume(c.volume)}</span>}
              </span>
            )}
            {!showControls && <span className="pointer-events-auto"><DataStatus q={q} /></span>}
          </div>
        )}
        {empty && (
          <div className="absolute inset-0 z-10 grid place-items-center text-sm text-slate-500">
            {market.mode === 'loading' ? 'Loading prices…' : `No price history for ${q?.label || ticker} yet.`}
          </div>
        )}
      </div>
    </div>
  );
}
