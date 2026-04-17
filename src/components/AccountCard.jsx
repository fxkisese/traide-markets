import React from 'react';
import { ShieldCheck, AlertTriangle, XCircle, ChevronRight } from 'lucide-react';
import { getAccountHealth } from './utils/breachDetection';
import { entities } from '@/api/entities';
import { useMutation, useQueryClient } from '@tanstack/react-query';

const STRUCTURE_LABELS = {
  standard: 'Simulated Capital',
  prop: 'Proprietary Evaluation · Phase 1',
  '2phase': 'Proprietary Evaluation · Two Phase',
};

export function AccountCard({ account, trades = [], onSelect }) {
  const queryClient = useQueryClient();
  const startBalance = account.size;
  const closedTrades = trades.filter(t => t.status === 'closed');
  const totalPnL = closedTrades.reduce((sum, t) => sum + (t.pnl ?? 0), 0);
  const currentBalance = startBalance + totalPnL;
  const wins = closedTrades.filter(t => (t.pnl ?? 0) > 0).length;
  const winRate = closedTrades.length > 0 ? (wins / closedTrades.length) * 100 : null;
  const pnlPct = (totalPnL / startBalance) * 100;

  const health = getAccountHealth(account, trades);

  const toggleBreachMutation = useMutation({
    mutationFn: async () => {
      if (account.manual_breach) {
        return entities.Account.update(account.id, { manual_breach: false, breach_reason: null });
      } else {
        const reason = prompt('Enter breach reason (optional):');
        return entities.Account.update(account.id, { manual_breach: true, breach_reason: reason || 'Manually marked as breached' });
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['accounts'] }),
  });

  const isProp = account.demo_type === 'prop' || account.demo_type === '2phase';

  let phase1Target = 0, phase1Progress = 0, phase2Target = 0, phase2Progress = 0;
  if (account.profit_target_phase1) {
    phase1Target = startBalance * (account.profit_target_phase1 / 100);
    phase1Progress = Math.min((totalPnL / phase1Target) * 100, 100);
  }
  if (account.profit_target_phase2) {
    phase2Target = startBalance * (account.profit_target_phase2 / 100);
    phase2Progress = Math.min((totalPnL / phase2Target) * 100, 100);
  }

  const ddPct = account.max_drawdown_percent ?? 0;
  const currentDD = startBalance > 0 ? Math.max(0, (-totalPnL / startBalance) * 100) : 0;
  const ddProgress = ddPct > 0 ? Math.min((currentDD / ddPct) * 100, 100) : 0;

  const isBreached = health.status === 'breached';
  const isWarning = health.status === 'warning';

  const statusLabel = (() => {
    if (isBreached || account.manual_breach) return { text: 'CAPITAL BREACH', color: 'text-rose-400', bg: 'bg-rose-950/30 border-rose-900/40' };
    if (account.is_funded) return { text: 'FUNDED ALLOCATION', color: 'text-emerald-400', bg: 'bg-emerald-950/30 border-emerald-900/40' };
    if (account.status === 'Passed') return { text: 'EVALUATION PASSED', color: 'text-blue-400', bg: 'bg-blue-950/30 border-blue-900/40' };
    if (account.current_phase === '2') return { text: 'PHASE 2 · EVALUATION', color: 'text-violet-400', bg: 'bg-violet-950/30 border-violet-900/40' };
    return { text: 'ACTIVE · EVALUATION', color: 'text-slate-400', bg: 'bg-slate-900/60 border-slate-800' };
  })();

  return (
    <div className={`bg-[#0d1117] border rounded-sm transition-all hover:border-slate-700 ${
      isBreached ? 'border-rose-900/60' : isWarning ? 'border-amber-900/40' : 'border-slate-800/80'
    }`}>
      {/* Header */}
      <div className="p-5 border-b border-slate-800/60">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="min-w-0 flex-1">
            <div className="text-[9px] text-slate-700 uppercase tracking-widest mb-1 font-mono">
              {STRUCTURE_LABELS[account.demo_type] || 'Portfolio'}
            </div>
            <h3 className="text-sm font-semibold text-white truncate">{account.name || 'Unnamed Portfolio'}</h3>
          </div>
          {account.is_funded && <ShieldCheck className="w-4 h-4 text-emerald-500 flex-shrink-0" />}
        </div>
        <div className={`inline-flex items-center px-2 py-1 border text-[9px] font-semibold tracking-widest rounded-sm ${statusLabel.bg} ${statusLabel.color}`}>
          {statusLabel.text}
        </div>
      </div>

      {/* Breach / Warning */}
      {(isBreached || isWarning) && (
        <div className={`mx-4 mt-4 p-3 border rounded-sm flex items-start gap-2 ${
          isBreached ? 'bg-rose-950/20 border-rose-900/40' : 'bg-amber-950/20 border-amber-900/40'
        }`}>
          {isBreached
            ? <XCircle className="w-3.5 h-3.5 text-rose-500 flex-shrink-0 mt-0.5" />
            : <AlertTriangle className="w-3.5 h-3.5 text-amber-500 flex-shrink-0 mt-0.5" />
          }
          <span className={`text-[10px] leading-relaxed ${isBreached ? 'text-rose-400' : 'text-amber-400'}`}>
            {isBreached ? health.message : health.warningMessage}
          </span>
        </div>
      )}

      {/* Capital Metrics */}
      <div className="p-5 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="text-[9px] text-slate-700 uppercase tracking-widest mb-1">Starting Capital</div>
            <div className="text-sm font-mono font-semibold text-slate-300">${startBalance.toLocaleString()}</div>
          </div>
          <div>
            <div className="text-[9px] text-slate-700 uppercase tracking-widest mb-1">Current Balance</div>
            <div className={`text-sm font-mono font-semibold ${totalPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              ${currentBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </div>
          </div>
          <div>
            <div className="text-[9px] text-slate-700 uppercase tracking-widest mb-1">Net P&L</div>
            <div className={`text-sm font-mono font-semibold ${totalPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {totalPnL >= 0 ? '+' : ''}${Math.abs(totalPnL).toFixed(2)}
              <span className="text-[10px] text-slate-700 ml-1">({pnlPct >= 0 ? '+' : ''}{pnlPct.toFixed(2)}%)</span>
            </div>
          </div>
          <div>
            <div className="text-[9px] text-slate-700 uppercase tracking-widest mb-1">Win Rate</div>
            <div className={`text-sm font-mono font-semibold ${winRate === null ? 'text-slate-700' : winRate >= 50 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {winRate === null ? '—' : `${winRate.toFixed(1)}%`}
            </div>
          </div>
        </div>

        <div className="text-[9px] text-slate-700 uppercase tracking-widest">
          {closedTrades.length === 0
            ? 'No trade data. Begin structured execution.'
            : `${closedTrades.length} closed · ${wins}W · ${closedTrades.length - wins}L`}
        </div>

        {/* Progress Bars */}
        {isProp && (
          <div className="space-y-3 pt-2 border-t border-slate-800/60">
            <div>
              <div className="flex items-center justify-between text-[9px] text-slate-600 uppercase tracking-widest mb-2">
                <span>Phase 1 Profit Target</span>
                <span className="font-mono">${Math.max(0, totalPnL).toFixed(0)} / ${phase1Target.toFixed(0)}</span>
              </div>
              <div className="h-1 bg-slate-900 rounded-full overflow-hidden">
                <div className="h-full bg-blue-600 rounded-full transition-all" style={{ width: `${Math.max(0, phase1Progress)}%` }} />
              </div>
            </div>
            {account.demo_type === '2phase' && (
              <div>
                <div className="flex items-center justify-between text-[9px] text-slate-600 uppercase tracking-widest mb-2">
                  <span>Phase 2 Profit Target</span>
                  <span className="font-mono">${Math.max(0, totalPnL).toFixed(0)} / ${phase2Target.toFixed(0)}</span>
                </div>
                <div className="h-1 bg-slate-900 rounded-full overflow-hidden">
                  <div className="h-full bg-violet-600 rounded-full transition-all" style={{ width: `${Math.max(0, phase2Progress)}%` }} />
                </div>
              </div>
            )}
            {ddPct > 0 && (
              <div>
                <div className="flex items-center justify-between text-[9px] text-slate-600 uppercase tracking-widest mb-2">
                  <span>Drawdown Utilization</span>
                  <span className={`font-mono ${ddProgress > 70 ? 'text-rose-500' : ddProgress > 40 ? 'text-amber-500' : 'text-slate-600'}`}>
                    {currentDD.toFixed(2)}% / {ddPct}%
                  </span>
                </div>
                <div className="h-1 bg-slate-900 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full transition-all ${ddProgress > 70 ? 'bg-rose-600' : ddProgress > 40 ? 'bg-amber-600' : 'bg-slate-600'}`}
                    style={{ width: `${ddProgress}%` }} />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="px-5 pb-5 flex gap-2">
        <button
          onClick={onSelect}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-medium rounded-sm transition-all"
        >
          Open Portfolio <ChevronRight className="w-3 h-3" />
        </button>
        {isProp && (
          <button
            onClick={() => toggleBreachMutation.mutate()}
            className={`px-3 py-2 border text-xs rounded-sm transition-all ${
              account.manual_breach
                ? 'border-rose-800/60 bg-rose-950/30 text-rose-400 hover:bg-rose-950/50'
                : 'border-slate-800 text-slate-600 hover:border-slate-700 hover:text-slate-400'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}