import { useMemo } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { RadarChart, PolarGrid, PolarAngleAxis, Radar, ResponsiveContainer, Tooltip } from 'recharts';
import { Gauge, Lightbulb, Users, LineChart, Eye, Plus } from 'lucide-react';
import { Card, CardHeader, PageHeader, Select, ScoreRing, Badge, Progress, ChartTooltip, Button } from '../components/ui';
import AdvancedPriceChart from '../components/market/AdvancedPriceChart';
import LivePriceDisplay from '../components/market/LivePriceDisplay';
import { NSE_STOCKS, STOCK_MAP, SECTOR_COLORS } from '../components/nse/nseData';
import { scoreStock } from '../api/aiEngine';
import { detectZones } from '../lib/indicators';
import { generateHistory } from '../components/market/priceEngine';
import { useLivePrices } from '../components/market/useLivePrice';
import { useEntityList, useEntityMutations } from '../lib/hooks';
import { cn, fmtKES } from '../lib/utils';

const PILLAR_TONE = (v) => (v >= 70 ? 'emerald' : v >= 50 ? 'blue' : v >= 35 ? 'amber' : 'rose');

export default function StockAnalyzer() {
  const [params, setParams] = useSearchParams();
  const ticker = STOCK_MAP[params.get('t')] ? params.get('t') : 'SCOM';
  const quotes = useLivePrices();
  const priceBucket = Math.round(quotes[ticker].price * 20);
  const sc = useMemo(() => scoreStock(ticker), [ticker, priceBucket]); // eslint-disable-line react-hooks/exhaustive-deps
  const s = sc.fundamentals;
  const t = sc.technicals;
  const zones = useMemo(() => detectZones(generateHistory(ticker).slice(-66)), [ticker]);
  const peers = useMemo(() => NSE_STOCKS.filter((p) => p.sector === s.sector).map((p) => scoreStock(p.ticker)).sort((a, b) => b.overall - a.overall), [s.sector, priceBucket]); // eslint-disable-line react-hooks/exhaustive-deps
  const { data: watch = [] } = useEntityList('NSEWatchlist');
  const wm = useEntityMutations('NSEWatchlist', { successMsg: { create: `${ticker} added to watchlist` } });
  const watching = watch.some((w) => w.ticker === ticker);
  const radar = Object.entries(sc.pillars).map(([k, v]) => ({ k: k[0].toUpperCase() + k.slice(1), v: Math.round(v) }));
  const mcap = s.shares * quotes[ticker].price;

  return (
    <div className="space-y-4">
      <PageHeader icon={Gauge} eyebrow="Kenya · Fundamental engine" title="Stock Analyzer" subtitle="Six-pillar scoring across valuation, income, quality, safety, growth and momentum" tone="cyan"
        actions={<Select data-tour="stock-picker" aria-label="Choose a stock" className="w-64" value={ticker} onChange={(e) => setParams({ t: e.target.value })} options={NSE_STOCKS.map((x) => ({ value: x.ticker, label: `${x.ticker} · ${x.name}` }))} />} />

      <Card data-tour="stock-hero" className="overflow-hidden">
        <div className="absolute inset-0 opacity-50" style={{ background: `radial-gradient(600px 200px at 0% 0%, ${SECTOR_COLORS[s.sector]}22, transparent)` }} />
        <div className="relative flex flex-col gap-6 p-5 lg:flex-row lg:items-center">
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="grid h-12 w-12 place-items-center rounded-2xl border border-slate-700 bg-slate-900 text-sm font-bold text-slate-50">{ticker}</span>
              <div>
                <h2 className="text-xl font-semibold text-slate-50">{s.name}</h2>
                <div className="mt-0.5 flex items-center gap-2"><Badge tone="slate"><span className="h-1.5 w-1.5 rounded-full" style={{ background: SECTOR_COLORS[s.sector] }} />{s.sector}</Badge><Badge tone="slate">NSE: {ticker}</Badge></div>
              </div>
            </div>
            <div className="mt-4"><LivePriceDisplay ticker={ticker} size="xl" prefix="KES " /></div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button data-tour="stock-watch" size="sm" variant={watching ? 'secondary' : 'subtle'} icon={watching ? Eye : Plus} disabled={watching} onClick={() => wm.create.mutate({ ticker, company_name: s.name })}>{watching ? 'On watchlist' : 'Add to watchlist'}</Button>
              <Link to="/NSEHub?tab=journal&new=1"><Button size="sm" variant="success">Log trade</Button></Link>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-x-6 gap-y-3 text-xs sm:grid-cols-4">
            {[['Market cap', `KES ${fmtKES(mcap, { compact: true })}`], ['P/E', s.pe ? `${s.pe}×` : 'n/a'], ['EPS', `KES ${s.eps}`], ['Div. yield', `${s.dy}%`], ['ROE', `${s.roe}%`], ['Debt/Equity', s.de], ['Beta', s.beta], ['52w range', `${t.lo52.toFixed(1)}–${t.hi52.toFixed(1)}`]].map(([l, v]) => (
              <div key={l}><p className="label !text-xxs">{l}</p><p className="num mt-0.5 font-semibold text-slate-100">{v}</p></div>
            ))}
          </div>
          <div data-tour="stock-score" className="flex flex-col items-center">
            <ScoreRing value={sc.overall} size={140} label="TRAIDE score" sublabel={sc.verdict} />
          </div>
        </div>
      </Card>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card data-tour="stock-pillars">
          <CardHeader label="Scoring" title="Six pillars" icon={Gauge} iconTone="text-cyan-400" />
          <div className="h-[240px]">
            <ResponsiveContainer>
              <RadarChart data={radar} outerRadius="72%">
                <PolarGrid stroke="#e5e5e5" />
                <PolarAngleAxis dataKey="k" tick={{ fill: '#737373', fontSize: 11 }} />
                <Radar dataKey="v" stroke="#22d3ee" fill="#22d3ee" fillOpacity={0.22} strokeWidth={2} />
                <Tooltip content={<ChartTooltip />} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-2.5 px-4 pb-4">
            {radar.map((p) => (
              <div key={p.k}><div className="mb-1 flex justify-between text-xs"><span className="text-slate-400">{p.k}</span><span className="num text-slate-200">{p.v}</span></div><Progress value={p.v} tone={PILLAR_TONE(p.v)} /></div>
            ))}
          </div>
        </Card>

        <Card data-tour="stock-chart" className="xl:col-span-2">
          <CardHeader label="Price action" title="Chart with detected supply/demand zones" icon={LineChart} actions={<Badge tone="slate">{zones.length} zones</Badge>} />
          <div className="p-4"><AdvancedPriceChart ticker={ticker} height={330} zones={zones} /></div>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_1.4fr]">
        <Card>
          <CardHeader label="AI analysis" title="What stands out" icon={Lightbulb} iconTone="text-amber-400" actions={<Badge tone="purple">auto</Badge>} />
          <div className="space-y-2 p-4">
            {sc.notes.map((n) => <p key={n} className="flex gap-2 rounded-lg border border-slate-800 bg-slate-950/40 p-2.5 text-xs leading-relaxed text-slate-300"><span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />{n}</p>)}
            <div className="grid grid-cols-3 gap-2 pt-2 text-center">
              {[['RSI 14', t.rsi?.toFixed(0), t.rsi > 70 ? 'text-rose-400' : t.rsi < 30 ? 'text-emerald-400' : 'text-slate-100'], ['Trend', t.trend, t.trend === 'uptrend' ? 'text-emerald-400' : t.trend === 'downtrend' ? 'text-rose-400' : 'text-amber-400'], ['ATR', t.atr?.toFixed(2), 'text-slate-100']].map(([l, v, c]) => (
                <div key={l} className="rounded-lg bg-slate-950/50 py-2"><p className="label !text-xxs">{l}</p><p className={cn('num mt-0.5 text-sm font-semibold capitalize', c)}>{v}</p></div>
              ))}
            </div>
            <p className="pt-1 text-2xs text-slate-600">Fundamentals are reference values for illustration. Confirm with the latest audited results.</p>
          </div>
        </Card>
        <Card data-tour="stock-peers">
          <CardHeader label={s.sector} title="Peer comparison" icon={Users} />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-xs">
              <thead><tr className="label border-b border-slate-800/70 text-left">{['Stock', 'Score', 'P/E', 'Yield', 'ROE', 'D/E', 'Verdict'].map((h) => <th key={h} className="px-4 py-2 font-semibold">{h}</th>)}</tr></thead>
              <tbody>
                {peers.map((p) => (
                  <tr key={p.ticker} onClick={() => setParams({ t: p.ticker })} className={cn('cursor-pointer border-b border-slate-800/40 transition hover:bg-slate-800/25', p.ticker === ticker && 'bg-cyan-500/[.06]')}>
                    <td className="px-4 py-2.5"><p className="font-semibold text-slate-100">{p.ticker}</p><p className="text-2xs text-slate-500">{p.name}</p></td>
                    <td className="px-4 py-2.5"><div className="flex items-center gap-2"><Progress value={p.overall} tone={PILLAR_TONE(p.overall)} className="w-14" /><span className="num font-semibold text-slate-200">{p.overall}</span></div></td>
                    <td className="num px-4 py-2.5 text-slate-300">{p.fundamentals.pe ?? 'n/a'}</td>
                    <td className="num px-4 py-2.5 text-slate-300">{p.fundamentals.dy}%</td>
                    <td className="num px-4 py-2.5 text-slate-300">{p.fundamentals.roe}%</td>
                    <td className="num px-4 py-2.5 text-slate-300">{p.fundamentals.de}</td>
                    <td className="px-4 py-2.5"><Badge tone={PILLAR_TONE(p.overall)}>{p.verdict}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
