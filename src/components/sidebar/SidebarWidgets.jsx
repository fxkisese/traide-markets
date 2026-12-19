import { Link, useNavigate } from 'react-router-dom';
import { Plus, Bot, ListChecks, Search, Command } from 'lucide-react';
import { useEntityList } from '../../lib/hooks';
import { useLivePrices, useMarketStatus } from '../market/useLivePrice';
import { Sparkline } from '../ui';
import { cn, fmtNum, fmtPct, todayISO, sum, usd, localDateISO } from '../../lib/utils';
import { useAuth } from '../../lib/AuthContext';
import { computeCompliance } from '../compliance/complianceEngine';
import { normalizeTrades } from '../../lib/journalStats';

export function SidebarSearch({ onOpen }) {
  return (
    <button onClick={onOpen} className="group flex w-full items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-2 text-left text-xs text-slate-500 transition hover:border-slate-700 hover:text-slate-300">
      <Search className="h-3.5 w-3.5" />
      <span className="flex-1">Search or jump to…</span>
      <span className="kbd flex items-center gap-0.5"><Command className="h-2.5 w-2.5" />K</span>
    </button>
  );
}

export function TraderStatusWidget() {
  const { user } = useAuth();
  const { data: trades = [] } = useEntityList('Trade');
  const { data: nse = [] } = useEntityList('NSETrade');
  const { data: accounts = [] } = useEntityList('Account');
  const quotes = useLivePrices();
  const fx = quotes.USDKES;
  const usdKes = fx && !fx.unavailable && (fx.real || fx.status === 'simulated') ? fx.price : null;
  const today = todayISO();
  // Same rows as the dashboard KPIs: both journals, net of fees, in USD.
  const todayPnl = sum(normalizeTrades(trades, nse, { usdKes }).filter((r) => r.status === 'closed' && r.pnl != null && r.closedAt && localDateISO(r.closedAt) === today), (r) => r.pnl);
  const comp = computeCompliance({ trades, nseTrades: nse, user, accounts });
  return (
    <Link data-tour="sidebar-status" to="/Compliance" className="block rounded-xl border border-slate-800 bg-surface p-3 transition-colors hover:border-slate-700">
      <div className="flex items-center justify-between">
        <span className="label">Trader status</span>
        <span className={cn('chip', comp.score >= 75 ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : comp.score >= 55 ? 'border-amber-500/30 bg-amber-500/10 text-amber-300' : 'border-rose-500/30 bg-rose-500/10 text-rose-300')}>
          <span className="h-1.5 w-1.5 animate-pulseDot rounded-full bg-current" />{comp.status}
        </span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <div>
          <p className="text-2xs text-slate-500">Today</p>
          <p className={cn('num text-sm font-semibold', todayPnl > 0 ? 'text-emerald-400' : todayPnl < 0 ? 'text-rose-400' : 'text-slate-300')}>{usd(todayPnl, { sign: true, dp: 0 })}</p>
        </div>
        <div>
          <p className="text-2xs text-slate-500">Health</p>
          <p className="num text-sm font-semibold text-slate-200">{comp.score}<span className="text-slate-500">/100</span></p>
        </div>
      </div>
    </Link>
  );
}

// One benchmark per major asset class.
const PULSE = ['US500', 'EURUSD', 'XAUUSD', 'BTCUSD'];

export function MarketPulse() {
  const quotes = useLivePrices();
  const simulated = useMarketStatus().mode === 'simulated';
  const rows = PULSE.map((t) => quotes[t]).filter((q) => q && !q.unavailable && (simulated || q.real));
  if (!rows.length) return null;
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3">
      <p className="label mb-2">Market pulse</p>
      <div className="space-y-2">
        {rows.map((q) => (
          <div key={q.ticker} className="flex items-center gap-2" title={!simulated && q.status !== 'live' ? `${q.name || q.label}: delayed` : q.name || q.label}>
            <span className="w-14 truncate text-2xs font-medium text-slate-400">{q.label || q.ticker}</span>
            <Sparkline data={q.spark} width={52} height={16} fill={false} />
            <span className="num ml-auto text-xs text-slate-200">{fmtNum(q.price, q.dp ?? 2)}</span>
            <span className={cn('num w-12 text-right text-2xs', q.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{fmtPct(q.changePct)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function QuickActions() {
  const nav = useNavigate();
  const acts = [
    { icon: Plus, label: 'Log', to: '/Journal?new=1', tone: 'text-emerald-400' },
    { icon: ListChecks, label: 'Check', to: '/Checklist', tone: 'text-amber-400' },
    { icon: Bot, label: 'Coach', to: '/Coach', tone: 'text-purple-400' },
  ];
  return (
    <div data-tour="sidebar-quick" className="grid grid-cols-3 gap-1.5">
      {acts.map((a) => (
        <button key={a.label} onClick={() => nav(a.to)} className="flex flex-col items-center gap-1 rounded-lg border border-slate-800 bg-slate-950/50 py-2 text-2xs font-medium text-slate-400 transition hover:border-slate-700 hover:text-slate-50">
          <a.icon className={cn('h-3.5 w-3.5', a.tone)} />{a.label}
        </button>
      ))}
    </div>
  );
}
