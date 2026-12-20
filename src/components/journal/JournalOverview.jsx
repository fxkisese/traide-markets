import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { TrendingUp, Target, Wallet, Activity, ArrowRight, Plus } from 'lucide-react';
import { Card, CardHeader, Stat, Button, ScoreRing, ChartTooltip, Skeleton, Tabs } from '../ui';
import { useEntityList } from '../../lib/hooks';
import { useAuth } from '../../lib/AuthContext';
import { useLivePrices, useMarketStatus } from '../market/useLivePrice';
import { computeCompliance } from '../compliance/complianceEngine';
import { normalizeTrades, summarize, equitySeries, equityInRange, portfolio, RANGES } from '../../lib/journalStats';
import { cn, fmtDate, usd } from '../../lib/utils';
import { useTradeLog } from './TradeLogProvider';

// Journal re-read, so trades added, edited or deleted on another device show up without a reload.
const LIVE = { refetchInterval: 30_000, refetchOnWindowFocus: true };

const shown = (q, simulated) => !!q && !q.unavailable && (simulated || q.real);
const compactUsd = (v) => `${v < 0 ? '-' : ''}$${Math.abs(v) >= 1000 ? `${(Math.abs(v) / 1000).toFixed(1)}k` : Math.abs(v).toFixed(0)}`;

/**
 * All-time summary of both journals (global + NSE), in USD: discipline score, open positions,
 * streak, the four key numbers and the equity curve. Not affected by the Journal list's filters.
 */
export default function JournalOverview() {
  const { user } = useAuth();
  const { data: trades = [], isLoading } = useEntityList('Trade', { sort: 'entry_date', ...LIVE });
  const { data: nse = [] } = useEntityList('NSETrade', LIVE);
  const { data: accounts = [] } = useEntityList('Account');
  const quotes = useLivePrices();
  const simulated = useMarketStatus().mode === 'simulated';

  // Nairobi trades converted at the live USD/KES rate when there is one.
  const usdKes = shown(quotes.USDKES, simulated) ? quotes.USDKES.price : null;
  const rows = useMemo(() => normalizeTrades(trades, nse, { usdKes }), [trades, nse, usdKes]);
  const st = useMemo(() => summarize(rows), [rows]);
  const series = useMemo(() => equitySeries(rows), [rows]);
  const book = useMemo(() => portfolio(rows, quotes, { usdKes }), [rows, quotes, usdKes]);
  const comp = useMemo(() => computeCompliance({ trades, nseTrades: nse, user, accounts }), [trades, nse, user, accounts]);
  const hasTrades = rows.length > 0;

  const streak = useMemo(() => {
    const closed = rows.filter((r) => r.status === 'closed' && r.pnl != null && r.closedAt).sort((a, b) => b.closedAt.localeCompare(a.closedAt));
    let n = 0; const first = closed[0]?.pnl > 0;
    for (const t of closed) { if ((t.pnl > 0) === first) n++; else break; }
    return { n, win: first };
  }, [rows]);

  return (
    <div data-tour="journal-overview" className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-3">
        <Card data-tour="journal-discipline" className="flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex items-center gap-4 sm:gap-6">
            <ScoreRing value={comp.score} size={96} label="Discipline" sublabel={comp.status} />
            <div className="min-w-0 flex-1 space-y-2.5">
              {comp.rules.slice(0, 4).map((r) => (
                <div key={r.id} className="flex items-center gap-2 text-xs">
                  <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', r.status === 'pass' ? 'bg-emerald-400' : r.status === 'warn' ? 'bg-amber-400' : 'bg-rose-400')} />
                  <span className="min-w-0 flex-1 truncate text-slate-400">{r.label}</span>
                  <span className="num text-slate-300">{Math.round(r.adherence * 100)}%</span>
                </div>
              ))}
            </div>
          </div>
          <p className="text-[13px] text-slate-400">
            You have <span className="text-slate-200">{book.count} open position{book.count === 1 ? '' : 's'}</span> and your discipline score is <span className={cn(comp.score >= 75 ? 'text-emerald-400' : 'text-amber-400')}>{comp.score}</span>.
            {streak.n >= 2 && <> You're on a <span className={streak.win ? 'text-emerald-400' : 'text-rose-400'}>{streak.n}-trade {streak.win ? 'winning' : 'losing'} streak</span>{streak.win ? '. Stay humble.' : '. Consider sizing down.'}</>}
          </p>
          <Link to="/Compliance" className="mt-auto"><Button size="xs" variant="ghost">Compliance details <ArrowRight className="h-3 w-3" /></Button></Link>
        </Card>
        <EquityCard series={series} hasTrades={hasTrades} />
      </div>

      <div data-tour="journal-kpis" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {isLoading ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[108px]" />) : <>
          <Stat label="Net P&L · all books" value={usd(st.net, { dp: 0, sign: true })} valueClass={st.net > 0 ? 'text-emerald-400' : st.net < 0 ? 'text-rose-400' : undefined}
            sub={st.closed ? `${st.closed} closed · net of fees${st.excluded ? ` · ${st.excluded} in KES not counted` : ''}` : hasTrades ? 'No closed trades yet' : 'Log your first trade'}
            icon={TrendingUp} tone="emerald" spark={series.map((e) => e.equity).slice(-30)} />
          <Stat label="Win rate" value={st.winRate == null ? '—' : `${st.winRate.toFixed(1)}%`} sub={st.closed ? `${st.wins}W · ${st.losses}L${st.breakeven ? ` · ${st.breakeven}BE` : ''}` : 'Wins ÷ closed trades'} icon={Target} tone="blue" />
          <Stat label="Profit factor" value={st.profitFactor == null ? '—' : Number.isFinite(st.profitFactor) ? st.profitFactor.toFixed(2) : '∞'}
            sub={st.expectancy == null ? 'Gross profit ÷ gross loss' : st.profitFactor === Infinity ? `No losing trades · ${usd(st.expectancy, { dp: 0 })}/trade` : `Exp. ${usd(st.expectancy, { dp: 0 })}/trade`} icon={Activity} tone="purple" />
          <Stat label="Portfolio" value={usd(book.exposure, { dp: 0, compact: book.exposure >= 1e5 })} delta={book.count && book.unrealizedPct != null ? book.unrealizedPct : null}
            sub={book.count ? `${book.count} open · ${usd(book.unrealized, { sign: true, dp: 0 })} unrl.${book.unconverted ? ` · ${book.unconverted} in KES` : ''}` : 'No open positions'} icon={Wallet} tone="amber" />
        </>}
      </div>
    </div>
  );
}

/* ------------------------------ Equity curve ------------------------------ */
function EquityCard({ series, hasTrades }) {
  const { openLog } = useTradeLog();
  const [range, setRange] = useState('ALL');
  const { points, change, trades } = useMemo(() => equityInRange(series, range), [series, range]);
  const up = change >= 0;
  return (
    <Card data-tour="journal-equity" className="xl:col-span-2">
      <CardHeader label="Performance" title="Equity curve" icon={TrendingUp} iconTone="text-emerald-400"
        actions={<div className="flex items-center gap-1">
          <Tabs size="sm" tabs={RANGES.map((r) => ({ value: r.id, label: r.label }))} value={range} onChange={setRange} />
          <Link to="/Analytics" className="hidden sm:block"><Button size="xs" variant="ghost">Analytics <ArrowRight className="h-3 w-3" /></Button></Link>
        </div>} />
      {series.length === 0 ? (
        <div className="flex h-[240px] flex-col items-center justify-center gap-3 px-6 text-center">
          <p className="text-sm text-slate-300">{hasTrades ? 'Close a trade to start your equity curve.' : 'Log your first trade to start your equity curve.'}</p>
          <p className="max-w-sm text-xs text-slate-500">Cumulative realised P&L, net of fees, plotted by close date across all your instruments.</p>
          <Button variant="primary" size="sm" icon={Plus} onClick={() => openLog()}>Log trade</Button>
        </div>
      ) : (
        <>
          <div className="flex items-baseline gap-2 px-4 pt-3 text-xs text-slate-500">
            <span className={cn('num text-sm font-semibold', change > 0 ? 'text-emerald-400' : change < 0 ? 'text-rose-400' : 'text-slate-300')}>{usd(change, { dp: 0, sign: true })}</span>
            <span>{range === 'ALL' ? 'all time' : `in ${RANGES.find((r) => r.id === range)?.label}`} · {trades} closed trade{trades === 1 ? '' : 's'}</span>
          </div>
          <div className="h-[210px] px-2 pb-3 pt-2">
            <ResponsiveContainer>
              <AreaChart data={points} margin={{ left: 0, right: 8, top: 4, bottom: 0 }}>
                <defs>
                  <linearGradient id="eq" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={up ? '#10b981' : '#f43f5e'} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={up ? '#10b981' : '#f43f5e'} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="t" type="number" scale="time" domain={['dataMin', 'dataMax']} tickLine={false} axisLine={false} minTickGap={50} tickFormatter={(t) => fmtDate(new Date(t))} />
                <YAxis tickLine={false} axisLine={false} width={54} tickFormatter={compactUsd} domain={['auto', 'auto']} />
                <Tooltip content={<ChartTooltip formatter={(v) => `${usd(v, { dp: 0 })}`} labelFormatter={(t) => fmtDate(new Date(t), { day: 'numeric', month: 'short', year: 'numeric' })} />} />
                <Area type="monotone" dataKey="equity" name="Equity" stroke={up ? '#10b981' : '#f43f5e'} strokeWidth={2} fill="url(#eq)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </Card>
  );
}
