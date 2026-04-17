import React, { useState } from 'react';
import { entities } from '@/api/entities';
import { useAuth } from '@/lib/AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, ShieldAlert, AlertTriangle } from 'lucide-react';
import { CreateAccountForm } from '../components/CreateAccountForm';
import { AccountCard } from '../components/AccountCard';
import { createPageUrl } from '../utils';


function MetricCard({ label, value, sub, color = 'slate', tooltip }) {
  const colorMap = {
    slate: 'text-white',
    emerald: 'text-emerald-400',
    rose: 'text-rose-400',
    amber: 'text-amber-400',
    blue: 'text-blue-400',
    violet: 'text-violet-400',
  };
  return (
    <div className="group relative p-5 bg-[#0d1117] border border-slate-800/80 rounded-sm hover:border-slate-700 transition-all">
      <div className="text-[10px] text-slate-600 uppercase tracking-widest mb-3 font-medium">{label}</div>
      <div className={`text-xl font-bold font-mono ${colorMap[color]}`}>{value}</div>
      {sub && <div className="text-xs text-slate-600 mt-1.5 font-mono">{sub}</div>}
      {tooltip && (
        <div className="absolute bottom-full left-0 mb-2 hidden group-hover:block z-10 bg-slate-900 border border-slate-700 text-xs text-slate-300 px-3 py-2 rounded-sm shadow-xl w-56 leading-relaxed">
          {tooltip}
        </div>
      )}
    </div>
  );
}

function StatusBanner({ totalPnL, winRate, totalTrades, currentDD }) {
  let status = 'STABLE';
  let color = 'text-emerald-400';
  let borderColor = 'border-emerald-900/40';
  let bg = 'bg-emerald-950/10';
  let dot = 'bg-emerald-400';

  if (totalTrades === 0) {
    status = 'AWAITING EXECUTION';
    color = 'text-slate-500';
    borderColor = 'border-slate-800';
    bg = 'bg-slate-900/40';
    dot = 'bg-slate-600';
  } else if (currentDD > 7 || winRate < 35) {
    status = 'UNDER PRESSURE';
    color = 'text-rose-400';
    borderColor = 'border-rose-900/40';
    bg = 'bg-rose-950/10';
    dot = 'bg-rose-400';
  } else if (currentDD > 4 || winRate < 50) {
    status = 'ELEVATED RISK';
    color = 'text-amber-400';
    borderColor = 'border-amber-900/40';
    bg = 'bg-amber-950/10';
    dot = 'bg-amber-400';
  }

  return (
    <div className={`flex items-center gap-3 px-4 py-2.5 border ${borderColor} ${bg} rounded-sm`}>
      <div className={`w-1.5 h-1.5 rounded-full ${dot} animate-pulse`} />
      <span className="text-[10px] text-slate-600 uppercase tracking-widest">Portfolio Status</span>
      <span className={`text-xs font-semibold ${color} tracking-wide`}>{status}</span>
    </div>
  );
}

export default function HomePage() {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();

  const { data: accounts = [], isLoading: accountsLoading } = useQuery({
    queryKey: ['accounts', currentUser?.email],
    queryFn: () => entities.Account.filter({ user_id: currentUser.id }),
    enabled: !!currentUser,
    initialData: []
  });

  const { data: allTrades = [] } = useQuery({
    queryKey: ['trades', currentUser?.email],
    queryFn: async () => {
      const trades = await entities.Trade.list('-created_at');
      return trades.filter(t => accounts.some(a => a.id === t.account_id));
    },
    enabled: !!currentUser && accounts.length > 0,
    initialData: []
  });

  const createAccountMutation = useMutation({
    mutationFn: (accountData) => entities.Account.create(accountData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      setShowCreateForm(false);
    },
    onError: (err) => {
      console.error('[Home] Account creation failed:', err);
    }
  });

  if (!accountsLoading && accounts.length === 0 && !showCreateForm) {
    setShowCreateForm(true);
    return null;
  }

  // Derived metrics
  const closedTrades = allTrades.filter(t => t.status === 'closed');
  const openTrades = allTrades.filter(t => t.status === 'open');
  const winningTrades = closedTrades.filter(t => (t.pnl ?? 0) > 0);
  const losingTrades = closedTrades.filter(t => (t.pnl ?? 0) < 0);
  const winRate = closedTrades.length > 0 ? (winningTrades.length / closedTrades.length) * 100 : 0;
  const totalPnL = closedTrades.reduce((sum, t) => sum + (t.pnl ?? 0), 0);
  const unrealizedPnL = openTrades.reduce((sum, t) => sum + (t.unrealized_pnl ?? 0), 0);
  const totalCapital = accounts.reduce((sum, a) => sum + (a.size ?? 0), 0);
  const avgWin = winningTrades.length > 0 ? winningTrades.reduce((s, t) => s + t.pnl, 0) / winningTrades.length : 0;
  const avgLoss = losingTrades.length > 0 ? Math.abs(losingTrades.reduce((s, t) => s + t.pnl, 0) / losingTrades.length) : 0;
  const profitFactor = avgLoss > 0 ? avgWin / avgLoss : 0;
  const expectancy = closedTrades.length > 0
    ? ((winRate / 100) * avgWin) - ((1 - winRate / 100) * avgLoss)
    : 0;
  const largestWin = winningTrades.length > 0 ? Math.max(...winningTrades.map(t => t.pnl)) : 0;
  const largestLoss = losingTrades.length > 0 ? Math.min(...losingTrades.map(t => t.pnl)) : 0;

  // Drawdown from running equity
  let peak = 0, maxDD = 0, runningPnL = 0;
  const sorted = [...closedTrades].sort((a, b) => new Date(a.entry_date) - new Date(b.entry_date));
  sorted.forEach(t => {
    runningPnL += (t.pnl ?? 0);
    if (runningPnL > peak) peak = runningPnL;
    const dd = peak > 0 ? ((peak - runningPnL) / peak) * 100 : 0;
    if (dd > maxDD) maxDD = dd;
  });

  const activeCount = accounts.filter(a => a.status === 'Active').length;
  const breachCount = accounts.filter(a => a.status === 'Failed' || a.manual_breach).length;

  const noTrades = closedTrades.length === 0;

  if (showCreateForm) {
    return (
      <div className="min-h-screen">
        <div className="max-w-2xl mx-auto">
          <button
            onClick={() => setShowCreateForm(false)}
            className="text-[10px] text-slate-600 hover:text-slate-400 transition-colors uppercase tracking-widest mb-6 block"
          >
            ← Return to Capital Overview
          </button>
          <CreateAccountForm onSubmit={async (d) => {
            return await createAccountMutation.mutateAsync(d);
          }} />
        </div>
      </div>
    );
  }

  return (
    <>

      <div className="space-y-6">
      {/* Header Row */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[10px] text-slate-600 uppercase tracking-[0.2em] mb-1">Traide Markets · Capital Command</p>
          <h1 className="text-2xl font-bold text-white tracking-tight">Portfolio Overview</h1>
          <div className="flex items-center gap-4 mt-2 text-xs text-slate-600 font-mono">
            {currentUser?.email && <span>Holder: {currentUser.email}</span>}
            <span>·</span>
            <span>Portfolios: {accounts.length}</span>
            <span>·</span>
            <span>Allocated: ${totalCapital.toLocaleString()}</span>
          </div>
        </div>
        <div className="flex items-center gap-3 flex-shrink-0">
          <StatusBanner totalPnL={totalPnL} winRate={winRate} totalTrades={closedTrades.length} currentDD={maxDD} />
          <div className="flex gap-2">

            <button onClick={() => setShowCreateForm(true)}
              className="flex items-center gap-1.5 px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-medium rounded-sm transition-all">
              <Plus className="w-3.5 h-3.5" />
              New Portfolio
            </button>
          </div>
        </div>
      </div>

      {/* Core Capital Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <MetricCard
          label="Total Allocated Capital"
          value={`$${totalCapital.toLocaleString()}`}
          sub={`${accounts.length} portfolio${accounts.length !== 1 ? 's' : ''} · ${activeCount} active`}
          color="slate"
          tooltip="Sum of starting balances across all registered portfolios."
        />
        <MetricCard
          label="Net Realized P&L"
          value={`${totalPnL >= 0 ? '+' : ''}$${Math.abs(totalPnL).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          sub={totalCapital > 0 ? `${((totalPnL / totalCapital) * 100).toFixed(2)}% return` : '—'}
          color={totalPnL >= 0 ? 'emerald' : 'rose'}
          tooltip="Cumulative profit or loss from all closed trades across all portfolios."
        />
        <MetricCard
          label="Unrealized Exposure"
          value={`${unrealizedPnL >= 0 ? '+' : ''}$${Math.abs(unrealizedPnL).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          sub={`${openTrades.length} open position${openTrades.length !== 1 ? 's' : ''}`}
          color={unrealizedPnL >= 0 ? 'emerald' : 'amber'}
          tooltip="Mark-to-market P&L from currently open positions."
        />
        <MetricCard
          label="Max Historical Drawdown"
          value={`${maxDD.toFixed(2)}%`}
          sub={breachCount > 0 ? `${breachCount} capital breach event${breachCount > 1 ? 's' : ''}` : 'No breach events'}
          color={maxDD > 7 ? 'rose' : maxDD > 4 ? 'amber' : 'slate'}
          tooltip="Peak-to-trough drawdown computed from equity curve across all portfolios."
        />
      </div>

      {/* Performance + Risk Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* Performance Distribution */}
        <div className="lg:col-span-2 p-5 bg-[#0d1117] border border-slate-800/80 rounded-sm">
          <div className="text-[10px] text-slate-600 uppercase tracking-widest mb-5">Performance Distribution</div>
          {noTrades ? (
            <div className="py-8 text-center">
              <div className="text-slate-700 text-sm mb-1">No trade data recorded.</div>
              <div className="text-xs text-slate-800">Begin structured execution to activate analytics.</div>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Win Rate', value: `${winRate.toFixed(1)}%`, sub: `${winningTrades.length}W · ${losingTrades.length}L`, color: winRate >= 50 ? 'text-emerald-400' : 'text-rose-400' },
                { label: 'Profit Factor', value: profitFactor.toFixed(2), sub: 'Avg W / Avg L', color: profitFactor >= 1.5 ? 'text-emerald-400' : profitFactor >= 1 ? 'text-amber-400' : 'text-rose-400' },
                { label: 'Expectancy', value: `${expectancy >= 0 ? '+' : ''}$${Math.abs(expectancy).toFixed(2)}`, sub: 'per trade', color: expectancy >= 0 ? 'text-emerald-400' : 'text-rose-400' },
                { label: 'Total Trades', value: closedTrades.length, sub: 'closed', color: 'text-white' },
                { label: 'Avg Win', value: `+$${avgWin.toFixed(2)}`, sub: 'per winning trade', color: 'text-emerald-400' },
                { label: 'Avg Loss', value: `-$${avgLoss.toFixed(2)}`, sub: 'per losing trade', color: 'text-rose-400' },
                { label: 'Largest Win', value: `+$${largestWin.toFixed(2)}`, sub: 'single trade', color: 'text-emerald-400' },
                { label: 'Largest Loss', value: `$${largestLoss.toFixed(2)}`, sub: 'single trade', color: 'text-rose-400' },
              ].map(m => (
                <div key={m.label} className="p-3 bg-slate-900/60 border border-slate-800/60 rounded-sm">
                  <div className="text-[9px] text-slate-600 uppercase tracking-widest mb-2">{m.label}</div>
                  <div className={`text-sm font-bold font-mono ${m.color}`}>{m.value}</div>
                  <div className="text-[10px] text-slate-700 mt-0.5">{m.sub}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Risk Oversight Panel */}
        <div className="p-5 bg-[#0d1117] border border-slate-800/80 rounded-sm">
          <div className="flex items-center gap-2 mb-5">
            <ShieldAlert className="w-3.5 h-3.5 text-slate-600" />
            <span className="text-[10px] text-slate-600 uppercase tracking-widest">Risk Oversight</span>
          </div>
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] text-slate-600 uppercase tracking-widest">Drawdown Exposure</span>
                <span className={`text-xs font-mono font-semibold ${maxDD > 7 ? 'text-rose-400' : maxDD > 4 ? 'text-amber-400' : 'text-slate-400'}`}>{maxDD.toFixed(2)}%</span>
              </div>
              <div className="h-1 bg-slate-900 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${maxDD > 7 ? 'bg-rose-500' : maxDD > 4 ? 'bg-amber-500' : 'bg-slate-600'}`}
                  style={{ width: `${Math.min(maxDD * 5, 100)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] text-slate-600 uppercase tracking-widest">Win Rate</span>
                <span className={`text-xs font-mono font-semibold ${winRate >= 50 ? 'text-emerald-400' : winRate >= 35 ? 'text-amber-400' : 'text-rose-400'}`}>{noTrades ? '—' : `${winRate.toFixed(1)}%`}</span>
              </div>
              <div className="h-1 bg-slate-900 rounded-full overflow-hidden">
                <div className={`h-full rounded-full transition-all ${winRate >= 50 ? 'bg-emerald-500' : winRate >= 35 ? 'bg-amber-500' : 'bg-rose-500'}`}
                  style={{ width: noTrades ? '0%' : `${winRate}%` }} />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800/60">
              <div className="text-[10px] text-slate-600 uppercase tracking-widest mb-3">Portfolio Status</div>
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">Active Portfolios</span>
                  <span className="text-xs font-mono text-slate-300">{activeCount}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">Capital Breach Events</span>
                  <span className={`text-xs font-mono ${breachCount > 0 ? 'text-rose-400' : 'text-slate-500'}`}>{breachCount}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">Open Positions</span>
                  <span className={`text-xs font-mono ${openTrades.length > 0 ? 'text-amber-400' : 'text-slate-500'}`}>{openTrades.length}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">Closed Trades</span>
                  <span className="text-xs font-mono text-slate-300">{closedTrades.length}</span>
                </div>
              </div>
            </div>

            {breachCount > 0 && (
              <div className="p-3 bg-rose-950/20 border border-rose-900/40 rounded-sm flex items-start gap-2">
                <AlertTriangle className="w-3 h-3 text-rose-500 flex-shrink-0 mt-0.5" />
                <span className="text-[10px] text-rose-400 leading-relaxed">Capital breach event detected. Review affected portfolios immediately.</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Portfolio Modules */}
      {accounts.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-[10px] text-slate-600 uppercase tracking-widest mb-0.5">Registered Portfolios</div>
              <div className="text-xs text-slate-700 font-mono">{accounts.length} structure{accounts.length !== 1 ? 's' : ''} · {activeCount} active</div>
            </div>
          </div>
          {accountsLoading ? (
            <div className="text-center py-12 text-xs text-slate-700 uppercase tracking-widest">Loading portfolios...</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {accounts.map(account => {
                const accountTrades = allTrades.filter(t => t.account_id === account.id);
                return (
                  <AccountCard
                    key={account.id}
                    account={account}
                    trades={accountTrades}
                    onSelect={() => {
                      localStorage.setItem('selectedAccountId', account.id);
                      window.location.href = createPageUrl('Journal');
                    }}
                  />
                );
              })}
            </div>
          )}
        </div>
      )}
      </div>
    </>
  );
}