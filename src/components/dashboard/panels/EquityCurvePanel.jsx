import React from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { format } from 'date-fns';
import { computeEquityCurve, computeMaxDrawdown, filterByRange } from '../../utils/analyticsEngine';

export default function EquityCurvePanel({ settings, trades }) {
  const range = settings?.time_range || 'all';
  const closed = filterByRange((trades || []).filter(t => t.status === 'closed'), range);
  const raw = computeEquityCurve(closed);
  const data = raw.map(p => ({ ...p, date: format(new Date(p.date), 'MMM d') }));
  const maxDD = computeMaxDrawdown(closed);

  if (data.length < 2) return (
    <div className="flex flex-col items-center justify-center h-full min-h-[80px] gap-1">
      <p className="text-[10px] text-slate-700">Need 2+ closed trades to render curve.</p>
    </div>
  );

  const finalEq = data[data.length - 1]?.cumulative || 0;
  const color = finalEq >= 0 ? '#10b981' : '#ef4444';

  return (
    <div className="flex flex-col h-full gap-2">
      {/* Mini stats row */}
      <div className="flex items-center gap-4 px-1">
        <div>
          <div className="text-[8px] text-slate-700 uppercase tracking-widest">Final Equity</div>
          <div className={`text-xs font-mono font-bold ${finalEq >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {finalEq >= 0 ? '+' : ''}{finalEq.toFixed(2)}
          </div>
        </div>
        <div>
          <div className="text-[8px] text-slate-700 uppercase tracking-widest">Max DD</div>
          <div className="text-xs font-mono font-bold text-rose-400">-${maxDD.toFixed(2)}</div>
        </div>
      </div>

      <ResponsiveContainer width="100%" height="100%" minHeight={100}>
        <AreaChart data={data}>
          <defs>
            <linearGradient id="ecGrad2" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.25} />
              <stop offset="95%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis dataKey="date" tick={{ fill: '#334155', fontSize: 9 }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
          <YAxis tick={{ fill: '#334155', fontSize: 9 }} axisLine={false} tickLine={false} width={48} tickFormatter={v => `$${v}`} />
          <ReferenceLine y={0} stroke="#334155" strokeDasharray="3 3" />
          <Tooltip
            contentStyle={{ background: '#0d1117', border: '1px solid #1e293b', fontSize: 10, borderRadius: 2 }}
            formatter={v => [`$${v}`, 'Equity']}
          />
          <Area type="monotone" dataKey="cumulative" stroke={color} strokeWidth={1.5} fill="url(#ecGrad2)" dot={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}