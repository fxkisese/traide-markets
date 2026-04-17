import React from 'react';
import { computePerformance, filterByRange, formatPnL, formatDuration } from '../../utils/analyticsEngine';

function Stat({ label, value, color, sub }) {
  return (
    <div className="p-2.5 bg-slate-900/50 border border-slate-800/60 rounded-sm">
      <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-1.5">{label}</div>
      <div className={`text-sm font-bold font-mono ${color || 'text-white'}`}>{value}</div>
      {sub && <div className="text-[8px] text-slate-700 mt-0.5">{sub}</div>}
    </div>
  );
}

export default function PerformancePanel({ settings, trades }) {
  const range = settings?.time_range || 'all';
  const filtered = filterByRange((trades || []).filter(t => t.status === 'closed'), range);
  const m = computePerformance(filtered);

  if (m.totalTrades === 0) return (
    <div className="flex flex-col items-center justify-center h-full min-h-[80px] gap-1">
      <p className="text-[10px] text-slate-700">No closed trades{range !== 'all' ? ` in last ${range}` : ''}.</p>
      <p className="text-[9px] text-slate-800">Log trades to activate analytics.</p>
    </div>
  );

  const pfColor = m.profitFactor >= 1.5 ? 'text-emerald-400' : m.profitFactor >= 1 ? 'text-amber-400' : 'text-rose-400';
  const wrColor = m.winRate >= 50 ? 'text-emerald-400' : m.winRate >= 40 ? 'text-amber-400' : 'text-rose-400';

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
      <Stat label="Net P&L" value={formatPnL(m.totalPnL)} color={m.totalPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'} sub={`${m.totalTrades} trades`} />
      <Stat label="Win Rate" value={`${m.winRate.toFixed(1)}%`} color={wrColor} sub={`${m.wins}W · ${m.losses}L`} />
      <Stat label="Profit Factor" value={m.profitFactor === Infinity ? '∞' : m.profitFactor.toFixed(2)} color={pfColor} sub="Gross W / Gross L" />
      <Stat label="Expectancy" value={formatPnL(m.expectancy)} color={m.expectancy >= 0 ? 'text-emerald-400' : 'text-rose-400'} sub="per trade" />
      <Stat label="Avg Win / Loss" value={`$${m.avgWin.toFixed(0)} / $${m.avgLoss.toFixed(0)}`} color="text-slate-300" />
      <Stat label="Avg Duration" value={m.avgDurationMin > 0 ? formatDuration(m.avgDurationMin) : '—'} color="text-slate-400" />
      <Stat label="Largest Win" value={`+$${m.largestWin.toFixed(2)}`} color="text-emerald-400" />
      <Stat label="Largest Loss" value={`-$${m.largestLoss.toFixed(2)}`} color="text-rose-400" />
      <Stat label="Avg R:R" value={m.avgRR > 0 ? `${m.avgRR.toFixed(2)}R` : '—'} color="text-blue-400" />
    </div>
  );
}