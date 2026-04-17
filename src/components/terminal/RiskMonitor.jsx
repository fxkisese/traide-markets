import React from 'react';
import { ShieldAlert, AlertTriangle, CheckCircle } from 'lucide-react';

export default function RiskMonitor({ trades, account }) {
  if (!account) return null;

  const closed = trades.filter(t => t.status === 'closed');
  const open = trades.filter(t => t.status === 'open');

  // Daily P&L
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayTrades = closed.filter(t => t.entry_date && new Date(t.entry_date) >= today);
  const dailyPnL = todayTrades.reduce((s, t) => s + (t.pnl ?? 0), 0);
  const dailyDD = account.size > 0 ? (dailyPnL / account.size) * 100 : 0;

  // Overall drawdown
  let peak = 0, maxDD = 0, running = 0;
  [...closed].sort((a, b) => new Date(a.entry_date).getTime() - new Date(b.entry_date).getTime()).forEach(t => {
    running += (t.pnl ?? 0);
    if (running > peak) peak = running;
    const dd = peak > 0 ? ((peak - running) / peak) * 100 : 0;
    if (dd > maxDD) maxDD = dd;
  });

  // Avg risk per trade (using stop loss if available)
  const tradesWithSL = closed.filter(t => t.stop_loss && t.entry_price && t.quantity);
  const avgRiskDollar = tradesWithSL.length > 0
    ? tradesWithSL.reduce((s, t) => s + Math.abs(t.entry_price - t.stop_loss) * t.quantity, 0) / tradesWithSL.length
    : null;

  // Max drawdown limit from account
  const maxDDLimit = account.max_drawdown_percent || 10;
  const dailyLimit = account.daily_drawdown_percent || 5;
  const remainingDailyRisk = dailyLimit - Math.abs(Math.min(dailyDD, 0));
  const totalRemaining = maxDDLimit - maxDD;

  const riskItems = [
    {
      label: 'Daily P&L',
      value: `${dailyPnL >= 0 ? '+' : ''}$${Math.abs(dailyPnL).toFixed(2)}`,
      sub: `${dailyDD.toFixed(2)}% of account`,
      status: dailyDD <= -dailyLimit ? 'danger' : dailyDD <= -(dailyLimit * 0.7) ? 'warn' : 'ok',
    },
    {
      label: 'Remaining Daily Risk',
      value: `${remainingDailyRisk.toFixed(2)}%`,
      sub: `Limit: ${dailyLimit}%`,
      status: remainingDailyRisk < 1 ? 'danger' : remainingDailyRisk < 2 ? 'warn' : 'ok',
    },
    {
      label: 'Max Drawdown (hist.)',
      value: `${maxDD.toFixed(2)}%`,
      sub: `Limit: ${maxDDLimit}%`,
      status: maxDD >= maxDDLimit ? 'danger' : maxDD >= maxDDLimit * 0.8 ? 'warn' : 'ok',
    },
    {
      label: 'Remaining Total Risk',
      value: `${Math.max(totalRemaining, 0).toFixed(2)}%`,
      sub: `of ${maxDDLimit}% max`,
      status: totalRemaining < 2 ? 'danger' : totalRemaining < 4 ? 'warn' : 'ok',
    },
  ];

  const statusColor = { danger: 'text-rose-400', warn: 'text-amber-400', ok: 'text-emerald-400' };
  const barColor = { danger: 'bg-rose-500', warn: 'bg-amber-500', ok: 'bg-emerald-500' };
  const Icon = { danger: AlertTriangle, warn: AlertTriangle, ok: CheckCircle };

  return (
    <div className="bg-[#0d1117] border border-slate-800/80 rounded-sm p-4">
      <div className="flex items-center gap-2 mb-4">
        <ShieldAlert className="w-3.5 h-3.5 text-slate-600" />
        <span className="text-[10px] text-slate-600 uppercase tracking-widest">Risk Monitor</span>
        <span className="ml-auto text-[9px] text-slate-700 font-mono">{account.name}</span>
      </div>

      <div className="space-y-3">
        {riskItems.map(item => {
          const Ic = Icon[item.status];
          const fill = maxDDLimit > 0 ? Math.min((maxDD / maxDDLimit) * 100, 100) : 0;
          return (
            <div key={item.label}>
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-1.5">
                  <Ic className={`w-3 h-3 ${statusColor[item.status]}`} />
                  <span className="text-[10px] text-slate-600">{item.label}</span>
                </div>
                <div className="text-right">
                  <span className={`text-xs font-mono font-semibold ${statusColor[item.status]}`}>{item.value}</span>
                  <div className="text-[9px] text-slate-700">{item.sub}</div>
                </div>
              </div>
              <div className="h-0.5 bg-slate-900 rounded-full">
                <div className={`h-full ${barColor[item.status]} rounded-full`} style={{ width: `${Math.min(fill, 100)}%` }} />
              </div>
            </div>
          );
        })}

        {avgRiskDollar !== null && (
          <div className="pt-2 border-t border-slate-800/60">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-slate-700">Avg Risk/Trade</span>
              <span className="text-[10px] font-mono text-slate-500">${avgRiskDollar.toFixed(2)}</span>
            </div>
          </div>
        )}

        {open.length > 0 && (
          <div className="p-2 bg-amber-950/20 border border-amber-900/30 rounded-sm">
            <div className="text-[10px] text-amber-600">{open.length} open position{open.length > 1 ? 's' : ''} — unrealized exposure active</div>
          </div>
        )}
      </div>
    </div>
  );
}