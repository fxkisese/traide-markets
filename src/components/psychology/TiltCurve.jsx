import React from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine, ReferenceArea } from 'recharts';
import { format } from 'date-fns';

export default function TiltCurve({ trades, logs }) {
  const combined = logs
    .filter(l => l.trade_id && l.intensity)
    .map(l => {
      const trade = trades.find(t => t.id === l.trade_id);
      if (!trade) return null;
      return {
        date: format(new Date(l.date || l.created_date), 'MMM d'),
        intensity: l.intensity,
        pnl: trade.pnl || 0,
        tilt: l.intensity >= 7,
      };
    })
    .filter(Boolean)
    .reverse();

  if (combined.length < 3) return (
    <div className="p-6 bg-[#080c12] border border-slate-800/60 rounded-sm text-center">
      <div className="text-[10px] text-slate-700">Need 3+ emotion logs linked to trades for the Tilt Curve</div>
    </div>
  );

  const tiltPnl = combined.filter(p => p.tilt).reduce((s, p) => s + p.pnl, 0);
  const calmPnl = combined.filter(p => !p.tilt).reduce((s, p) => s + p.pnl, 0);

  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <div className="w-1 h-4 bg-amber-500 rounded-full" />
        <h2 className="text-xs text-slate-300 font-semibold uppercase tracking-widest">Tilt Curve</h2>
        <div className="ml-auto flex items-center gap-4">
          <span className="text-[9px] font-mono text-emerald-400">Calm P&L: ${calmPnl.toFixed(0)}</span>
          <span className="text-[9px] font-mono text-rose-400">Tilt P&L: ${tiltPnl.toFixed(0)}</span>
        </div>
      </div>
      <div className="bg-[#080c12] border border-slate-800/60 rounded-sm p-4">
        <ResponsiveContainer width="100%" height={180}>
          <AreaChart data={combined}>
            <defs>
              <linearGradient id="intGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
              </linearGradient>
            </defs>
            <ReferenceArea y1={7} y2={10} fill="#ef4444" fillOpacity={0.05} label={{ value: 'Tilt Zone', position: 'insideTopRight', fontSize: 8, fill: '#ef4444' }} />
            <ReferenceLine y={7} stroke="#ef4444" strokeDasharray="3 3" strokeOpacity={0.4} />
            <XAxis dataKey="date" tick={{ fill: '#334155', fontSize: 9 }} axisLine={false} tickLine={false} />
            <YAxis domain={[0, 10]} tick={{ fill: '#334155', fontSize: 9 }} axisLine={false} tickLine={false} />
            <Tooltip
              contentStyle={{ background: '#0d1117', border: '1px solid #1e293b', fontSize: 10 }}
              formatter={(v, name) => [name === 'intensity' ? v + '/10' : `$${v.toFixed(2)}`, name === 'intensity' ? 'Intensity' : 'P&L']}
            />
            <Area type="monotone" dataKey="intensity" stroke="#f59e0b" strokeWidth={1.5} fill="url(#intGrad)" dot={{ fill: '#f59e0b', r: 2 }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}