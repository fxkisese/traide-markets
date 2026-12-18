/* Price-action drill: a mystery chart is cut at a moment, the trader calls a bias (and
 * optionally plans a trade), then the next candles play out and are scored.
 *
 * engine.js generates the market, chart.js draws it on a canvas, analysis.js gives the
 * "textbook read" debrief, practiceStore.js keeps stats in this browser per user and
 * presets.js holds the lesson drills (?tab=practice&drill=<id>). */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, ArrowDown, ArrowRight, ArrowUp, Brain, Check, ChevronDown, Crosshair, Dices, FastForward, Info, Keyboard, Layers, Lightbulb,
  Map as MapIcon, Maximize2, Minus, MousePointer2, MoveHorizontal, Pause, Play, RectangleHorizontal, RotateCcw, Slash,
  SlidersHorizontal, StepForward, Target, Trash2, Undo2, X,
} from 'lucide-react';
import { Badge, Button, Card, CardHeader, Field, Input, Progress, Select, Switch } from '../../ui';
import { useAuth } from '../../../lib/AuthContext';
import { cn } from '../../../lib/utils';
import { DRILLS } from '../../../lib/lessonSchema';
import {
  aggregate, DEFAULT_SETTINGS, DRILL_TFS, evalBias, evalTrade, generateSimulation, MARKETS, positionSize, randomSeed, REGIMES,
  TF_MIN, validatePlan,
} from './engine';
import { readChart } from './analysis';
import { TraideChart } from './chart';
import { DRILL_PRESETS } from './presets';
import { accuracyByRegime, chartKey, loadPractice, loadSizing, recordDrill, savePractice, saveSizing, ZERO_STATS } from './practiceStore';

const SPEEDS = [{ value: 1, label: '0.5×' }, { value: 3, label: '1×' }, { value: 8, label: '3×' }, { value: 999, label: 'Instant' }];
const CHART_TYPES = [
  { value: 'candles', label: 'Candles' }, { value: 'hollow', label: 'Hollow candles' }, { value: 'heikin', label: 'Heikin Ashi' },
  { value: 'bars', label: 'OHLC bars' }, { value: 'line', label: 'Line' }, { value: 'area', label: 'Area' },
];
const INDICATORS = [['ema20', 'EMA 20', 'bg-amber-500'], ['ema50', 'EMA 50', 'bg-blue-500'], ['sma200', 'SMA 200', 'bg-violet-500'], ['bb', 'Bollinger 20, 2', 'bg-cyan-500'], ['volume', 'Volume'], ['rsi', 'RSI 14']];
const OVERLAYS = [['zones', 'Supply & demand zones'], ['sr', 'Support / resistance'], ['trend', 'Trendlines'], ['structure', 'Market structure (HH / HL)']];
const BIASES = [
  { id: 'bullish', label: 'Bullish', icon: ArrowUp, on: 'border-emerald-500/60 bg-emerald-500/10 text-emerald-300' },
  { id: 'range', label: 'Range', icon: MoveHorizontal, on: 'border-slate-300 bg-slate-800 text-slate-50' },
  { id: 'bearish', label: 'Bearish', icon: ArrowDown, on: 'border-rose-500/60 bg-rose-500/10 text-rose-300' },
];
const TOOL_HINT = {
  hline: 'Tap a price to place a level', trend: 'Drag, or tap two points', zone: 'Drag, or tap two corners',
  pickEntry: 'Tap the chart to set your entry', pickSL: 'Tap the chart to set your stop loss', pickTP: 'Tap the chart to set your target',
};
const STATUS = { pending: 'Order pending', open: 'In trade', tp: 'Target hit', sl: 'Stopped out', expired: 'Not filled', closed: 'Closed manually' };
const HEADLINE = { tp: 'Target hit', sl: 'Stopped out', open: 'Still open at the end (marked to market)', expired: 'Order never filled', closed: 'Closed manually', pending: '' };
const regimeLabel = (id) => REGIMES.find((r) => r.id === id)?.label || id;

const snapTick = (m, p) => { const k = 10 ** m.decimals; return Math.round(Math.round(p / m.tick) * m.tick * k) / k; };
const numOf = (s) => (String(s).trim() === '' ? NaN : Number(s));
const signR = (r) => `${r >= 0 ? '+' : '−'}${Math.abs(r).toFixed(2)}R`;
const money = (ccy, v) => `${v < 0 ? '−' : ''}${ccy} ${Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: Math.abs(v) >= 100 ? 0 : 2 })}`;
const qty = (v) => v.toLocaleString('en-US', { maximumFractionDigits: 4 });

/** Stop and target two and four ATRs away, for a first trade plan. */
function prefillFor(sim, side) {
  const m = sim.market, c = sim.base[sim.cutBase - 1].c, R = sim.R, f = (p) => snapTick(m, p).toFixed(m.decimals);
  return { entry: c.toFixed(m.decimals), sl: f(c - side * R), tp: f(c + side * 2 * R) };
}

export default function PriceActionDrill({ drill }) {
  const preset = DRILL_PRESETS[drill] || null;
  const { user } = useAuth();
  const userId = user?.id;

  /* ---------------- chart and settings ---------------- */
  const [settings, setSettings] = useState(() => ({ ...DEFAULT_SETTINGS, seed: randomSeed(), ...preset?.settings }));
  const sim = useMemo(() => generateSimulation(settings), [settings]);
  const m = sim.market;
  const cutBar = sim.base[sim.cutBase - 1];
  const fmt = (p) => p.toFixed(m.decimals);

  const [viewTF, setViewTF] = useState(settings.drillTF);
  const [chartType, setChartType] = useState('candles');
  const [ind, setInd] = useState(() => ({ ema20: false, ema50: false, sma200: false, bb: false, volume: true, rsi: false, ...preset?.ind }));
  const [ov, setOv] = useState(() => ({ sr: false, zones: false, trend: false, structure: false, ...preset?.ov }));
  const [tool, setTool] = useState(preset?.tool || 'cursor');
  const [drawings, setDrawings] = useState([]);

  /* ---------------- the drill ---------------- */
  const [stage, setStage] = useState('predict'); // predict → playing ⇄ paused → done
  const [reveal, setReveal] = useState(sim.cutBase);
  const [speed, setSpeed] = useState(3);
  const [bias, setBias] = useState(null);
  const [error, setError] = useState(null);
  const [closeAt, setCloseAt] = useState(null);
  const [showMap, setShowMap] = useState(false);
  const [practiceOnly, setPracticeOnly] = useState(false);
  const [run, setRun] = useState(0); // bumped by "Retry this chart"

  /* ---------------- trade plan ---------------- */
  const [tradeOn, setTradeOn] = useState(!!preset?.trade);
  const [side, setSide] = useState(1);
  const [orderType, setOrderType] = useState('market');
  const [prices, setPrices] = useState(() => prefillFor(sim, 1));
  const [sizing, setSizing] = useState(loadSizing);
  const [sizingOpen, setSizingOpen] = useState(!!preset?.sizing);

  /* ---------------- stats ---------------- */
  const [data, setData] = useState(() => loadPractice(userId));
  useEffect(() => { setData(loadPractice(userId)); }, [userId]);
  const [setupOpen, setSetupOpen] = useState(() => typeof window === 'undefined' || window.matchMedia('(min-width: 1280px)').matches);

  // A new chart, or a retry of this one, starts the drill over. Done during render (not in an
  // effect) so no frame or effect ever sees the new chart with the old drill's state.
  const [resetFor, setResetFor] = useState({ sim, run });
  if (resetFor.sim !== sim || resetFor.run !== run) {
    setResetFor({ sim, run });
    setStage('predict');
    setReveal(sim.cutBase);
    setBias(null);
    setError(null);
    setCloseAt(null);
    setShowMap(false);
    setDrawings([]);
    setTool(preset?.tool || 'cursor');
    setOrderType('market');
    setPrices(prefillFor(sim, side));
    if (resetFor.sim !== sim) setViewTF(sim.drillTF);
  }

  const shownUpto = stage === 'predict' ? sim.cutBase : Math.min(Math.max(reveal, sim.cutBase), sim.endBase);
  const key = useMemo(() => chartKey(settings), [settings]);

  const plan = useMemo(() => {
    if (!tradeOn) return null;
    const entry = orderType === 'market' ? cutBar.c : numOf(prices.entry);
    const tp = numOf(prices.tp);
    return { side, type: orderType, entry, sl: numOf(prices.sl), tp: Number.isFinite(tp) ? tp : null };
  }, [tradeOn, orderType, prices, side, cutBar]);
  const planErr = plan ? validatePlan(plan) : null;
  const goodPlan = plan && !planErr ? plan : null;
  const size = goodPlan ? positionSize(m, { account: sizing.account[m.ccy], riskPct: sizing.riskPct, entry: goodPlan.entry, sl: goodPlan.sl }) : null;

  const tradeState = useMemo(() => (goodPlan && stage !== 'predict' ? evalTrade(sim, goodPlan, shownUpto, closeAt) : null), [goodPlan, stage, sim, shownUpto, closeAt]);
  const biasEval = useMemo(() => evalBias(sim), [sim]);
  const finalTrade = stage === 'done' ? tradeState : null;
  // The textbook read of the chart as it stood at the cut, for the debrief.
  const read = useMemo(() => (stage === 'done' ? readChart(aggregate(sim.base, sim.cutBase, sim.drillTF, sim.baseTF, sim.tz)) : null), [stage, sim]);

  /* ---------------- playback ---------------- */
  useEffect(() => {
    if (stage !== 'playing') return undefined;
    if (speed >= 999) { setReveal(sim.endBase); return undefined; }
    const perDrill = (sim.endBase - sim.cutBase) / sim.settings.future;
    let acc = 0, last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      acc += speed * perDrill * ((now - last) / 1000);
      last = now;
      const k = Math.floor(acc);
      if (k > 0) { acc -= k; setReveal((r) => Math.min(sim.endBase, r + k)); }
    }, 30);
    return () => window.clearInterval(id);
  }, [stage, speed, sim]);

  useEffect(() => {
    if ((stage === 'playing' || stage === 'paused') && reveal >= sim.endBase) {
      setStage('done');
      if (preset?.showMap) setShowMap(true);
    }
  }, [reveal, stage, sim, preset]);

  // Score each chart once. A retry, or the same seed and settings again, is practice only.
  const recorded = useRef(null);
  useEffect(() => {
    if (stage !== 'done' || recorded.current === resetFor || practiceOnly) return;
    recorded.current = resetFor;
    const counted = finalTrade && finalTrade.status !== 'expired';
    setData((prev) => {
      if (prev.history.some((h) => h.key === key)) return prev;
      const next = recordDrill(prev, { key, bias, truth: biasEval.truth, regime: sim.map.regime, market: m.id, tf: sim.drillTF, r: counted ? Math.round(finalTrade.r * 100) / 100 : null });
      savePractice(userId, next);
      return next;
    });
  }, [stage, resetFor, practiceOnly, finalTrade, key, bias, biasEval, sim, m, userId]);

  /* ---------------- canvas chart ---------------- */
  const candles = useMemo(() => aggregate(sim.base, shownUpto, viewTF, sim.baseTF, sim.tz), [sim, shownUpto, viewTF]);
  const fullLen = useMemo(() => aggregate(sim.base, sim.endBase, viewTF, sim.baseTF, sim.tz).length, [sim, viewTF]);
  const futureSlots = Math.max(0, fullLen - candles.length + (stage === 'done' ? 3 : 0));
  const fitCount = Math.max(30, Math.round((settings.visible * TF_MIN[sim.drillTF]) / TF_MIN[viewTF]));

  const canvasRef = useRef(null);
  const chartRef = useRef(null);
  const cbRef = useRef(null);
  cbRef.current = {
    onDraw: (d) => { setDrawings((ds) => [...ds, { ...d, id: Date.now() + Math.random() }]); setTool('cursor'); },
    onPick: (t, price) => {
      const v = fmt(snapTick(m, price));
      if (t === 'pickEntry') { setOrderType('limit'); setPrices((p) => ({ ...p, entry: v })); }
      if (t === 'pickSL') setPrices((p) => ({ ...p, sl: v }));
      if (t === 'pickTP') setPrices((p) => ({ ...p, tp: v }));
      setTool('cursor');
    },
  };
  useEffect(() => {
    const ch = new TraideChart(canvasRef.current, { onDraw: (d) => cbRef.current.onDraw(d), onPick: (t, p) => cbRef.current.onPick(t, p) });
    chartRef.current = ch;
    return () => ch.destroy();
  }, []);

  const tradeLines = useMemo(() => {
    if (!plan) return null;
    const ok = (v) => (Number.isFinite(v) ? v : null);
    return {
      side, entry: ok(plan.entry), sl: ok(plan.sl), tp: ok(plan.tp), market: orderType === 'market', startT: cutBar.t,
      filled: tradeState?.fillT != null, fillT: tradeState?.fillT, exitT: tradeState?.exitT, exitPrice: tradeState?.exitPrice,
    };
  }, [plan, side, orderType, cutBar, tradeState]);

  const chartReset = useRef(null);
  useEffect(() => {
    const reset = chartReset.current !== resetFor;
    chartReset.current = resetFor;
    chartRef.current?.update({
      candles, tf: viewTF, tfMs: TF_MIN[viewTF] * 60000, tz: sim.tz, decimals: m.decimals, chartType, ind, ov, fitCount, futureSlots,
      cutEndT: sim.base[sim.cutBase]?.t ?? null, showFutureMask: stage === 'predict', drawings, trade: tradeLines,
      engineMap: showMap && stage === 'done' ? sim.map : null, tool, watermark: `${m.mysteryName.replace('Mystery ', '')} · ${viewTF}`,
    }, reset);
  }, [candles, viewTF, sim, m, chartType, ind, ov, fitCount, futureSlots, stage, drawings, tradeLines, showMap, tool, resetFor]);

  /* ---------------- actions ---------------- */
  const update = (patch) => setSettings((s) => ({ ...s, ...patch }));
  const newChart = () => update({ seed: randomSeed() });
  const retry = () => setRun((r) => r + 1);
  const pickTool = (t) => setTool((cur) => (cur === t ? 'cursor' : t));
  const start = () => {
    if (!bias) { setError('Pick a bias first: that is the whole drill.'); return; }
    if (planErr) { setError(planErr); return; }
    setError(null);
    setTool('cursor');
    setPracticeOnly(data.history.some((h) => h.key === key));
    setStage('playing');
  };
  const step = () => {
    setReveal(sim.drillEnds.find((e) => e > shownUpto) ?? sim.endBase);
    if (stage === 'playing') setStage('paused');
  };
  const toggleTrade = (on) => { if (on) setPrices(prefillFor(sim, side)); setTradeOn(on); };
  const changeSide = (sd) => { setSide(sd); setPrices(prefillFor(sim, sd)); };
  const changeSizing = (patch) => setSizing((s) => { const next = { ...s, ...patch, account: { ...s.account, ...patch.account } }; saveSizing(next); return next; });
  const resetStats = () => {
    if (!window.confirm('Reset your drill stats and history on this device?')) return;
    const zero = { stats: { ...ZERO_STATS }, history: [] };
    setData(zero);
    savePractice(userId, zero);
  };

  /* ---------------- keyboard ---------------- */
  const keyRef = useRef(null);
  keyRef.current = (e) => {
    const t = e.target;
    if (e.ctrlKey || e.metaKey || e.altKey || t.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName)) return;
    const onButton = t.tagName === 'BUTTON';
    const k = e.key;
    let done = true;
    if (k === 'Escape' && tool !== 'cursor') setTool('cursor');
    else if (stage === 'predict' && ['1', '2', '3'].includes(k)) { setBias(BIASES[Number(k) - 1].id); setError(null); }
    else if (stage === 'predict' && k === 'Enter' && !onButton) start();
    else if ((stage === 'playing' || stage === 'paused') && k === ' ' && !onButton) setStage(stage === 'playing' ? 'paused' : 'playing');
    else if ((stage === 'playing' || stage === 'paused') && k === 'ArrowRight') step();
    else if (stage === 'done' && (k === 'n' || k === 'N')) newChart();
    else if (stage === 'done' && (k === 'r' || k === 'R')) retry();
    else done = false;
    if (done) e.preventDefault();
  };
  useEffect(() => {
    const h = (e) => keyRef.current(e);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  /* ---------------- derived text ---------------- */
  const regimeShown = settings.regime !== 'mystery' || stage === 'done';
  const cutT = sim.base[sim.cutBase].t;
  const drillMs = TF_MIN[sim.drillTF] * 60000;
  const eventsAfter = sim.map.events.filter((e) => e.t >= cutT && e.label !== 'Liquidity sweep');
  const rr = goodPlan?.tp != null ? Math.abs(goodPlan.tp - goodPlan.entry) / Math.abs(goodPlan.entry - goodPlan.sl) : null;
  const stopAtr = goodPlan ? Math.abs(goodPlan.entry - goodPlan.sl) / sim.R : null;
  const pnl = (r) => (size && !size.tooSmall ? r * size.actualRisk : null);
  const progress = ((shownUpto - sim.cutBase) / (sim.endBase - sim.cutBase)) * 100;

  return (
    <div className="space-y-4">
      {preset && <BriefCard drill={drill} preset={preset} />}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* ---------------- chart ---------------- */}
        <Card className="min-w-0 self-start overflow-hidden">
          <CardHeader
            icon={Target}
            title={m.mysteryName}
            label={`Price-action drill · ${regimeShown ? sim.map.regimeLabel : 'market type hidden'} · ${sim.drillTF}`}
            actions={<Badge className="hidden sm:inline-flex">{settings.visible} shown → predict next {settings.future}</Badge>}
          />
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 px-3 py-2">
            <div className="flex max-w-full overflow-x-auto rounded-lg bg-slate-900 p-0.5 [scrollbar-width:none]" role="group" aria-label="Timeframe">
              {sim.viewTFs.map((tf) => (
                <button key={tf} type="button" onClick={() => setViewTF(tf)} title={tf === sim.drillTF ? 'Drill timeframe' : undefined}
                  className={cn('relative rounded-md px-2.5 py-1 text-xs font-medium transition-colors', tf === viewTF ? 'bg-surface text-slate-100 shadow-sm' : 'text-slate-500 hover:text-slate-200')}>
                  {tf}
                  {tf === sim.drillTF && <span className="absolute right-1 top-1 h-1 w-1 rounded-full bg-amber-500" />}
                </button>
              ))}
            </div>
            <Select aria-label="Chart type" className="h-8 w-auto py-0 pl-2.5 text-xs" value={chartType} onChange={(e) => setChartType(e.target.value)} options={CHART_TYPES} />
            <Menu label="Indicators" icon={Activity}>
              {INDICATORS.map(([k, l, dot]) => (
                <CheckRow key={k} checked={ind[k]} onChange={(v) => setInd((s) => ({ ...s, [k]: v }))} label={l} dot={dot} />
              ))}
            </Menu>
            <Menu label="Analysis" icon={Layers}>
              {OVERLAYS.map(([k, l]) => <CheckRow key={k} checked={ov[k]} onChange={(v) => setOv((s) => ({ ...s, [k]: v }))} label={l} />)}
              <p className="px-2 pb-1 pt-2 text-2xs leading-relaxed text-slate-500">Drawn from the visible candles only: no peeking.</p>
            </Menu>
            <div className="flex rounded-lg bg-slate-900 p-0.5" role="group" aria-label="Drawing tools">
              <ToolBtn on={tool === 'cursor'} onClick={() => setTool('cursor')} icon={MousePointer2} title="Pan and crosshair (Esc)" />
              <ToolBtn on={tool === 'hline'} onClick={() => pickTool('hline')} icon={Minus} title="Horizontal level" />
              <ToolBtn on={tool === 'trend'} onClick={() => pickTool('trend')} icon={Slash} title="Trendline" />
              <ToolBtn on={tool === 'zone'} onClick={() => pickTool('zone')} icon={RectangleHorizontal} title="Zone box" />
              <ToolBtn onClick={() => setDrawings((d) => d.slice(0, -1))} disabled={!drawings.length} icon={Undo2} title="Undo last drawing" />
              <ToolBtn onClick={() => setDrawings([])} disabled={!drawings.length} icon={Trash2} title="Clear drawings" />
            </div>
            <div className="ml-auto flex items-center gap-1">
              {stage === 'done' && (
                <Button size="sm" variant={showMap ? 'subtle' : 'ghost'} icon={MapIcon} onClick={() => setShowMap((v) => !v)} aria-pressed={showMap}>Engine map</Button>
              )}
              <Button size="icon" variant="ghost" icon={Maximize2} onClick={() => chartRef.current?.fit()} title="Fit (double-click the chart)" aria-label="Fit chart" />
            </div>
          </div>
          <div className="relative h-[min(560px,62vh)] min-h-[320px]">
            <canvas ref={canvasRef} className={cn('block h-full w-full', tool !== 'cursor' && 'cursor-crosshair')} />
            {tool !== 'cursor' && (
              <div className="absolute left-1/2 top-3 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-slate-700 bg-surface py-1 pl-3 pr-1 text-xs text-slate-200 shadow-pop">
                {TOOL_HINT[tool]}
                <button type="button" onClick={() => setTool('cursor')} className="rounded-full px-2 py-0.5 text-slate-500 hover:bg-slate-900 hover:text-slate-100">Cancel</button>
              </div>
            )}
          </div>
          <p className="border-t border-slate-800 px-4 py-2 text-2xs text-slate-500">
            Drag to pan · scroll or pinch to zoom · drag the price axis to rescale · double-click to fit · drawings stay put across timeframes
          </p>
        </Card>

        {/* ---------------- your call ---------------- */}
        <div className="min-w-0 space-y-4">
          <Card>
            {stage === 'predict' && (
              <div className="space-y-4 p-4">
                <div>
                  <p className="text-[13px] font-semibold text-slate-100">1 · Your bias for the next {settings.future} {sim.drillTF} candles</p>
                  <div className="mt-2.5 grid grid-cols-3 gap-2">
                    {BIASES.map((b, i) => (
                      <button key={b.id} type="button" aria-pressed={bias === b.id} onClick={() => { setBias(b.id); setError(null); }}
                        className={cn('flex flex-col items-center gap-1 rounded-lg border px-2 py-2.5 text-xs font-semibold transition-colors',
                          bias === b.id ? b.on : 'border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-900')}>
                        <b.icon className="h-4 w-4" />
                        {b.label}
                        <span className="kbd">{i + 1}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-slate-800 pt-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[13px] font-semibold text-slate-100">2 · Trade plan <span className="font-normal text-slate-500">(optional)</span></p>
                    <Switch checked={tradeOn} onChange={toggleTrade} />
                  </div>
                  {tradeOn && (
                    <div className="mt-3 space-y-2.5">
                      <div className="flex flex-wrap gap-2">
                        <div className="flex rounded-lg bg-slate-900 p-0.5">
                          <SegBtn on={side > 0} onClick={() => changeSide(1)} className={side > 0 && 'text-emerald-300'}>Buy</SegBtn>
                          <SegBtn on={side < 0} onClick={() => changeSide(-1)} className={side < 0 && 'text-rose-300'}>Sell</SegBtn>
                        </div>
                        <div className="flex rounded-lg bg-slate-900 p-0.5">
                          <SegBtn on={orderType === 'market'} onClick={() => setOrderType('market')}>Market</SegBtn>
                          <SegBtn on={orderType === 'limit'} onClick={() => setOrderType('limit')}>Limit / stop</SegBtn>
                        </div>
                      </div>
                      <PriceField label="Entry" value={orderType === 'market' ? fmt(cutBar.c) : prices.entry} disabled={orderType === 'market'} step={m.tick}
                        onChange={(v) => setPrices((p) => ({ ...p, entry: v }))} onPick={() => pickTool('pickEntry')} picking={tool === 'pickEntry'} />
                      <PriceField label="Stop loss" value={prices.sl} step={m.tick} onChange={(v) => setPrices((p) => ({ ...p, sl: v }))} onPick={() => pickTool('pickSL')} picking={tool === 'pickSL'} />
                      <PriceField label="Target" value={prices.tp} step={m.tick} placeholder="optional" onChange={(v) => setPrices((p) => ({ ...p, tp: v }))} onPick={() => pickTool('pickTP')} picking={tool === 'pickTP'} />
                      {planErr ? (
                        <p className="rounded-md bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-300">{planErr}</p>
                      ) : (
                        <div className="grid grid-cols-3 gap-2 text-center">
                          <Metric label="Reward : risk" value={rr != null ? `1 : ${rr.toFixed(2)}` : '—'} />
                          <Metric label="Stop" value={`${stopAtr.toFixed(2)}× ATR`} />
                          <Metric label="Stop distance" value={`${((Math.abs(goodPlan.entry - goodPlan.sl) / goodPlan.entry) * 100).toFixed(2)}%`} />
                        </div>
                      )}
                      <SizingBox m={m} size={size} sizing={sizing} open={sizingOpen} setOpen={setSizingOpen} onChange={changeSizing} />
                    </div>
                  )}
                </div>

                {error && <p className="rounded-md bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-300">{error}</p>}
                <div className="flex gap-2">
                  <Button variant="primary" className="flex-1" icon={Play} onClick={start}>Reveal next {settings.future}</Button>
                  <Select aria-label="Replay speed" className="w-24" value={speed} onChange={(e) => setSpeed(Number(e.target.value))} options={SPEEDS} />
                </div>
                <p className="hidden items-center gap-1.5 text-2xs text-slate-500 [@media(hover:hover)]:flex">
                  <Keyboard className="h-3 w-3" /> <span className="kbd">1</span><span className="kbd">2</span><span className="kbd">3</span> pick · <span className="kbd">Enter</span> reveal
                </p>
              </div>
            )}

            {(stage === 'playing' || stage === 'paused') && (
              <div className="space-y-3 p-4">
                <div className="flex items-center justify-between">
                  <p className="text-[13px] font-semibold text-slate-100">Replaying the future…</p>
                  <span className="num text-2xs text-slate-500">{Math.round(progress)}%</span>
                </div>
                <Progress value={progress} />
                <div className="flex flex-wrap gap-2">
                  {stage === 'playing'
                    ? <Button size="sm" icon={Pause} onClick={() => setStage('paused')}>Pause</Button>
                    : <Button size="sm" icon={Play} onClick={() => setStage('playing')}>Play</Button>}
                  <Button size="sm" icon={StepForward} onClick={step}>+1 candle</Button>
                  <Button size="sm" icon={FastForward} onClick={() => setReveal(sim.endBase)}>Skip</Button>
                  <Select aria-label="Replay speed" className="h-8 w-20 py-0 text-xs" value={speed} onChange={(e) => setSpeed(Number(e.target.value))} options={SPEEDS.filter((s) => s.value < 999)} />
                </div>
                <p className="text-2xs text-slate-500">You called <b className="text-slate-300">{bias}</b>.</p>
                {tradeState && (
                  <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-800 px-3 py-2">
                    <Badge tone={tradeState.status === 'tp' ? 'emerald' : tradeState.status === 'sl' ? 'rose' : 'slate'}>{STATUS[tradeState.status]}</Badge>
                    {tradeState.status !== 'pending' && (
                      <span className={cn('num text-sm font-semibold', tradeState.r >= 0 ? 'text-emerald-400' : 'text-rose-400')}>
                        {signR(tradeState.r)}{pnl(tradeState.r) != null && <span className="ml-1.5 text-xs font-normal text-slate-500">≈ {money(m.ccy, pnl(tradeState.r))}</span>}
                      </span>
                    )}
                    {tradeState.status === 'open' && <Button size="xs" className="ml-auto" onClick={() => setCloseAt(shownUpto)}>Close now</Button>}
                    {tradeState.status === 'pending' && <Button size="xs" className="ml-auto" onClick={() => setCloseAt(shownUpto)}>Cancel order</Button>}
                  </div>
                )}
                <p className="hidden items-center gap-1.5 text-2xs text-slate-500 [@media(hover:hover)]:flex">
                  <Keyboard className="h-3 w-3" /> <span className="kbd">Space</span> play / pause · <span className="kbd">→</span> +1 candle
                </p>
              </div>
            )}

            {stage === 'done' && (
              <div className="space-y-3 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-semibold text-slate-100">Result</p>
                  {practiceOnly && <Badge>Practice run · not scored</Badge>}
                </div>
                <Verdict tone={bias === biasEval.truth ? 'win' : 'loss'} title={bias === biasEval.truth ? 'Bias correct' : 'Bias missed'}>
                  You said <b>{bias}</b>; the market went <b>{biasEval.truth}</b> ({biasEval.moveR >= 0 ? '+' : '−'}{Math.abs(biasEval.moveR).toFixed(1)} ATR. Range means within ±{biasEval.threshold.toFixed(1)}).
                </Verdict>
                {finalTrade && (
                  <Verdict tone={finalTrade.status === 'expired' ? 'neutral' : finalTrade.r > 0 ? 'win' : 'loss'}
                    title={<>{HEADLINE[finalTrade.status]}{finalTrade.status !== 'expired' && <span className="num ml-1.5">{signR(finalTrade.r)}</span>}</>}>
                    {finalTrade.status !== 'expired'
                      ? <>Best point +{finalTrade.mfeR.toFixed(2)}R, worst −{finalTrade.maeR.toFixed(2)}R.{pnl(finalTrade.r) != null && <> At your size that is <b>{money(m.ccy, pnl(finalTrade.r))}</b>.</>} </>
                      : 'Price never reached your entry. '}
                    {finalTrade.note || ''}
                  </Verdict>
                )}
                <Verdict tone="neutral" title={`Market type: ${sim.map.regimeLabel}`}>
                  {REGIMES.find((r) => r.id === sim.map.regime)?.hint}.
                  {eventsAfter.length > 0 && <> After your cut: {eventsAfter.map((e) => `${e.label.toLowerCase()} (~${Math.max(1, Math.round((e.t - cutT) / drillMs) + 1)} candles in)`).join(', ')}.</>}
                </Verdict>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button variant="primary" className="flex-1" icon={ArrowRight} onClick={newChart}>Next drill</Button>
                  <Button icon={RotateCcw} onClick={retry}>Retry</Button>
                </div>
                <p className="text-2xs leading-relaxed text-slate-500">
                  {showMap ? 'The engine map shows the hidden zones, trendline, range and events the simulator traded off. Compare it with what you drew.' : 'Turn on the engine map to see the zones and events the simulator traded off.'}
                  {' '}Retries are practice and are not scored.
                </p>
                <p className="hidden items-center gap-1.5 text-2xs text-slate-500 [@media(hover:hover)]:flex">
                  <Keyboard className="h-3 w-3" /> <span className="kbd">N</span> next drill · <span className="kbd">R</span> retry
                </p>
              </div>
            )}
          </Card>

          {stage === 'done' && read && <Debrief read={read} truth={biasEval.truth} />}

          {/* ---------------- setup ---------------- */}
          <Card>
            <button type="button" onClick={() => setSetupOpen((v) => !v)} aria-expanded={setupOpen} className="flex w-full items-center gap-2.5 px-4 py-3 text-left">
              <SlidersHorizontal className="h-4 w-4 text-slate-500" />
              <span className="flex-1 text-sm font-semibold text-slate-100">Drill setup</span>
              <span className="truncate text-2xs text-slate-500">{m.label.split(' (')[0]} · {settings.drillTF}</span>
              <ChevronDown className={cn('h-4 w-4 text-slate-500 transition-transform', setupOpen && 'rotate-180')} />
            </button>
            {setupOpen && (
              <div className="space-y-3 border-t border-slate-800 p-4">
                <Field label="Market" hint={m.note}>
                  <Select value={settings.marketId} onChange={(e) => update({ marketId: e.target.value })} options={MARKETS.map((x) => ({ value: x.id, label: x.label }))} />
                </Field>
                <Field label="Market type" hint={settings.regimePool && settings.regime === 'mystery' ? `Hidden, one of: ${settings.regimePool.map(regimeLabel).join(', ').toLowerCase()}` : REGIMES.find((r) => r.id === settings.regime)?.hint}>
                  <Select value={settings.regime} onChange={(e) => update({ regime: e.target.value })} options={REGIMES.map((r) => ({ value: r.id, label: r.label }))} />
                </Field>
                <div>
                  <p className="mb-1.5 text-xs font-medium text-slate-300">Volatility</p>
                  <div className="grid grid-cols-4 rounded-lg bg-slate-900 p-0.5">
                    {['low', 'normal', 'high', 'extreme'].map((v) => (
                      <SegBtn key={v} on={settings.vol === v} onClick={() => update({ vol: v })}>{v[0].toUpperCase() + v.slice(1)}</SegBtn>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                  {[['clustering', 'Vol clustering'], ['news', 'News shocks'], ['sweeps', 'Liquidity sweeps'], ['gaps', 'Gaps']].map(([k, l]) => (
                    <CheckRow key={k} checked={settings[k]} onChange={(v) => update({ [k]: v })} label={l} />
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Drill timeframe"><Select value={settings.drillTF} onChange={(e) => update({ drillTF: e.target.value })} options={DRILL_TFS} /></Field>
                  <Field label="Candles shown"><Select value={settings.visible} onChange={(e) => update({ visible: Number(e.target.value) })} options={[60, 100, 150, 200].map((v) => ({ value: v, label: String(v) }))} /></Field>
                  <Field label="Predict next"><Select value={settings.future} onChange={(e) => update({ future: Number(e.target.value) })} options={[5, 10, 20, 30, 50].map((v) => ({ value: v, label: String(v) }))} /></Field>
                  <Field label="Cut point"><Select value={settings.cutMode} onChange={(e) => update({ cutMode: e.target.value })} options={[{ value: 'keyLevel', label: 'At a key level' }, { value: 'random', label: 'Random' }]} /></Field>
                </div>
                <div className="flex items-end gap-2">
                  <Field label="Seed" hint="Same seed and settings give the same chart" className="flex-1">
                    <Input type="number" inputMode="numeric" value={settings.seed} onChange={(e) => update({ seed: Math.max(1, Math.floor(Number(e.target.value) || 1)) })} />
                  </Field>
                </div>
                <Button className="w-full" icon={Dices} onClick={newChart}>New chart</Button>
              </div>
            )}
          </Card>
        </div>
      </div>

      <StatsCard data={data} onReset={resetStats} />
    </div>
  );
}

/* ====================================================================== */

function BriefCard({ preset, drill }) {
  const title = DRILLS.find((d) => d.value === drill)?.label || drill;
  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-900"><Lightbulb className="h-4 w-4 text-amber-400" /></span>
        <div className="min-w-0 flex-1">
          <p className="label">Lesson drill</p>
          <p className="text-sm font-semibold text-slate-100">{title}</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-300">{preset.goal}</p>
          <ul className="mt-2.5 grid gap-1.5 md:grid-cols-3">
            {preset.tips.map((t) => (
              <li key={t} className="flex gap-2 text-2xs leading-relaxed text-slate-400"><Check className="mt-0.5 h-3 w-3 shrink-0 text-slate-500" />{t}</li>
            ))}
          </ul>
        </div>
      </div>
    </Card>
  );
}

function Menu({ label, icon: Icon, children }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <Button size="sm" variant={open ? 'subtle' : 'ghost'} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        {Icon && <Icon className="h-3.5 w-3.5" />}{label}<ChevronDown className={cn('h-3 w-3 transition-transform', open && 'rotate-180')} />
      </Button>
      {open && <div className="absolute left-0 top-full z-30 mt-1 w-60 rounded-lg border border-slate-800 bg-surface p-1 shadow-pop">{children}</div>}
    </div>
  );
}

function CheckRow({ checked, onChange, label, dot }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs text-slate-300 hover:bg-slate-900">
      <input type="checkbox" className="h-3.5 w-3.5 accent-slate-100" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
      {dot && <span className={cn('h-2 w-2 rounded-full', dot)} />}
      {label}
    </label>
  );
}

function ToolBtn({ on, icon: Icon, ...p }) {
  return (
    <button type="button" aria-pressed={on} aria-label={p.title} {...p}
      className={cn('grid h-7 w-7 place-items-center rounded-md transition-colors disabled:opacity-40', on ? 'bg-surface text-slate-100 shadow-sm' : 'text-slate-500 hover:text-slate-200')}>
      <Icon className="h-3.5 w-3.5" />
    </button>
  );
}

function SegBtn({ on, className, children, ...p }) {
  return (
    <button type="button" aria-pressed={on} {...p}
      className={cn('rounded-md px-3 py-1 text-xs font-medium transition-colors', on ? 'bg-surface text-slate-100 shadow-sm' : 'text-slate-500 hover:text-slate-200', on && className)}>
      {children}
    </button>
  );
}

function PriceField({ label, value, onChange, disabled, step, placeholder, onPick, picking }) {
  return (
    <label className="grid grid-cols-[76px_1fr_auto] items-center gap-2">
      <span className="text-xs text-slate-400">{label}</span>
      <Input type="number" inputMode="decimal" step={step} value={value} disabled={disabled} placeholder={placeholder}
        className="num h-8 py-1 text-xs disabled:opacity-60" onChange={(e) => onChange(e.target.value)} />
      {disabled ? <span className="w-8" /> : (
        <button type="button" onClick={onPick} title="Pick on chart" aria-label={`Pick ${label.toLowerCase()} on chart`} aria-pressed={picking}
          className={cn('grid h-8 w-8 place-items-center rounded-lg border transition-colors', picking ? 'border-primary bg-primary text-primary-fg' : 'border-slate-700 text-slate-400 hover:bg-slate-900')}>
          <Crosshair className="h-3.5 w-3.5" />
        </button>
      )}
    </label>
  );
}

function Metric({ label, value }) {
  return (
    <div className="rounded-md bg-slate-900 px-2 py-1.5">
      <p className="text-2xs text-slate-500">{label}</p>
      <p className="num text-xs font-semibold text-slate-100">{value}</p>
    </div>
  );
}

function SizingBox({ m, size, sizing, open, setOpen, onChange }) {
  const account = sizing.account[m.ccy];
  return (
    <div className="rounded-lg border border-slate-800">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-2 px-3 py-2 text-left">
        <span className="flex-1 text-xs font-medium text-slate-300">Position size</span>
        <span className="num text-xs text-slate-100">
          {size && !size.tooSmall ? `${qty(size.units)} ${m.unit}` : '—'}
        </span>
        <ChevronDown className={cn('h-3.5 w-3.5 text-slate-500 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="space-y-2.5 border-t border-slate-800 p-3">
          <div className="grid grid-cols-2 gap-2">
            <Field label={`Account (${m.ccy})`}>
              <Input type="number" inputMode="decimal" min="0" className="num h-8 py-1 text-xs" value={account}
                onChange={(e) => onChange({ account: { [m.ccy]: Math.max(0, Number(e.target.value) || 0) } })} />
            </Field>
            <Field label="Risk per trade %">
              <Input type="number" inputMode="decimal" min="0" step="0.25" className="num h-8 py-1 text-xs" value={sizing.riskPct}
                onChange={(e) => onChange({ riskPct: Math.max(0, Number(e.target.value) || 0) })} />
            </Field>
          </div>
          {size ? (
            size.tooSmall ? (
              <p className="rounded-md bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-300">The stop is too wide for this risk: the size rounds down to zero. Tighten the stop or skip the trade.</p>
            ) : (
              <div className="grid grid-cols-3 gap-2 text-center">
                <Metric label="Size" value={`${qty(size.units)}${size.lots != null ? ` (${size.lots.toFixed(2)} lots)` : ''}`} />
                <Metric label="At risk" value={money(m.ccy, size.actualRisk)} />
                <Metric label="Position value" value={money(m.ccy, size.notional)} />
              </div>
            )
          ) : <p className="text-2xs text-slate-500">Set an account size, a risk % and a valid stop.</p>}
          <p className="text-2xs leading-relaxed text-slate-500">
            Size = {money(m.ccy, account * (sizing.riskPct / 100))} at risk ÷ stop distance, rounded down to whole {m.unitStep < 1 ? `${m.unitStep} ` : m.unitStep > 1 ? `${qty(m.unitStep)}s of ` : ''}{m.unit}.
          </p>
        </div>
      )}
    </div>
  );
}

function Verdict({ tone, title, children }) {
  const T = {
    win: { box: 'border-emerald-500/30 bg-emerald-500/5', title: 'text-emerald-300', Icon: Check },
    loss: { box: 'border-rose-500/30 bg-rose-500/5', title: 'text-rose-300', Icon: X },
    neutral: { box: 'border-slate-800 bg-slate-900/50', title: 'text-slate-100', Icon: Info },
  }[tone];
  return (
    <div className={cn('rounded-lg border px-3 py-2.5', T.box)}>
      <p className={cn('flex items-center gap-1.5 text-[13px] font-semibold', T.title)}><T.Icon className="h-3.5 w-3.5 shrink-0" />{title}</p>
      <p className="mt-1 text-xs leading-relaxed text-slate-400">{children}</p>
    </div>
  );
}

function Debrief({ read, truth }) {
  const match = read.lean === truth;
  const vote = (v) => (v > 0
    ? <ArrowUp className="h-3.5 w-3.5 text-emerald-400" aria-label="bullish" />
    : v < 0 ? <ArrowDown className="h-3.5 w-3.5 text-rose-400" aria-label="bearish" /> : <Minus className="h-3.5 w-3.5 text-slate-500" aria-label="neutral" />);
  return (
    <Card>
      <CardHeader icon={Brain} title="What the chart showed at your cut" label={`Textbook read: ${read.lean} (score ${read.score > 0 ? '+' : ''}${read.score})`} />
      <div className="space-y-3 p-4">
        <ul className="space-y-2">
          {read.signals.map((s) => (
            <li key={s.label} className="flex gap-2.5">
              <span className="mt-0.5 shrink-0">{vote(s.vote)}</span>
              <p className="text-xs leading-relaxed text-slate-400"><b className="font-medium text-slate-200">{s.label}.</b> {s.text}</p>
            </li>
          ))}
          {read.notes.map((n) => (
            <li key={n} className="flex gap-2.5"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" /><p className="text-xs leading-relaxed text-slate-400">{n}</p></li>
          ))}
        </ul>
        <p className={cn('rounded-md px-2.5 py-2 text-xs leading-relaxed', match ? 'bg-emerald-500/10 text-emerald-300' : 'bg-slate-900 text-slate-300')}>
          {match
            ? `The textbook read (${read.lean}) matched what happened.`
            : `The textbook read was ${read.lean}, but the market went ${truth}. Good reads still lose sometimes: judge the process over many charts, not one.`}
        </p>
      </div>
    </Card>
  );
}

function StatsCard({ data, onReset }) {
  const s = data.stats;
  const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '—');
  const byRegime = accuracyByRegime(data.history);
  const items = [
    ['Drills', String(s.drills)],
    ['Bias accuracy', pct(s.biasRight, s.drills)],
    ['Trades', String(s.trades)],
    ['Win rate', pct(s.wins, s.trades)],
    ['Net R', `${s.netR >= 0 ? '+' : '−'}${Math.abs(s.netR).toFixed(2)}`, s.netR > 0 ? 'text-emerald-400' : s.netR < 0 ? 'text-rose-400' : ''],
    ['Avg R / trade', s.trades ? `${s.netR / s.trades >= 0 ? '+' : '−'}${Math.abs(s.netR / s.trades).toFixed(2)}` : '—'],
    ['Streak / best', `${s.streak} / ${s.best}`],
  ];
  return (
    <Card>
      <CardHeader icon={Target} title="Your drill stats" label="Kept on this device · retries are not scored"
        actions={s.drills > 0 && <Button size="xs" variant="ghost" onClick={onReset}>Reset</Button>} />
      <div className="grid grid-cols-2 gap-px bg-slate-800 sm:grid-cols-4 lg:grid-cols-7">
        {items.map(([l, v, tone]) => (
          <div key={l} className="bg-surface px-4 py-3">
            <p className="text-2xs text-slate-500">{l}</p>
            <p className={cn('num mt-0.5 text-lg font-semibold text-slate-100', tone)}>{v}</p>
          </div>
        ))}
        <div className="bg-surface lg:hidden" />
      </div>
      {byRegime.length > 0 && (
        <div className="border-t border-slate-800 p-4">
          <p className="label mb-2.5">Bias accuracy by market type</p>
          <div className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {byRegime.map((r) => (
              <div key={r.regime}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-slate-300">{regimeLabel(r.regime)}</span>
                  <span className="num text-slate-500">{r.right}/{r.n} · {Math.round((r.right / r.n) * 100)}%</span>
                </div>
                <Progress value={r.right} max={r.n} tone={r.right / r.n >= 0.6 ? 'emerald' : r.right / r.n < 0.4 ? 'rose' : 'blue'} />
              </div>
            ))}
          </div>
          <p className="mt-3 text-2xs leading-relaxed text-slate-500">Random guessing scores about 33% with three choices. Your weakest market type is where practice pays most.</p>
        </div>
      )}
    </Card>
  );
}
