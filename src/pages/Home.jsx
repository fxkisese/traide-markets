import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { TrendingUp, Target, Wallet, Activity, Sparkles, ArrowRight, Eye, Zap, ShieldCheck, Bot, Flame, Plus } from 'lucide-react';
import { Card, CardHeader, Stat, Sparkline, Badge, Button, ScoreRing, ChartTooltip, Delta, Markdown, Skeleton } from '../components/ui';
import { useEntityList, useAI } from '../lib/hooks';
import { useAuth } from '../lib/AuthContext';
import { useLivePrices, useIndices, useMarketStatus } from '../components/market/useLivePrice';
import { tradeStats } from '../api/aiEngine';
import { computeCompliance } from '../components/compliance/complianceEngine';
import { NSE_STOCKS } from '../components/nse/nseData';
import MarketSessionsClock from '../components/market/MarketSessionsClock';
import { cn, fmtKES, fmtPct, fmtDate, sum, usd, localDateISO } from '../lib/utils';

function greetingFor(h) {
  if (h >= 5 && h < 12) return 'Good morning';
  if (h >= 12 && h < 17) return 'Good afternoon';
  return 'Good evening';
}

/** Greeting from the viewer's local clock, re-checked every minute. */
function useGreeting() {
  const [h, setH] = useState(() => new Date().getHours());
  useEffect(() => {
    const id = setInterval(() => setH(new Date().getHours()), 60_000);
    return () => clearInterval(id);
  }, []);
  return greetingFor(h);
}

export default function Home() {
  const { user } = useAuth();
  const { data: trades = [], isLoading } = useEntityList('Trade', { sort: 'entry_date' });
  const { data: nse = [] } = useEntityList('NSETrade');
  const { data: watch = [] } = useEntityList('NSEWatchlist');
  const { data: accounts = [] } = useEntityList('Account');
  const quotes = useLivePrices();
  const idx = useIndices();
  const usdKes = useLivePrices().USDKES;
  const market = useMarketStatus();
  const greeting = useGreeting();
  const firstName = user?.full_name?.trim().split(/\s+/)[0] || 'Trader';

  const st = useMemo(() => tradeStats(trades), [trades]);
  const comp = useMemo(() => computeCompliance({ trades, nseTrades: nse, user, accounts }), [trades, nse, user, accounts]);
  const equity = useMemo(() => {
    let cum = 0;
    return trades.filter((t) => t.status === 'closed').sort((a, b) => a.exit_date.localeCompare(b.exit_date)).map((t) => ({ date: localDateISO(t.exit_date), equity: (cum += t.pnl) }));
  }, [trades]);

  const openNse = nse.filter((t) => t.status === 'open');
  const nseValue = sum(openNse, (t) => (quotes[t.ticker]?.price ?? t.price_kes) * t.quantity);
  const nseCost = sum(openNse, (t) => t.total_value_kes);
  const nseUnreal = nseValue - nseCost;

  const movers = NSE_STOCKS.map((s) => quotes[s.ticker]).sort((a, b) => b.changePct - a.changePct);
  const { data: sig } = useAI('signals', {}, { key: ['home'] });
  const { data: coach } = useAI('coach', { prompt: 'how am i doing', trades: nse, genericTrades: trades, user }, { key: ['home-coach', nse.length, trades.length], enabled: !!user });

  const streak = (() => {
    const closed = trades.filter((t) => t.status === 'closed').sort((a, b) => b.exit_date.localeCompare(a.exit_date));
    let n = 0; const first = closed[0]?.pnl > 0;
    for (const t of closed) { if ((t.pnl > 0) === first) n++; else break; }
    return { n, win: first };
  })();

  return (
    <div className="space-y-5">
      {/* Hero */}
      <Card className="overflow-hidden">
        <div className="relative flex flex-col gap-5 p-4 sm:gap-6 sm:p-6 xl:flex-row xl:items-start">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-slate-500">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-100 sm:text-[28px]">
              {greeting}, {firstName}
            </h1>
            <p className="mt-1.5 max-w-xl text-[13px] text-slate-400">
              {idx.NASI ? (
                <>NASI at <span className="num text-slate-200">{idx.NASI.price.toFixed(2)}</span> <span className={cn('num', idx.NASI.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400')}>({fmtPct(idx.NASI.changePct)})</span>.</>
              ) : usdKes && (market.mode === 'simulated' || usdKes.real) ? (
                <>USD/KES at <span className="num text-slate-200">{usdKes.price.toFixed(2)}</span> <span className={cn('num', usdKes.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400')}>({fmtPct(usdKes.changePct)})</span>.</>
              ) : null}
              {' '}You have <span className="text-slate-200">{openNse.length} open NSE positions</span> and your discipline score is <span className={cn(comp.score >= 75 ? 'text-emerald-400' : 'text-amber-400')}>{comp.score}</span>.
              {streak.n >= 2 && <> You're on a <span className={streak.win ? 'text-emerald-400' : 'text-rose-400'}>{streak.n}-trade {streak.win ? 'winning' : 'losing'} streak</span>{streak.win ? '. Stay humble.' : '. Consider sizing down.'}</>}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              <Link to="/Journal?new=1" className="col-span-2 sm:col-span-1"><Button variant="primary" icon={Plus} className="h-11 w-full sm:h-9 sm:w-auto">Log trade</Button></Link>
              <Link to="/Checklist"><Button icon={ShieldCheck} className="h-10 w-full sm:h-9 sm:w-auto">Pre-trade check</Button></Link>
              <Link to="/Coach"><Button icon={Bot} className="h-10 w-full sm:h-9 sm:w-auto sm:border-transparent sm:bg-transparent">Ask coach</Button></Link>
            </div>
            <div className="mt-5 flex items-center gap-4 sm:gap-6">
              <ScoreRing value={comp.score} size={96} label="Discipline" sublabel={comp.status} />
              <div className="min-w-0 flex-1 space-y-2.5 sm:flex-none">
              {comp.rules.slice(0, 4).map((r) => (
                <div key={r.id} className="flex items-center gap-2 text-xs">
                  <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', r.status === 'pass' ? 'bg-emerald-400' : r.status === 'warn' ? 'bg-amber-400' : 'bg-rose-400')} />
                  <span className="min-w-0 flex-1 truncate text-slate-400 sm:w-44 sm:flex-none">{r.label}</span>
                  <span className="num text-slate-300">{Math.round(r.adherence * 100)}%</span>
                </div>
              ))}
              </div>
            </div>
          </div>
          <MarketSessionsClock className="xl:shrink-0" />
        </div>
      </Card>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {isLoading ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[108px]" />) : <>
          <Stat label="Net P&L · global" value={`${usd(st.net, { dp: 0, sign: true })}`} valueClass={st.net >= 0 ? 'text-emerald-400' : 'text-rose-400'} sub={`${st.closed} closed trades`} icon={TrendingUp} tone="emerald" spark={equity.map((e) => e.equity).slice(-30)} />
          <Stat label="Win rate" value={`${st.winRate.toFixed(1)}%`} sub={`${st.wins}W · ${st.losses}L`} icon={Target} tone="blue" />
          <Stat label="Profit factor" value={Number.isFinite(st.profitFactor) ? st.profitFactor.toFixed(2) : '∞'} sub={`Exp. ${usd(st.expectancy, { dp: 0 })}/trade`} icon={Activity} tone="purple" />
          <Stat label="NSE portfolio" value={`KES ${fmtKES(nseValue, { compact: true })}`} delta={nseCost ? (nseUnreal / nseCost) * 100 : 0} sub={`${fmtKES(nseUnreal, { sign: true, dp: 0 })} unrl.`} icon={Wallet} tone="amber" />
        </>}
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        {/* Equity */}
        <Card className="xl:col-span-2">
          <CardHeader label="Performance" title="Equity curve · global journal" icon={TrendingUp} iconTone="text-emerald-400"
            actions={<Link to="/Analytics"><Button size="xs" variant="ghost">Analytics <ArrowRight className="h-3 w-3" /></Button></Link>} />
          <div className="h-[280px] px-2 pb-3 pt-4">
            <ResponsiveContainer>
              <AreaChart data={equity} margin={{ left: 0, right: 8, top: 4, bottom: 0 }}>
                <defs>
                  <linearGradient id="eq" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="date" tickLine={false} axisLine={false} minTickGap={50} tickFormatter={(d) => fmtDate(d)} />
                <YAxis tickLine={false} axisLine={false} width={50} tickFormatter={(v) => `$${(v / 1000).toFixed(1)}k`} />
                <Tooltip content={<ChartTooltip formatter={(v) => `${usd(v, { dp: 0 })}`} labelFormatter={(l) => fmtDate(l, { day: 'numeric', month: 'short', year: 'numeric' })} />} />
                <Area type="monotone" dataKey="equity" name="Equity" stroke="#10b981" strokeWidth={2} fill="url(#eq)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Coach */}
        <Card className="flex flex-col overflow-hidden">
          <CardHeader label="Coach AI" title="Today's briefing" icon={Sparkles} iconTone="text-purple-400" actions={<Badge tone="purple">AI</Badge>} />
          <div className="relative flex-1 overflow-y-auto px-4 py-3" style={{ maxHeight: 300 }}>
            {coach ? <Markdown text={coach.response} className="text-xs" /> : <div className="space-y-2"><Skeleton className="h-3 w-3/4" /><Skeleton className="h-3 w-full" /><Skeleton className="h-3 w-2/3" /></div>}
          </div>
          <div className="border-t border-slate-800/70 p-3">
            <Link to="/Coach"><Button variant="subtle" size="sm" className="w-full">Continue with coach <ArrowRight className="h-3 w-3" /></Button></Link>
          </div>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        {/* Watchlist */}
        <Card>
          <CardHeader label="NSE" title="Watchlist" icon={Eye} actions={<Link to="/NSEHub?tab=portfolio"><Button size="xs" variant="ghost">Manage</Button></Link>} />
          <div className="divide-y divide-slate-800/60">
            {watch.map((w) => {
              const q = quotes[w.ticker];
              if (!q) return null;
              const near = w.alert_price_kes && Math.abs(q.price - w.alert_price_kes) / w.alert_price_kes < 0.03;
              return (
                <Link to={`/StockAnalyzer?t=${w.ticker}`} key={w.id} className="flex items-center gap-3 px-4 py-2.5 transition hover:bg-slate-800/20">
                  <div className="w-24 min-w-0">
                    <p className="text-[13px] font-semibold text-slate-100">{w.ticker}</p>
                    <p className="truncate text-2xs text-slate-500">{w.company_name}</p>
                  </div>
                  <Sparkline data={q.spark} width={70} height={22} />
                  <div className="ml-auto text-right">
                    <p className="num text-[13px] text-slate-100">{q.price.toFixed(2)}</p>
                    <Delta value={q.changePct} icon={false} className="text-2xs" />
                  </div>
                  {near && <span className="h-1.5 w-1.5 animate-pulseDot rounded-full bg-amber-400" title="Near alert price" />}
                </Link>
              );
            })}
          </div>
        </Card>

        {/* Movers */}
        <Card>
          <CardHeader label="NSE" title="Top movers" icon={Flame} iconTone="text-amber-400" actions={<Link to="/Terminal"><Button size="xs" variant="ghost">Terminal</Button></Link>} />
          <div className="grid grid-cols-2 divide-x divide-slate-800/60">
            {[['Gainers', movers.slice(0, 5)], ['Losers', movers.slice(-5).reverse()]].map(([l, list]) => (
              <div key={l} className="p-3">
                <p className="label mb-2">{l}</p>
                <div className="space-y-2">
                  {list.map((q) => (
                    <div key={q.ticker} className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-200">{q.ticker}</span>
                      <span className={cn('num rounded px-1.5 py-0.5 text-2xs font-medium', q.changePct >= 0 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400')}>{fmtPct(q.changePct)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Signals */}
        <Card className="lg:col-span-2 xl:col-span-1">
          <CardHeader label="AI signals" title="Highest conviction setups" icon={Zap} iconTone="text-blue-400" actions={<Link to="/NSEHub?tab=signals"><Button size="xs" variant="ghost">All</Button></Link>} />
          <div className="space-y-2 p-3">
            {!sig && Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-16" />)}
            {sig?.signals.filter((s) => s.direction !== 'hold').slice(0, 3).map((s) => (
              <div key={s.ticker} className="rounded-lg border border-slate-800 bg-slate-950/50 p-3">
                <div className="flex items-center gap-2">
                  <span className="text-[13px] font-semibold text-slate-50">{s.ticker}</span>
                  <Badge tone={s.direction === 'buy' ? 'emerald' : 'rose'}>{s.direction}</Badge>
                  <span className="num ml-auto text-xs text-slate-400">{s.confidence}%</span>
                </div>
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-slate-800"><div className={cn('h-full rounded-full', s.direction === 'buy' ? 'bg-emerald-500' : 'bg-rose-500')} style={{ width: `${s.confidence}%` }} /></div>
                <p className="mt-2 truncate text-2xs text-slate-500">{s.rationale.join(' · ')}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Recent trades */}
      <Card>
        <CardHeader label="Journal" title="Recent NSE executions" icon={Activity} actions={<Link to="/NSEHub?tab=journal"><Button size="xs" variant="ghost">Open journal <ArrowRight className="h-3 w-3" /></Button></Link>} />
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead><tr className="label border-b border-slate-800/70 text-left">{['Date', 'Ticker', 'Qty', 'Entry', 'Last / Exit', 'P&L', 'Emotion', 'Status'].map((h) => <th key={h} className="px-4 py-2 font-semibold">{h}</th>)}</tr></thead>
            <tbody>
              {nse.slice(0, 6).map((t) => {
                const last = t.status === 'closed' ? t.exit_price_kes : quotes[t.ticker]?.price;
                const pnl = t.status === 'closed' ? t.pnl_kes : (last - t.price_kes) * t.quantity;
                return (
                  <tr key={t.id} className="border-b border-slate-800/40 transition hover:bg-slate-800/20">
                    <td className="num px-4 py-2.5 text-slate-500">{fmtDate(t.trade_date)}</td>
                    <td className="px-4 py-2.5 font-semibold text-slate-100">{t.ticker}</td>
                    <td className="num px-4 py-2.5 text-slate-300">{t.quantity.toLocaleString()}</td>
                    <td className="num px-4 py-2.5 text-slate-300">{t.price_kes.toFixed(2)}</td>
                    <td className="num px-4 py-2.5 text-slate-300">{last?.toFixed(2)}</td>
                    <td className={cn('num px-4 py-2.5 font-medium', pnl >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{fmtKES(pnl, { sign: true, dp: 0 })}</td>
                    <td className="px-4 py-2.5"><Badge tone={{ fomo: 'rose', fearful: 'amber', calm: 'emerald', confident: 'blue', uncertain: 'slate' }[t.emotion_tag]}>{t.emotion_tag}</Badge></td>
                    <td className="px-4 py-2.5"><Badge tone={t.status === 'open' ? 'cyan' : 'slate'} dot={t.status === 'open' ? 'pulse' : undefined}>{t.status}</Badge></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
