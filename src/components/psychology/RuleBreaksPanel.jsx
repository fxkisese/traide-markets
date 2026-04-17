import React from 'react';
import { computeRuleBreaks } from './psychologyEngine';
import { AlertTriangle } from 'lucide-react';

export default function RuleBreaksPanel({ trades }) {
  const breaks = computeRuleBreaks(trades, []);
  const closed = trades.filter(t => t.status === 'closed');

  if (closed.length < 3) return (
    <div className="p-6 bg-[#080c12] border border-slate-800/60 rounded-sm text-center">
      <div className="text-[10px] text-slate-700">Log 3+ trades to see rule break analysis</div>
    </div>
  );

  const total = breaks.reduce((s, b) => s + b.count, 0);
  const mostExpensive = [...breaks].sort((a, b) => (a.lostR || 0) - (b.lostR || 0))[0];

  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <div className="w-1 h-4 bg-rose-500 rounded-full" />
        <h2 className="text-xs text-slate-300 font-semibold uppercase tracking-widest">Rule Breaks & Triggers</h2>
        {total > 0 && <span className="ml-auto text-[9px] font-mono text-rose-400">{total} breaks detected</span>}
      </div>

      {breaks.length === 0 ? (
        <div className="p-4 bg-[#080c12] border border-emerald-900/30 rounded-sm flex items-center gap-3">
          <div className="text-emerald-400 text-lg">✅</div>
          <div>
            <div className="text-[11px] font-semibold text-emerald-400">No rule breaks detected</div>
            <div className="text-[9px] text-slate-600 mt-0.5">Clean trading behavior in this period</div>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {mostExpensive && mostExpensive.lostR !== null && (
            <div className="p-3 bg-rose-950/15 border border-rose-900/30 rounded-sm flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-400 flex-shrink-0" />
              <span className="text-[10px] text-rose-300">
                Most expensive: <strong>{mostExpensive.label}</strong>
                {mostExpensive.lostR < 0 ? ` (${mostExpensive.lostR.toFixed(1)} net P&L)` : ''}
              </span>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {breaks.map(b => (
              <div key={b.id} className={`p-3.5 bg-[#080c12] border rounded-sm ${b.border}`}>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <span className="text-base">{b.icon}</span>
                    <span className={`text-[10px] font-semibold ${b.color}`}>{b.label}</span>
                  </div>
                  <span className={`text-sm font-bold font-mono ${b.color}`}>{b.count}×</span>
                </div>
                {b.lostR !== null && b.lostR < 0 && (
                  <div className="text-[9px] text-slate-600 font-mono">{b.lostR.toFixed(1)} net P&L impact</div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}