import React from 'react';
import { Zap } from 'lucide-react';

export default function StrategyPortfolio({ trades }) {
  const closed = (trades || []).filter(t => t.status === 'closed' && t.setup_type);
  if (closed.length === 0) return (
    <div className="p-6 bg-[#080c12] border border-slate-800/60 rounded-sm text-center">
      <div className="text-[10px] text-slate-700">Tag your trades with setup types to build your Strategy Portfolio</div>
    </div>
  );

  const stratMap = {};
  closed.forEach(t => {
    if (!stratMap[t.setup_type]) stratMap[t.setup_type] = { trades: 0, wins: 0, pnl: 0 };
    stratMap[t.setup_type].trades++;
    if ((t.pnl || 0) > 0) stratMap[t.setup_type].wins++;
    stratMap[t.setup_type].pnl += t.pnl || 0;
  });

  const strategies = Object.entries(stratMap)
    .map(([name, data]) => ({ name, ...data, wr: Math.round((data.wins / data.trades) * 100) }))
    .sort((a, b) => b.pnl - a.pnl);

  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <div className="w-1 h-4 bg-emerald-500 rounded-full" />
        <h2 className="text-xs text-slate-300 font-semibold uppercase tracking-widest">Strategy Portfolio</h2>
        <span className="text-[9px] text-slate-700 ml-1">{strategies.length} active</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {strategies.map((s, i) => {
          const wrColor = s.wr >= 55 ? 'text-emerald-400 border-emerald-900/30' : s.wr >= 40 ? 'text-amber-400 border-amber-900/30' : 'text-rose-400 border-rose-900/30';
          const pnlColor = s.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400';
          return (
            <div key={s.name} className={`p-4 bg-[#080c12] border rounded-sm hover:border-slate-700/60 transition-all ${i === 0 ? 'border-emerald-900/30' : 'border-slate-800/60'}`}>
              {i === 0 && (
                <div className="flex items-center gap-1 mb-2">
                  <Zap className="w-2.5 h-2.5 text-amber-400" />
                  <span className="text-[8px] text-amber-400 uppercase tracking-widest">Best Performer</span>
                </div>
              )}
              <div className="text-[11px] font-semibold text-white mb-3 leading-tight">{s.name}</div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-0.5">Win Rate</div>
                  <div className={`text-sm font-bold font-mono ${wrColor.split(' ')[0]}`}>{s.wr}%</div>
                </div>
                <div>
                  <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-0.5">Trades</div>
                  <div className="text-sm font-bold font-mono text-white">{s.trades}</div>
                </div>
                <div>
                  <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-0.5">P&amp;L</div>
                  <div className={`text-sm font-bold font-mono ${pnlColor}`}>${s.pnl.toFixed(0)}</div>
                </div>
              </div>
              <div className="mt-2 h-0.5 bg-slate-800 rounded-full overflow-hidden">
                <div className={`h-full rounded-full ${s.wr >= 55 ? 'bg-emerald-500' : s.wr >= 40 ? 'bg-amber-500' : 'bg-rose-500'}`}
                  style={{ width: `${s.wr}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}