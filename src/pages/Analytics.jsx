import { useMemo, useState } from 'react';
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell, ReferenceLine, ScatterChart, Scatter, ZAxis } from 'recharts';
import { BarChart3, TrendingDown, CalendarDays, Layers, Sparkles, Trophy, Target, Activity, Gauge, Wallet, AlertTriangle, Clock } from 'lucide-react';
import { Card, CardHeader, PageHeader, Tabs, Stat, Badge, ChartTooltip, Progress, Skeleton, Select, Button, Empty } from '../components/ui';
import AccountManager from '../components/journal/AccountManager';
import { useEntityList, useAI } from '../lib/hooks';
import AdvancedPnLCalendar from '../components/analytics/AdvancedPnLCalendar';
import { tradeStats } from '../api/aiEngine';
import { maxDrawdown } from '../lib/indicators';
import { cn, fmtKES, fmtDate, groupBy, sum, usd, localDateISO } from '../lib/utils';

const money = (v) => `${usd(v, { dp: 0, sign: true })}`;
const ITONE = { edge: ['emerald', Trophy], leak: ['rose', AlertTriangle], timing: ['blue', Clock], psych: ['purple', Activity], risk: ['amber', Gauge] };

function BreakdownChart({ data, height = 220 }) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16 }}>
          <CartesianGrid horizontal={false} />
          <XAxis type="number" tickLine={false} axisLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(1)}k`} />
          <YAxis type="category" dataKey="k" tickLine={false} axisLine={false} width={120} />
          <Tooltip content={<ChartTooltip formatter={(v) => money(v)} />} />
          <ReferenceLine x={0} stroke="#8b8b8b" />
          <Bar dataKey="net" name="Net P&L" radius={[0, 4, 4, 0]} barSize={14}>
            {data.map((d) => <Cell key={d.k} fill={d.net >= 0 ? '#10b981' : '#f43f5e'} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function Analytics() {
  const [tab, setTab] = useState('overview');
  const [acct, setAcct] = useState('all');
  const [accountsOpen, setAccountsOpen] = useState(false);
  const { data: all = [], isLoading } = useEntityList('Trade', { sort: 'entry_date' });
  const { data: accounts = [] } = useEntityList('Account');
  const trades = acct === 'all' ? all : all.filter((t) => t.account_id === acct);
  const closed = useMemo(() => trades.filter((t) => t.status === 'closed').sort((a, b) => a.exit_date.localeCompare(b.exit_date)), [trades]);
  const st = tradeStats(trades);

  const series = useMemo(() => {
    let cum = 0, peak = 0;
    return closed.map((t, i) => { cum += t.pnl; peak = Math.max(peak, cum); return { i: i + 1, date: localDateISO(t.exit_date), equity: cum, dd: cum - peak, pnl: t.pnl }; });
  }, [closed]);
  const mdd = maxDrawdown(series.map((s) => 100000 + s.equity));
  const daily = useMemo(() => Object.entries(groupBy(closed, (t) => localDateISO(t.exit_date))).map(([d, v]) => ({ d, net: sum(v, (t) => t.pnl) })).slice(-40), [closed]);

  const breakdown = (key) => Object.entries(groupBy(closed, (t) => t[key] || 'Unknown'))
    .map(([k, v]) => ({ k, net: sum(v, (t) => t.pnl), n: v.length, wr: (v.filter((t) => t.pnl > 0).length / v.length) * 100, avgR: sum(v, (t) => (t.pnl > 0 ? t.rr_ratio : -1)) / v.length }))
    .sort((a, b) => b.net - a.net);
  const dow = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((k, i) => {
    const v = closed.filter((t) => (new Date(t.exit_date).getDay() + 6) % 7 === i);
    return { k, net: sum(v, (t) => t.pnl), n: v.length };
  }).filter((d) => d.n);
  const hours = Array.from({ length: 24 }, (_, h) => { const v = closed.filter((t) => new Date(t.entry_date).getHours() === h); return { h, net: sum(v, (t) => t.pnl), n: v.length }; }).filter((x) => x.n);

  const { data: ai, isLoading: aiLoading } = useAI('trade_analysis', { trades }, { key: [acct, trades.length], enabled: tab === 'ai' });
  const { data: pred } = useAI('predictive', { trades }, { key: [acct, trades.length], enabled: tab === 'ai' });

  return (
    <div className="space-y-4">
      <PageHeader icon={BarChart3} eyebrow="Execution" title="Analytics" subtitle="Performance attribution: what's working, what's leaking, what's next." tone="blue"
        actions={<Select data-tour="analytics-account" aria-label="Account" className="h-9 w-48" value={acct} onChange={(e) => setAcct(e.target.value)} options={[{ value: 'all', label: 'All accounts' }, ...accounts.map((a) => ({ value: a.id, label: a.name }))]} />} />

      <Tabs data-tour="analytics-tabs" value={tab} onChange={setTab} tabs={[
        { value: 'overview', label: 'Overview', icon: Activity }, { value: 'calendar', label: 'P&L Calendar', icon: CalendarDays },
        { value: 'strategy', label: 'Strategy', icon: Layers }, { value: 'ai', label: 'AI Insights', icon: Sparkles }, { value: 'accounts', label: 'Accounts', icon: Wallet },
      ]} />

      {tab === 'overview' && (
        <>
          <div data-tour="analytics-kpis" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            {isLoading ? Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-[104px]" />) : <>
              <Stat label="Net P&L" value={money(st.net)} valueClass={st.net >= 0 ? 'text-emerald-400' : 'text-rose-400'} icon={Wallet} tone="emerald" />
              <Stat label="Win rate" value={`${st.winRate.toFixed(1)}%`} sub={`${st.wins}/${st.closed}`} icon={Target} />
              <Stat label="Profit factor" value={Number.isFinite(st.profitFactor) ? st.profitFactor.toFixed(2) : '∞'} icon={Gauge} tone="purple" />
              <Stat label="Expectancy" value={money(st.expectancy)} sub="per trade" icon={Activity} tone="cyan" />
              <Stat label="Max drawdown" value={`${mdd.toFixed(2)}%`} sub="on 100K base" icon={TrendingDown} tone="rose" />
              <Stat label="Best / worst" value={`${money(st.best?.pnl ?? 0)}`} sub={`worst ${money(st.worst?.pnl ?? 0)}`} icon={Trophy} tone="amber" />
            </>}
          </div>
          <div className="grid gap-4 xl:grid-cols-3">
            <Card data-tour="analytics-equity" className="xl:col-span-2">
              <CardHeader label="Cumulative" title="Equity & drawdown" icon={Activity} iconTone="text-emerald-400" />
              <div className="h-[230px] px-2 pt-3">
                <ResponsiveContainer>
                  <AreaChart data={series} syncId="eq" margin={{ left: 0, right: 8 }}>
                    <defs><linearGradient id="ae" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3b82f6" stopOpacity={0.4} /><stop offset="100%" stopColor="#3b82f6" stopOpacity={0} /></linearGradient></defs>
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="i" tickLine={false} axisLine={false} hide />
                    <YAxis tickLine={false} axisLine={false} width={50} tickFormatter={(v) => `$${(v / 1000).toFixed(1)}k`} />
                    <Tooltip content={<ChartTooltip formatter={(v) => money(v)} labelFormatter={(l) => `Trade #${l}`} />} />
                    <Area type="monotone" dataKey="equity" name="Equity" stroke="#60a5fa" strokeWidth={2} fill="url(#ae)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div className="h-[100px] px-2 pb-3">
                <ResponsiveContainer>
                  <AreaChart data={series} syncId="eq" margin={{ left: 0, right: 8 }}>
                    <defs><linearGradient id="ad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#f43f5e" stopOpacity={0} /><stop offset="100%" stopColor="#f43f5e" stopOpacity={0.4} /></linearGradient></defs>
                    <XAxis dataKey="i" tickLine={false} axisLine={false} />
                    <YAxis tickLine={false} axisLine={false} width={50} tickFormatter={(v) => `${(v / 1000).toFixed(1)}k`} />
                    <Tooltip content={<ChartTooltip formatter={(v) => money(v)} labelFormatter={(l) => `Trade #${l}`} />} />
                    <Area type="monotone" dataKey="dd" name="Drawdown" stroke="#f43f5e" strokeWidth={1.5} fill="url(#ad)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card>
              <CardHeader label="Distribution" title="R-multiple outcomes" icon={BarChart3} />
              <div className="h-[330px] px-2 py-3">
                <ResponsiveContainer>
                  <ScatterChart margin={{ left: 0, right: 8 }}>
                    <CartesianGrid />
                    <XAxis dataKey="i" name="Trade" tickLine={false} axisLine={false} />
                    <YAxis dataKey="pnl" name="P&L" tickLine={false} axisLine={false} width={44} tickFormatter={(v) => `${(v / 1000).toFixed(1)}k`} />
                    <ZAxis range={[30, 30]} />
                    <ReferenceLine y={0} stroke="#8b8b8b" />
                    <Tooltip content={<ChartTooltip formatter={(v, k) => (k === 'pnl' ? money(v) : v)} />} />
                    <Scatter data={series}>{series.map((s) => <Cell key={s.i} fill={s.pnl >= 0 ? '#10b981' : '#f43f5e'} fillOpacity={0.8} />)}</Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>
          <Card>
            <CardHeader label="Daily" title="Daily net P&L" icon={CalendarDays} />
            <div className="h-[200px] px-2 py-3">
              <ResponsiveContainer>
                <BarChart data={daily} margin={{ left: 0, right: 8 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="d" tickLine={false} axisLine={false} tickFormatter={(d) => fmtDate(d)} minTickGap={30} />
                  <YAxis tickLine={false} axisLine={false} width={50} tickFormatter={(v) => `$${(v / 1000).toFixed(1)}k`} />
                  <Tooltip content={<ChartTooltip formatter={(v) => money(v)} labelFormatter={(l) => fmtDate(l, { weekday: 'short', day: 'numeric', month: 'short' })} />} />
                  <ReferenceLine y={0} stroke="#8b8b8b" />
                  <Bar dataKey="net" name="Net" radius={[3, 3, 0, 0]}>{daily.map((d) => <Cell key={d.d} fill={d.net >= 0 ? '#10b981' : '#f43f5e'} />)}</Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </>
      )}

      {tab === 'calendar' && <Card className="p-4 sm:p-5"><AdvancedPnLCalendar trades={trades} /></Card>}

      {tab === 'strategy' && (
        <div className="grid gap-4 lg:grid-cols-2">
          {[['setup_type', 'By setup', Layers], ['session', 'By session', Clock], ['symbol', 'By instrument', BarChart3], ['emotions', 'By emotion', Activity]].map(([k, l, I]) => {
            const d = breakdown(k);
            return (
              <Card key={k}>
                <CardHeader label="Attribution" title={l} icon={I} />
                <div className="p-3"><BreakdownChart data={d} height={Math.max(160, d.length * 30)} /></div>
                <div className="overflow-x-auto border-t border-slate-800/70">
                  <table className="w-full text-xs">
                    <thead><tr className="label text-left">{['', 'Trades', 'Win %', 'Net'].map((h) => <th key={h} className="px-4 py-2 font-semibold">{h}</th>)}</tr></thead>
                    <tbody>{d.map((r) => (
                      <tr key={r.k} className="border-t border-slate-800/40">
                        <td className="px-4 py-2 text-slate-200">{r.k}</td>
                        <td className="num px-4 py-2 text-slate-400">{r.n}</td>
                        <td className="px-4 py-2"><div className="flex items-center gap-2"><Progress value={r.wr} tone={r.wr >= 50 ? 'emerald' : 'rose'} className="w-16" /><span className="num text-slate-300">{r.wr.toFixed(0)}%</span></div></td>
                        <td className={cn('num px-4 py-2 font-medium', r.net >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{money(r.net)}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              </Card>
            );
          })}
          <Card>
            <CardHeader label="Timing" title="Day of week" icon={CalendarDays} />
            <div className="p-3"><BreakdownChart data={dow} height={200} /></div>
          </Card>
          <Card>
            <CardHeader label="Timing" title="Entry hour (local)" icon={Clock} />
            <div className="h-[230px] p-3">
              <ResponsiveContainer>
                <BarChart data={hours}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="h" tickLine={false} axisLine={false} tickFormatter={(h) => `${h}:00`} />
                  <YAxis tickLine={false} axisLine={false} width={44} tickFormatter={(v) => `${(v / 1000).toFixed(1)}k`} />
                  <Tooltip content={<ChartTooltip formatter={(v) => money(v)} labelFormatter={(h) => `${h}:00`} />} />
                  <Bar dataKey="net" name="Net" radius={[3, 3, 0, 0]}>{hours.map((d) => <Cell key={d.h} fill={d.net >= 0 ? '#10b981' : '#f43f5e'} />)}</Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {tab === 'ai' && (
        <div className="grid gap-4 xl:grid-cols-3">
          <Card className="xl:col-span-2">
            <CardHeader label="AI trade analysis" title="What your data says" icon={Sparkles} iconTone="text-purple-400" actions={<Badge tone="purple">{trades.length} trades analysed</Badge>} />
            <div className="grid gap-3 p-4 md:grid-cols-2">
              {aiLoading && Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28" />)}
              {ai?.insights.map((ins) => {
                const [tone, Icon] = ITONE[ins.type] || ['blue', Sparkles];
                return (
                  <div key={ins.title} className={cn('rounded-xl border p-4', { emerald: 'border-emerald-500/20 bg-emerald-500/[.04]', rose: 'border-rose-500/20 bg-rose-500/[.04]', blue: 'border-blue-500/20 bg-blue-500/[.04]', purple: 'border-purple-500/20 bg-purple-500/[.04]', amber: 'border-amber-500/20 bg-amber-500/[.04]' }[tone])}>
                    <div className="flex items-center gap-2"><Icon className={cn('h-4 w-4', `text-${tone}-400`)} /><Badge tone={tone}>{ins.type}</Badge></div>
                    <p className="mt-2 text-[13px] font-semibold text-slate-50">{ins.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-400">{ins.body}</p>
                  </div>
                );
              })}
            </div>
          </Card>
          <Card>
            <CardHeader label="Predictive" title="Next-week projection" icon={Target} iconTone="text-cyan-400" />
            {!pred ? <div className="space-y-3 p-4"><Skeleton className="h-16" /><Skeleton className="h-16" /></div> : (
              <div className="space-y-4 p-4">
                <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4 text-center">
                  <p className="label">Expected weekly P&L</p>
                  <p className={cn('num mt-1 text-3xl font-bold', pred.expectedWeekly >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{money(pred.expectedWeekly)}</p>
                  <p className="num mt-1 text-2xs text-slate-500">80% band: {money(pred.range[0])} → {money(pred.range[1])}</p>
                </div>
                {[['Probability of a green week', pred.probProfitableWeek, 'emerald'], ['Risk of ruin (est.)', pred.riskOfRuin, 'rose']].map(([l, v, t]) => (
                  <div key={l}><div className="mb-1.5 flex justify-between text-xs"><span className="text-slate-400">{l}</span><span className="num text-slate-200">{v.toFixed(0)}%</span></div><Progress value={v} tone={t} height="h-2" /></div>
                ))}
                <p className="text-2xs leading-relaxed text-slate-500">Based on ~{pred.tradesPerWeek} trades/week at your historical expectancy and variance. A statistical projection, not a promise.</p>
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === 'accounts' && (
        <div className="space-y-3">
        <div className="flex justify-end"><Button icon={Wallet} onClick={() => setAccountsOpen(true)}>Manage accounts</Button></div>
        <AccountManager open={accountsOpen} onClose={() => setAccountsOpen(false)} startWithNew={!accounts.length} />
        {!accounts.length && <Card><Empty icon={Wallet} title="No trading accounts yet" body="Add the accounts you trade on to track balance, targets and drawdown." action={<Button variant="primary" onClick={() => setAccountsOpen(true)}>Add account</Button>} /></Card>}
        <div className="grid gap-4 lg:grid-cols-3">
          {accounts.map((a) => {
            const at = all.filter((t) => t.account_id === a.id && t.status === 'closed');
            const net = sum(at, (t) => t.pnl);
            const bal = a.size + net;
            const target = a.demo_type === '2phase' ? (a.current_phase === '2' ? a.profit_target_phase2 : a.profit_target_phase1) : null;
            const gainPct = a.size ? (net / a.size) * 100 : 0;
            const ddUsed = a.size ? Math.max(0, ((a.highest_balance ?? a.size) - bal) / a.size * 100) : 0;
            return (
              <Card key={a.id} className="p-5">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-slate-50">{a.name}</p>
                  <Badge tone={a.type === 'Live' ? 'emerald' : a.type === 'Demo' ? 'blue' : 'slate'}>{a.type}</Badge>
                  {a.demo_type === '2phase' && <Badge tone="purple">Phase {a.current_phase}</Badge>}
                </div>
                <p className="num mt-3 text-2xl font-bold text-slate-50">{usd(bal, { dp: 0 })}</p>
                <p className={cn('num text-xs', net >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{money(net)} ({gainPct.toFixed(2)}%) · {at.length} trades</p>
                <div className="mt-4 space-y-3">
                  {target && <div><div className="mb-1 flex justify-between text-2xs"><span className="text-slate-500">Profit target {target}%</span><span className="num text-slate-300">{Math.max(0, gainPct).toFixed(2)}%</span></div><Progress value={Math.max(0, gainPct)} max={target} tone="emerald" /></div>}
                  <div><div className="mb-1 flex justify-between text-2xs"><span className="text-slate-500">Max drawdown {a.max_drawdown_percent}%</span><span className="num text-slate-300">{ddUsed.toFixed(2)}% used</span></div><Progress value={ddUsed} max={a.max_drawdown_percent} tone={ddUsed / a.max_drawdown_percent > 0.7 ? 'rose' : 'amber'} /></div>
                  <div className="flex justify-between text-2xs"><span className="text-slate-500">Daily limit</span><span className="num text-slate-300">{a.daily_drawdown_percent}% · ${fmtKES((a.size * a.daily_drawdown_percent) / 100, { dp: 0 })}</span></div>
                </div>
              </Card>
            );
          })}
        </div>
        </div>
      )}
    </div>
  );
}
