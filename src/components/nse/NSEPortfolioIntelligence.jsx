import { useMemo, useState } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { Briefcase, Eye, Plus, Trash2, AlertTriangle, Coins, Bell } from 'lucide-react';
import { Card, CardHeader, Button, Badge, Empty, Sparkline, Delta, Select, Input, ChartTooltip } from '../ui';
import { useEntityList, useEntityMutations } from '../../lib/hooks';
import { useLivePrices } from '../market/useLivePrice';
import { useAuth } from '../../lib/AuthContext';
import { NSE_STOCKS, STOCK_MAP, SECTOR_COLORS } from './nseData';
import { cn, fmtKES, fmtPct, groupBy, sum } from '../../lib/utils';

export default function NSEPortfolioIntelligence() {
  const { user } = useAuth();
  const { data: trades = [] } = useEntityList('NSETrade');
  const { data: watch = [] } = useEntityList('NSEWatchlist');
  const wm = useEntityMutations('NSEWatchlist', { successMsg: { create: 'Added to watchlist', delete: 'Removed from watchlist' } });
  const quotes = useLivePrices();
  const [add, setAdd] = useState({ ticker: 'KCB', alert: '' });

  const holdings = useMemo(() => Object.entries(groupBy(trades.filter((t) => t.status === 'open'), 'ticker')).map(([tk, lots]) => {
    const qty = sum(lots, (l) => l.quantity);
    const cost = sum(lots, (l) => l.total_value_kes + l.brokerage_fee_kes);
    const px = quotes[tk]?.price ?? 0;
    const value = qty * px;
    const s = STOCK_MAP[tk];
    return { tk, name: s?.name, sector: s?.sector, qty, avg: cost / qty, px, value, cost, pnl: value - cost, pct: ((value - cost) / cost) * 100, dayPnl: qty * (quotes[tk]?.change ?? 0), divIncome: value * (s?.dy ?? 0) / 100, spark: quotes[tk]?.spark };
  }).sort((a, b) => b.value - a.value), [trades, quotes]);

  const total = sum(holdings, (h) => h.value);
  const cost = sum(holdings, (h) => h.cost);
  const day = sum(holdings, (h) => h.dayPnl);
  const income = sum(holdings, (h) => h.divIncome);
  const bySector = Object.entries(groupBy(holdings, 'sector')).map(([k, v]) => ({ name: k, value: sum(v, (h) => h.value) })).sort((a, b) => b.value - a.value);
  const capital = user?.account_balance_kes ?? 250000;
  const alerts = [];
  holdings.forEach((h) => { if (h.value / capital > 0.25) alerts.push(`${h.tk} is ${((h.value / capital) * 100).toFixed(0)}% of capital. Consider trimming below 25%.`); });
  if (bySector[0] && bySector[0].value / (total || 1) > 0.6) alerts.push(`${bySector[0].name} is ${((bySector[0].value / total) * 100).toFixed(0)}% of holdings. Your portfolio is concentrated in one sector.`);
  holdings.forEach((h) => { if (h.pct < -10) alerts.push(`${h.tk} is down ${Math.abs(h.pct).toFixed(1)}%. Revisit the original thesis. Is it still valid?`); });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[['Market value', `KES ${fmtKES(total, { dp: 0 })}`, null], ['Unrealised P&L', `KES ${fmtKES(total - cost, { sign: true, dp: 0 })}`, cost ? ((total - cost) / cost) * 100 : 0], ["Today's P&L", `KES ${fmtKES(day, { sign: true, dp: 0 })}`, total ? (day / total) * 100 : 0], ['Est. annual dividends', `KES ${fmtKES(income, { dp: 0 })}`, null]].map(([l, v, d]) => (
          <Card key={l} className="p-4"><p className="label">{l}</p><p className="num mt-2 text-xl font-semibold text-slate-50">{v}</p>{d != null && <Delta value={d} className="mt-1" />}{l.startsWith('Est') && <p className="mt-1 text-2xs text-slate-500">gross, at reference yields</p>}</Card>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <Card data-tour="nse-holdings">
          <CardHeader label="Holdings" title={`${holdings.length} open positions`} icon={Briefcase} iconTone="text-amber-400" />
          {holdings.length === 0 ? <Empty icon={Briefcase} title="No open positions" body="Log a buy in the Journal tab to see it here." /> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-xs">
                <thead><tr className="label border-b border-slate-800/70 text-left">{['Stock', 'Qty', 'Avg cost', 'Last', 'Value', 'P&L', 'Weight', ''].map((h) => <th key={h} className="px-4 py-2 font-semibold">{h}</th>)}</tr></thead>
                <tbody>
                  {holdings.map((h) => (
                    <tr key={h.tk} className="border-b border-slate-800/40">
                      <td className="px-4 py-2.5"><p className="font-semibold text-slate-100">{h.tk}</p><p className="text-2xs text-slate-500">{h.sector}</p></td>
                      <td className="num px-4 py-2.5 text-slate-300">{h.qty.toLocaleString()}</td>
                      <td className="num px-4 py-2.5 text-slate-300">{h.avg.toFixed(2)}</td>
                      <td className="num px-4 py-2.5 text-slate-100">{h.px.toFixed(2)}</td>
                      <td className="num px-4 py-2.5 text-slate-300">{fmtKES(h.value, { dp: 0 })}</td>
                      <td className={cn('num px-4 py-2.5 font-medium', h.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{fmtKES(h.pnl, { sign: true, dp: 0 })}<span className="ml-1 text-2xs opacity-70">{fmtPct(h.pct, 1)}</span></td>
                      <td className="px-4 py-2.5"><div className="flex items-center gap-2"><div className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full" style={{ width: `${(h.value / total) * 100}%`, background: SECTOR_COLORS[h.sector] }} /></div><span className="num text-slate-400">{((h.value / total) * 100).toFixed(0)}%</span></div></td>
                      <td className="px-4 py-2.5"><Sparkline data={h.spark} width={56} height={18} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="space-y-4">
          <Card data-tour="nse-allocation">
            <CardHeader label="Allocation" title="By sector" icon={Coins} />
            <div className="relative h-[200px]">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={bySector} dataKey="value" nameKey="name" innerRadius={58} outerRadius={84} paddingAngle={2} stroke="none">
                    {bySector.map((s) => <Cell key={s.name} fill={SECTOR_COLORS[s.name]} />)}
                  </Pie>
                  <Tooltip content={<ChartTooltip formatter={(v) => `KES ${fmtKES(v, { dp: 0 })}`} />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 grid place-items-center text-center"><div><p className="label">Sectors</p><p className="num text-xl font-bold text-slate-50">{bySector.length}</p></div></div>
            </div>
            <div className="space-y-1.5 px-4 pb-4">
              {bySector.map((s) => <div key={s.name} className="flex items-center gap-2 text-xs"><span className="h-2 w-2 rounded-sm" style={{ background: SECTOR_COLORS[s.name] }} /><span className="flex-1 text-slate-400">{s.name}</span><span className="num text-slate-200">{((s.value / (total || 1)) * 100).toFixed(1)}%</span></div>)}
            </div>
          </Card>
          {alerts.length > 0 && (
            <Card className="border-amber-500/20 p-4">
              <p className="mb-2 flex items-center gap-2 text-xs font-semibold text-amber-300"><AlertTriangle className="h-3.5 w-3.5" />Portfolio intelligence</p>
              <div className="space-y-1.5">{alerts.map((a) => <p key={a} className="text-xs text-slate-300">• {a}</p>)}</div>
            </Card>
          )}
        </div>
      </div>

      <Card data-tour="nse-watchlist">
        <CardHeader label="Watchlist" title="Stocks on your radar" icon={Eye}
          actions={
            <form data-tour="nse-watchlist-add" className="flex items-center gap-1.5" onSubmit={(e) => { e.preventDefault(); if (watch.some((w) => w.ticker === add.ticker)) return; wm.create.mutate({ ticker: add.ticker, company_name: STOCK_MAP[add.ticker].name, alert_price_kes: add.alert ? Number(add.alert) : null }); setAdd({ ...add, alert: '' }); }}>
              <Select className="h-8 w-28 py-0 text-xs" value={add.ticker} onChange={(e) => setAdd({ ...add, ticker: e.target.value })} options={NSE_STOCKS.map((s) => s.ticker)} />
              <Input className="h-8 w-24 text-xs" type="number" step="0.05" placeholder="Alert KES" value={add.alert} onChange={(e) => setAdd({ ...add, alert: e.target.value })} />
              <Button size="sm" variant="subtle" icon={Plus} type="submit">Add</Button>
            </form>
          } />
        <div className="grid gap-px bg-slate-800/50 sm:grid-cols-2 xl:grid-cols-3">
          {watch.map((w) => {
            const q = quotes[w.ticker];
            const dist = w.alert_price_kes ? ((q.price - w.alert_price_kes) / w.alert_price_kes) * 100 : null;
            return (
              <div key={w.id} className="group bg-surface p-4">
                <div className="flex items-start justify-between">
                  <div><p className="text-sm font-semibold text-slate-50">{w.ticker}</p><p className="text-2xs text-slate-500">{w.company_name}</p></div>
                  <button onClick={() => wm.remove.mutate(w.id)} className="text-slate-600 opacity-0 transition hover:text-rose-400 group-hover:opacity-100" aria-label="Remove"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
                <div className="mt-3 flex items-end justify-between">
                  <div><p className="num text-lg font-semibold text-slate-50">{q.price.toFixed(2)}</p><Delta value={q.changePct} /></div>
                  <Sparkline data={q.spark} width={90} height={30} />
                </div>
                {w.alert_price_kes && (
                  <div className="mt-3 flex items-center gap-1.5 text-2xs">
                    <Bell className={cn('h-3 w-3', Math.abs(dist) < 3 ? 'text-amber-400' : 'text-slate-500')} />
                    <span className="text-slate-500">Alert at {w.alert_price_kes}</span>
                    <Badge tone={Math.abs(dist) < 3 ? 'amber' : 'slate'} className="ml-auto">{dist >= 0 ? '+' : ''}{dist.toFixed(1)}% away</Badge>
                  </div>
                )}
                {w.notes && <p className="mt-2 text-2xs italic text-slate-500">{w.notes}</p>}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
