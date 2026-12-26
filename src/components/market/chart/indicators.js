/**
 * The analysis chart's indicator library: what each indicator needs (inputs), what it draws (plots,
 * levels, fills) and how it is computed (src/lib/ta.js). Defaults and colours follow TradingView's.
 *
 *   place  : 'main' (over the candles), 'volume' (over the candles on a scale of its own), 'pane' (a pane below)
 *   params : inputs; number { min, max, step } or a choice { options }
 *   plots  : { key, label, color, type: 'line' | 'hist' | 'dots' | 'step', width?, dashed?, colorOf?(i, values, bars) }
 *   levels : horizontal guide lines in the pane; fills: shaded areas between two plots or levels
 *   range  : a fixed scale, e.g. [0, 100] for RSI
 *   calc(bars, params, ctx) -> { [plot key]: values }; ctx: { session, dayKey }
 * An indicator on the chart is an instance: { uid, id, params, colors, widths, hidden }.
 */
import * as ta from '../../../lib/ta';

export const UP = '#089981';
export const DOWN = '#f23645';
export const GROUPS = ['Moving averages', 'Bands & channels', 'Trend', 'Momentum', 'Volatility', 'Volume'];

const SOURCES = ['close', 'open', 'high', 'low', 'hl2', 'hlc3', 'ohlc4'];
const len = (def, label = 'Length') => ({ key: 'length', label, def, min: 1, max: 500 });
const src = { key: 'source', label: 'Source', def: 'close', options: SOURCES };
const ma = (fn) => (bars, p) => ({ ma: fn(ta.source(bars, p.source), p.length) });
const vals = (list) => list.map((x) => (x == null ? null : typeof x === 'object' ? x.value : x));
const rising = (v, i) => i > 0 && v[i - 1] != null && v[i] >= v[i - 1];

const LIST = [
  // ---- moving averages ----
  { id: 'sma', name: 'Moving Average Simple', short: 'SMA', group: 'Moving averages', place: 'main', format: 'price',
    params: [len(20), src], plots: [{ key: 'ma', label: 'SMA', color: '#f59e0b' }], calc: ma(ta.sma), title: (p) => `SMA ${p.length}` },
  { id: 'ema', name: 'Moving Average Exponential', short: 'EMA', group: 'Moving averages', place: 'main', format: 'price',
    params: [len(21), src], plots: [{ key: 'ma', label: 'EMA', color: '#2962ff' }], calc: ma(ta.ema), title: (p) => `EMA ${p.length}` },
  { id: 'wma', name: 'Moving Average Weighted', short: 'WMA', group: 'Moving averages', place: 'main', format: 'price',
    params: [len(9), src], plots: [{ key: 'ma', label: 'WMA', color: '#e91e63' }], calc: ma(ta.wma), title: (p) => `WMA ${p.length}` },
  { id: 'hma', name: 'Hull Moving Average', short: 'HMA', group: 'Moving averages', place: 'main', format: 'price',
    params: [len(9), src], plots: [{ key: 'ma', label: 'HMA', color: '#00bcd4' }], calc: ma(ta.hma), title: (p) => `HMA ${p.length}` },
  { id: 'vwma', name: 'Volume Weighted Moving Average', short: 'VWMA', group: 'Moving averages', place: 'main', format: 'price', needsVolume: true,
    params: [len(20), src], plots: [{ key: 'ma', label: 'VWMA', color: '#9c27b0' }],
    calc: (bars, p) => ({ ma: ta.vwma(bars, ta.source(bars, p.source), p.length) }), title: (p) => `VWMA ${p.length}` },
  { id: 'vwap', name: 'VWAP', short: 'VWAP', group: 'Moving averages', place: 'main', format: 'price',
    params: [{ key: 'anchor', label: 'Anchor period', def: 'Session', options: ['Session', 'Week', 'Month'] }],
    plots: [{ key: 'vwap', label: 'VWAP', color: '#2962ff', width: 2 }],
    calc: (bars, p, ctx) => {
      const key = (i) => { const d = ctx.dayKey(bars[i]); return p.anchor === 'Month' ? d.slice(0, 7) : p.anchor === 'Week' ? ctx.weekOf(d) : d; };
      return { vwap: ta.vwap(bars, key) };
    },
    title: (p) => `VWAP ${p.anchor}` },

  // ---- bands and channels ----
  { id: 'bb', name: 'Bollinger Bands', short: 'BB', group: 'Bands & channels', place: 'main', format: 'price',
    params: [len(20), src, { key: 'mult', label: 'StdDev', def: 2, min: 0.1, max: 10, step: 0.1 }],
    plots: [{ key: 'mid', label: 'Basis', color: '#ff6d00' }, { key: 'upper', label: 'Upper', color: '#2962ff' }, { key: 'lower', label: 'Lower', color: '#2962ff' }],
    fills: [{ a: 'upper', b: 'lower', color: 'rgba(33, 150, 243, 0.06)' }],
    calc: (bars, p) => ta.bollinger(ta.source(bars, p.source), p.length, p.mult), title: (p) => `BB ${p.length} ${p.mult}` },
  { id: 'kc', name: 'Keltner Channels', short: 'KC', group: 'Bands & channels', place: 'main', format: 'price',
    params: [len(20), { key: 'mult', label: 'Multiplier', def: 2, min: 0.1, max: 10, step: 0.1 }, { key: 'atr', label: 'ATR length', def: 10, min: 1, max: 200 }],
    plots: [{ key: 'upper', label: 'Upper', color: '#2962ff' }, { key: 'mid', label: 'Basis', color: '#2962ff', dashed: true }, { key: 'lower', label: 'Lower', color: '#2962ff' }],
    fills: [{ a: 'upper', b: 'lower', color: 'rgba(33, 150, 243, 0.05)' }],
    calc: (bars, p) => ta.keltner(bars, p.length, p.mult, p.atr), title: (p) => `KC ${p.length} ${p.mult}` },
  { id: 'dc', name: 'Donchian Channels', short: 'DC', group: 'Bands & channels', place: 'main', format: 'price',
    params: [len(20)],
    plots: [{ key: 'upper', label: 'Upper', color: '#2962ff' }, { key: 'mid', label: 'Basis', color: '#ff6d00' }, { key: 'lower', label: 'Lower', color: '#2962ff' }],
    fills: [{ a: 'upper', b: 'lower', color: 'rgba(33, 150, 243, 0.05)' }],
    calc: (bars, p) => ta.donchian(bars, p.length), title: (p) => `DC ${p.length}` },
  { id: 'ichimoku', name: 'Ichimoku Cloud', short: 'Ichimoku', group: 'Trend', place: 'main', format: 'price', ahead: (p) => p.displacement - 1,
    params: [
      { key: 'conversion', label: 'Conversion line', def: 9, min: 1, max: 200 }, { key: 'base', label: 'Base line', def: 26, min: 1, max: 200 },
      { key: 'spanB', label: 'Leading span B', def: 52, min: 1, max: 300 }, { key: 'displacement', label: 'Lagging span', def: 26, min: 1, max: 200 },
    ],
    plots: [
      { key: 'tenkan', label: 'Conversion', color: '#2962ff' }, { key: 'kijun', label: 'Base', color: '#b71c1c' },
      { key: 'chikou', label: 'Lagging', color: '#43a047' }, { key: 'spanA', label: 'Lead A', color: '#a5d6a7' }, { key: 'spanB', label: 'Lead B', color: '#ef9a9a' },
    ],
    fills: [{ a: 'spanA', b: 'spanB', up: 'rgba(67, 160, 71, 0.12)', down: 'rgba(244, 67, 54, 0.12)' }],
    calc: (bars, p) => ta.ichimoku(bars, p.conversion, p.base, p.spanB, p.displacement), title: (p) => `Ichimoku ${p.conversion} ${p.base} ${p.spanB} ${p.displacement}` },

  // ---- trend ----
  { id: 'psar', name: 'Parabolic SAR', short: 'SAR', group: 'Trend', place: 'main', format: 'price',
    params: [{ key: 'start', label: 'Start', def: 0.02, min: 0.001, max: 1, step: 0.001 }, { key: 'inc', label: 'Increment', def: 0.02, min: 0.001, max: 1, step: 0.001 }, { key: 'max', label: 'Maximum', def: 0.2, min: 0.01, max: 1, step: 0.01 }],
    plots: [{ key: 'sar', label: 'SAR', color: '#2962ff', type: 'dots' }],
    calc: (bars, p) => ({ sar: vals(ta.psar(bars, p.start, p.inc, p.max)) }), title: (p) => `SAR ${p.start} ${p.inc} ${p.max}` },
  { id: 'supertrend', name: 'Supertrend', short: 'Supertrend', group: 'Trend', place: 'main', format: 'price',
    params: [{ key: 'atr', label: 'ATR length', def: 10, min: 1, max: 200 }, { key: 'factor', label: 'Factor', def: 3, min: 0.1, max: 20, step: 0.1 }],
    plots: [{ key: 'up', label: 'Up trend', color: UP, type: 'step', width: 2 }, { key: 'down', label: 'Down trend', color: DOWN, type: 'step', width: 2 }],
    calc: (bars, p) => {
      const st = ta.supertrend(bars, p.atr, p.factor);
      return { up: st.map((x) => (x?.up ? x.value : null)), down: st.map((x) => (x && !x.up ? x.value : null)) };
    },
    title: (p) => `Supertrend ${p.atr} ${p.factor}` },
  { id: 'adx', name: 'Average Directional Index (ADX, DMI)', short: 'ADX', group: 'Trend', place: 'pane', format: 2,
    params: [{ key: 'di', label: 'DI length', def: 14, min: 1, max: 200 }, { key: 'smooth', label: 'ADX smoothing', def: 14, min: 1, max: 200 }],
    plots: [{ key: 'adx', label: 'ADX', color: '#f50057' }, { key: 'plus', label: '+DI', color: '#2962ff' }, { key: 'minus', label: '−DI', color: '#ff6d00' }],
    levels: [{ value: 25 }],
    calc: (bars, p) => ta.dmi(bars, p.di, p.smooth), title: (p) => `ADX ${p.di} ${p.smooth}` },

  // ---- momentum ----
  { id: 'rsi', name: 'Relative Strength Index', short: 'RSI', group: 'Momentum', place: 'pane', format: 2, range: [0, 100],
    params: [len(14), src], plots: [{ key: 'rsi', label: 'RSI', color: '#7e57c2' }],
    levels: [{ value: 70 }, { value: 50, faint: true }, { value: 30 }], fills: [{ a: 70, b: 30, color: 'rgba(126, 87, 194, 0.08)' }],
    calc: (bars, p) => ({ rsi: ta.rsi(ta.source(bars, p.source), p.length) }), title: (p) => `RSI ${p.length}` },
  { id: 'macd', name: 'MACD', short: 'MACD', group: 'Momentum', place: 'pane', format: 'price',
    params: [{ key: 'fast', label: 'Fast length', def: 12, min: 1, max: 200 }, { key: 'slow', label: 'Slow length', def: 26, min: 1, max: 300 }, { key: 'signal', label: 'Signal smoothing', def: 9, min: 1, max: 100 }, src],
    plots: [
      { key: 'hist', label: 'Histogram', type: 'hist', color: '#26a69a',
        colorOf: (i, v) => (v[i] >= 0 ? (rising(v, i) ? '#26a69a' : '#b2dfdb') : (rising(v, i) ? '#ffcdd2' : '#ff5252')) },
      { key: 'macd', label: 'MACD', color: '#2962ff' }, { key: 'signal', label: 'Signal', color: '#ff6d00' },
    ],
    levels: [{ value: 0, faint: true }],
    calc: (bars, p) => ta.macd(ta.source(bars, p.source), p.fast, p.slow, p.signal), title: (p) => `MACD ${p.fast} ${p.slow} ${p.signal}` },
  { id: 'stoch', name: 'Stochastic', short: 'Stoch', group: 'Momentum', place: 'pane', format: 2, range: [0, 100],
    params: [{ key: 'k', label: '%K length', def: 14, min: 1, max: 200 }, { key: 'smooth', label: '%K smoothing', def: 1, min: 1, max: 50 }, { key: 'd', label: '%D smoothing', def: 3, min: 1, max: 50 }],
    plots: [{ key: 'k', label: '%K', color: '#2962ff' }, { key: 'd', label: '%D', color: '#ff6d00' }],
    levels: [{ value: 80 }, { value: 50, faint: true }, { value: 20 }], fills: [{ a: 80, b: 20, color: 'rgba(33, 150, 243, 0.08)' }],
    calc: (bars, p) => ta.stochastic(bars, p.k, p.smooth, p.d), title: (p) => `Stoch ${p.k} ${p.smooth} ${p.d}` },
  { id: 'stochrsi', name: 'Stochastic RSI', short: 'Stoch RSI', group: 'Momentum', place: 'pane', format: 2, range: [0, 100],
    params: [{ key: 'k', label: 'K', def: 3, min: 1, max: 50 }, { key: 'd', label: 'D', def: 3, min: 1, max: 50 }, { key: 'rsi', label: 'RSI length', def: 14, min: 1, max: 200 }, { key: 'stoch', label: 'Stochastic length', def: 14, min: 1, max: 200 }, src],
    plots: [{ key: 'k', label: 'K', color: '#2962ff' }, { key: 'd', label: 'D', color: '#ff6d00' }],
    levels: [{ value: 80 }, { value: 50, faint: true }, { value: 20 }], fills: [{ a: 80, b: 20, color: 'rgba(33, 150, 243, 0.08)' }],
    calc: (bars, p) => ta.stochRsi(ta.source(bars, p.source), p.rsi, p.stoch, p.k, p.d), title: (p) => `Stoch RSI ${p.k} ${p.d} ${p.rsi} ${p.stoch}` },
  { id: 'cci', name: 'Commodity Channel Index', short: 'CCI', group: 'Momentum', place: 'pane', format: 2,
    params: [len(20)], plots: [{ key: 'cci', label: 'CCI', color: '#2962ff' }],
    levels: [{ value: 100 }, { value: 0, faint: true }, { value: -100 }], fills: [{ a: 100, b: -100, color: 'rgba(33, 150, 243, 0.08)' }],
    calc: (bars, p) => ({ cci: ta.cci(bars, p.length) }), title: (p) => `CCI ${p.length}` },
  { id: 'willr', name: 'Williams %R', short: '%R', group: 'Momentum', place: 'pane', format: 2, range: [-100, 0],
    params: [len(14)], plots: [{ key: 'r', label: '%R', color: '#7e57c2' }],
    levels: [{ value: -20 }, { value: -50, faint: true }, { value: -80 }], fills: [{ a: -20, b: -80, color: 'rgba(126, 87, 194, 0.08)' }],
    calc: (bars, p) => ({ r: ta.williamsR(bars, p.length) }), title: (p) => `%R ${p.length}` },
  { id: 'mom', name: 'Momentum', short: 'Mom', group: 'Momentum', place: 'pane', format: 'price',
    params: [len(10), src], plots: [{ key: 'mom', label: 'Mom', color: '#2962ff' }], levels: [{ value: 0, faint: true }],
    calc: (bars, p) => ({ mom: ta.momentum(ta.source(bars, p.source), p.length) }), title: (p) => `Mom ${p.length}` },
  { id: 'roc', name: 'Rate Of Change', short: 'ROC', group: 'Momentum', place: 'pane', format: 2,
    params: [len(9), src], plots: [{ key: 'roc', label: 'ROC', color: '#2962ff' }], levels: [{ value: 0, faint: true }],
    calc: (bars, p) => ({ roc: ta.roc(ta.source(bars, p.source), p.length) }), title: (p) => `ROC ${p.length}` },
  { id: 'ao', name: 'Awesome Oscillator', short: 'AO', group: 'Momentum', place: 'pane', format: 'price', params: [],
    plots: [{ key: 'ao', label: 'AO', type: 'hist', color: UP, colorOf: (i, v) => (rising(v, i) ? UP : DOWN) }],
    calc: (bars) => ({ ao: ta.ao(bars) }), title: () => 'AO' },

  // ---- volatility ----
  { id: 'atr', name: 'Average True Range', short: 'ATR', group: 'Volatility', place: 'pane', format: 'price',
    params: [len(14)], plots: [{ key: 'atr', label: 'ATR', color: '#b71c1c' }],
    calc: (bars, p) => ({ atr: ta.atr(bars, p.length) }), title: (p) => `ATR ${p.length}` },
  { id: 'stdev', name: 'Standard Deviation', short: 'StdDev', group: 'Volatility', place: 'pane', format: 'price',
    params: [len(20), src], plots: [{ key: 'sd', label: 'StdDev', color: '#2962ff' }],
    calc: (bars, p) => ({ sd: ta.stdev(ta.source(bars, p.source), p.length) }), title: (p) => `StdDev ${p.length}` },

  // ---- volume ----
  { id: 'volume', name: 'Volume', short: 'Vol', group: 'Volume', place: 'volume', format: 'volume', needsVolume: true,
    params: [{ key: 'ma', label: 'MA length (0 = off)', def: 0, min: 0, max: 200 }],
    plots: [
      { key: 'vol', label: 'Vol', type: 'hist', color: UP, colorOf: (i, v, bars) => (bars[i].close >= bars[i].open ? `${UP}66` : `${DOWN}66`) },
      { key: 'ma', label: 'MA', color: '#2962ff' },
    ],
    calc: (bars, p) => ({ vol: bars.map((b) => b.volume ?? null), ma: p.ma ? ta.sma(bars.map((b) => b.volume || 0), p.ma) : bars.map(() => null) }),
    title: (p) => (p.ma ? `Vol · MA ${p.ma}` : 'Vol') },
  { id: 'obv', name: 'On Balance Volume', short: 'OBV', group: 'Volume', place: 'pane', format: 'volume', needsVolume: true, params: [],
    plots: [{ key: 'obv', label: 'OBV', color: '#2962ff' }], calc: (bars) => ({ obv: ta.obv(bars) }), title: () => 'OBV' },
  { id: 'mfi', name: 'Money Flow Index', short: 'MFI', group: 'Volume', place: 'pane', format: 2, range: [0, 100], needsVolume: true,
    params: [len(14)], plots: [{ key: 'mfi', label: 'MFI', color: '#7e57c2' }],
    levels: [{ value: 80 }, { value: 50, faint: true }, { value: 20 }], fills: [{ a: 80, b: 20, color: 'rgba(126, 87, 194, 0.08)' }],
    calc: (bars, p) => ({ mfi: ta.mfi(bars, p.length) }), title: (p) => `MFI ${p.length}` },
  { id: 'cmf', name: 'Chaikin Money Flow', short: 'CMF', group: 'Volume', place: 'pane', format: 3, needsVolume: true,
    params: [len(20)], plots: [{ key: 'cmf', label: 'CMF', color: '#43a047' }], levels: [{ value: 0, faint: true }],
    calc: (bars, p) => ({ cmf: ta.cmf(bars, p.length) }), title: (p) => `CMF ${p.length}` },
];

export const INDICATORS = Object.fromEntries(LIST.map((d) => [d.id, d]));
export const INDICATOR_LIST = LIST;

let seq = 0;
const uid = () => `${Date.now().toString(36)}${(seq++).toString(36)}`;

/** A new instance with default inputs (and optional overrides: { length: 50 }, colours { ma: '#…' }). */
export function makeIndicator(id, params = {}, colors = {}) {
  const def = INDICATORS[id];
  if (!def) return null;
  return { uid: uid(), id, params: { ...Object.fromEntries(def.params.map((p) => [p.key, p.def])), ...params }, colors: { ...colors }, widths: {}, hidden: false };
}

/** Instances read back from storage: unknown indicators dropped, missing inputs filled with defaults. */
export function cleanIndicators(list) {
  if (!Array.isArray(list)) return null;
  return list.filter((x) => x && INDICATORS[x.id]).map((x) => {
    const def = INDICATORS[x.id];
    const params = {};
    for (const p of def.params) {
      const v = x.params?.[p.key];
      params[p.key] = p.options ? (p.options.includes(v) ? v : p.def) : Number.isFinite(v) ? Math.min(p.max ?? Infinity, Math.max(p.min ?? -Infinity, v)) : p.def;
    }
    return { uid: typeof x.uid === 'string' ? x.uid : uid(), id: x.id, params, colors: x.colors && typeof x.colors === 'object' ? x.colors : {}, widths: x.widths && typeof x.widths === 'object' ? x.widths : {}, hidden: !!x.hidden };
  });
}

/** The default indicators: volume and the 20 / 50 simple averages; `extra` adds more (e.g. ['rsi', 'macd']). */
export function defaultIndicators(extra = []) {
  return [
    makeIndicator('volume'),
    makeIndicator('sma', { length: 20 }, { ma: '#f59e0b' }),
    makeIndicator('sma', { length: 50 }, { ma: '#8b5cf6' }),
    ...extra.map((id) => makeIndicator(id)),
  ].filter(Boolean);
}

export const plotColor = (inst, plot) => inst.colors?.[plot.key] || plot.color;
export const plotWidth = (inst, plot) => inst.widths?.[plot.key] || plot.width || 1;
