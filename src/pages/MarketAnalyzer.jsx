import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ComposedChart, Line, Bar, XAxis, YAxis, ResponsiveContainer, ReferenceLine, CartesianGrid, Cell, Tooltip } from 'recharts';
import { ScanSearch, Activity, Layers, Target, Gauge } from 'lucide-react';
import { Card, CardHeader, PageHeader, Select, Badge, ChartTooltip } from '../components/ui';
import AdvancedPriceChart from '../components/market/AdvancedPriceChart';
import LivePriceDisplay from '../components/market/LivePriceDisplay';
import { generateHistory } from '../components/market/priceEngine';
import { useLivePrice } from '../components/market/useLivePrice';
import { NSE_STOCKS, GLOBAL_SYMBOLS, STOCK_MAP, GLOBAL_MAP } from '../components/nse/nseData';
import { rsi, macd, sma, ema, atr, bollinger, detectZones, returns, stdev } from '../lib/indicators';
import { previousSession, sessionOf } from '../lib/candles';
import { cn, fmtNum } from '../lib/utils';

const ALL = [...NSE_STOCKS.map((s) => ({ value: s.ticker, label: `${s.ticker} · ${s.name}` })), ...GLOBAL_SYMBOLS.map((g) => ({ value: g.ticker, label: `${g.ticker} · ${g.name}` }))];

export default function MarketAnalyzer() {
  const [params] = useSearchParams();
  const [sym, setSym] = useState(() => (ALL.some((o) => o.value === params.get('s')) ? params.get('s') : 'EQTY'));
  const q = useLivePrice(sym);
  const dp = GLOBAL_MAP[sym]?.dp ?? 2;
  const a = useMemo(() => {
    const h = generateHistory(sym);
    const c = h.map((x) => x.close);
    const r = rsi(c), m = macd(c), bb = bollinger(c).at(-1), at = atr(h).at(-1);
    const vol = stdev(returns(c.slice(-30))) * Math.sqrt(252) * 100;
    const zones = detectZones(h.slice(-90));
    const last = c.at(-1);
    // Daily pivots come from the last finished session (not today's partial candle).
    const pivots = (() => { const y = previousSession(h, sessionOf(STOCK_MAP[sym] ? { cls: 'stocks', market: 'NSE' } : GLOBAL_MAP[sym])) || h.at(-2); const p = (y.high + y.low + y.close) / 3; return { P: p, R1: 2 * p - y.low, S1: 2 * p - y.high, R2: p + (y.high - y.low), S2: p - (y.high - y.low) }; })();
    const sig = [
      ['Price vs SMA 20', last > sma(c, 20).at(-1)], ['Price vs SMA 50', last > sma(c, 50).at(-1)], ['Price vs SMA 200', last > sma(c, 200).at(-1)],
      ['EMA 12 > EMA 26', ema(c, 12).at(-1) > ema(c, 26).at(-1)], ['MACD > signal', m.at(-1).hist > 0], ['RSI > 50', r.at(-1) > 50],
    ];
    const bulls = sig.filter((s) => s[1]).length;
    const sub = h.slice(-90).map((x, i) => ({ date: x.date, rsi: r[r.length - 90 + i], hist: m[m.length - 90 + i].hist, macd: m[m.length - 90 + i].macd, signal: m[m.length - 90 + i].signal }));
    return { r: r.at(-1), m: m.at(-1), bb, at, vol, zones, pivots, sig, bulls, sub, last };
  }, [sym]);
  const verdict = a.bulls >= 5 ? ['Strong bullish', 'emerald'] : a.bulls >= 4 ? ['Bullish', 'emerald'] : a.bulls <= 1 ? ['Strong bearish', 'rose'] : a.bulls <= 2 ? ['Bearish', 'rose'] : ['Neutral', 'amber'];

  return (
    <div className="space-y-4">
      <PageHeader icon={ScanSearch} eyebrow="Intelligence" title="Market Analyzer" subtitle="Deep technical read on any instrument: structure, momentum, volatility, levels" tone="blue"
        actions={<Select data-tour="ma-picker" aria-label="Choose an instrument" className="w-72" value={sym} onChange={(e) => setSym(e.target.value)} options={ALL} />} />

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <Card data-tour="ma-chart">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-800/70 p-4">
            <div><p className="label">{STOCK_MAP[sym]?.sector ?? GLOBAL_MAP[sym]?.asset}</p><p className="mt-0.5 text-lg font-semibold text-slate-50">{STOCK_MAP[sym]?.name ?? GLOBAL_MAP[sym]?.name}</p></div>
            <LivePriceDisplay ticker={sym} size="lg" />
          </div>
          <div className="p-4">
            <AdvancedPriceChart ticker={sym} height={340} zones={a.zones} levels={[{ value: a.pivots.R1, label: 'R1', color: '#f43f5e' }, { value: a.pivots.S1, label: 'S1', color: '#10b981' }]} />
            <div className="mt-2 h-[110px]">
              <p className="label mb-1">RSI 14</p>
              <ResponsiveContainer>
                <ComposedChart data={a.sub} margin={{ right: 60 }}>
                  <ReferenceLine y={70} stroke="#f43f5e" strokeDasharray="3 3" strokeOpacity={0.5} />
                  <ReferenceLine y={30} stroke="#10b981" strokeDasharray="3 3" strokeOpacity={0.5} />
                  <XAxis dataKey="date" hide />
                  <YAxis domain={[0, 100]} hide />
                  <Tooltip content={<ChartTooltip formatter={(v) => v?.toFixed(1)} />} />
                  <Line dataKey="rsi" name="RSI" stroke="#c084fc" dot={false} strokeWidth={1.5} isAnimationActive={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 h-[110px]">
              <p className="label mb-1">MACD 12/26/9</p>
              <ResponsiveContainer>
                <ComposedChart data={a.sub} margin={{ right: 60 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="date" hide />
                  <YAxis hide />
                  <Tooltip content={<ChartTooltip formatter={(v) => v?.toFixed(3)} />} />
                  <Bar dataKey="hist" name="Hist" isAnimationActive={false}>{a.sub.map((d, i) => <Cell key={i} fill={d.hist >= 0 ? '#10b98199' : '#f43f5e99'} />)}</Bar>
                  <Line dataKey="macd" name="MACD" stroke="#60a5fa" dot={false} strokeWidth={1.3} isAnimationActive={false} />
                  <Line dataKey="signal" name="Signal" stroke="#fbbf24" dot={false} strokeWidth={1.3} isAnimationActive={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </Card>

        <div className="space-y-4">
          <Card data-tour="ma-consensus" className="p-5 text-center">
            <p className="label">Technical consensus</p>
            <p className={cn('mt-2 text-2xl font-bold', verdict[1] === 'emerald' ? 'text-emerald-400' : verdict[1] === 'rose' ? 'text-rose-400' : 'text-amber-400')}>{verdict[0]}</p>
            <div className="mx-auto mt-3 flex max-w-[220px] gap-1">{a.sig.map((s, i) => <span key={i} className={cn('h-2 flex-1 rounded-full', s[1] ? 'bg-emerald-500' : 'bg-rose-500')} />)}</div>
            <p className="num mt-2 text-xs text-slate-500">{a.bulls} of {a.sig.length} signals bullish</p>
          </Card>
          <Card>
            <CardHeader label="Signals" title="Indicator checklist" icon={Activity} />
            <div className="divide-y divide-slate-800/50">
              {a.sig.map(([l, v]) => <div key={l} className="flex items-center justify-between px-4 py-2 text-xs"><span className="text-slate-400">{l}</span><Badge tone={v ? 'emerald' : 'rose'}>{v ? 'bullish' : 'bearish'}</Badge></div>)}
            </div>
          </Card>
          <Card data-tour="ma-pivots">
            <CardHeader label="Levels" title="Daily pivots" icon={Target} iconTone="text-amber-400" />
            <div className="space-y-1 p-3">
              {['R2', 'R1', 'P', 'S1', 'S2'].map((k) => {
                const v = a.pivots[k];
                const near = q && Math.abs(q.price - v) / v < 0.005;
                return (
                  <div key={k} className={cn('flex items-center justify-between rounded-md px-3 py-1.5 text-xs', near ? 'bg-amber-500/10 ring-1 ring-amber-500/30' : 'bg-slate-950/40')}>
                    <span className={cn('font-semibold', k.startsWith('R') ? 'text-rose-400' : k.startsWith('S') ? 'text-emerald-400' : 'text-slate-300')}>{k}</span>
                    <span className="num text-slate-200">{fmtNum(v, dp)}</span>
                  </div>
                );
              })}
            </div>
          </Card>
          <Card>
            <CardHeader label="Volatility" title="Risk metrics" icon={Gauge} iconTone="text-rose-400" />
            <div className="grid grid-cols-2 gap-2 p-3 text-xs">
              {[['RSI', a.r.toFixed(1)], ['ATR 14', fmtNum(a.at, dp)], ['Ann. vol (30d)', `${a.vol.toFixed(1)}%`], ['BB width', `${(((a.bb.upper - a.bb.lower) / a.bb.mid) * 100).toFixed(2)}%`]].map(([l, v]) => (
                <div key={l} className="rounded-lg bg-slate-950/50 p-2.5"><p className="label !text-xxs">{l}</p><p className="num mt-0.5 font-semibold text-slate-100">{v}</p></div>
              ))}
            </div>
          </Card>
          <Card>
            <CardHeader label="Structure" title="Detected zones" icon={Layers} />
            <div className="space-y-1.5 p-3">
              {a.zones.map((z, i) => (
                <div key={i} className="flex items-center gap-2 text-xs">
                  <Badge tone={z.type === 'demand' ? 'emerald' : 'rose'}>{z.type}</Badge>
                  <span className="num text-slate-300">{fmtNum(z.price_low, dp)} – {fmtNum(z.price_high, dp)}</span>
                  <span className="ml-auto text-2xs text-slate-500">{z.date.slice(5)}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
