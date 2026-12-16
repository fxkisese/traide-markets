import { useMemo } from 'react';
import { ComposedChart, Line, XAxis, YAxis, ResponsiveContainer, ReferenceArea, ReferenceLine, ReferenceDot, CartesianGrid, Tooltip } from 'recharts';
import { generateHistory } from '../../market/priceEngine';
import { ChartTooltip } from '../../ui';

const ZONE = { demand: '#10b981', supply: '#f43f5e' };
const fmt = (v) => (Math.abs(v) >= 1000 ? v.toLocaleString('en-US', { maximumFractionDigits: 0 }) : Number(v).toFixed(2));

/**
 * Annotated price chart. Data: the last `range` daily closes of `ticker` (generateHistory), or
 * `series` (a list of closes). Annotations: zone (supply/demand box between two prices), line
 * (horizontal level), point (dot at a bar index), arrow (up/down marker at a bar index), label.
 */
export default function ChartBlock({ block }) {
  const data = useMemo(() => {
    if (block.series?.length) return block.series.map((close, i) => ({ i, close }));
    if (!block.ticker) return [];
    const hist = generateHistory(block.ticker);
    return hist.slice(-(block.range || 120)).map((c, i) => ({ i, close: c.close, date: c.date }));
  }, [block.ticker, block.series, block.range]);

  if (data.length < 2) return <p className="rounded-lg border border-slate-800 p-3 text-xs text-slate-500">No price data for {block.ticker || 'this chart'}.</p>;
  const last = data.length - 1;
  const at = (idx) => data[Math.min(Math.max(0, idx), last)];
  const anns = block.annotations || [];
  const prices = [...data.map((d) => d.close), ...anns.flatMap((a) => [a.from, a.to, a.price]).filter((v) => Number.isFinite(v))];
  const lo = Math.min(...prices), hi = Math.max(...prices), pad = (hi - lo) * 0.06 || 1;

  return (
    <figure className="space-y-2">
      <div className="h-[240px] rounded-xl border border-slate-800 bg-slate-950/40 p-2 sm:h-[300px]">
        <ResponsiveContainer>
          <ComposedChart data={data} margin={{ top: 14, right: 4, bottom: 4, left: 4 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="i" type="number" domain={[0, last]} hide />
            <YAxis domain={[lo - pad, hi + pad]} orientation="right" tickLine={false} axisLine={false} width={52} tickFormatter={fmt} />
            <Tooltip content={<ChartTooltip formatter={(v) => fmt(v)} labelFormatter={(i) => data[i]?.date || `Bar ${Number(i) + 1}`} />} />
            {anns.filter((a) => a.kind === 'zone').map((a, k) => (
              <ReferenceArea key={`z${k}`} y1={a.from} y2={a.to} fill={ZONE[a.label] || ZONE.demand} fillOpacity={0.14} stroke={ZONE[a.label] || ZONE.demand} strokeOpacity={0.5} strokeDasharray="4 3"
                label={{ value: a.text || (a.label === 'supply' ? 'Supply' : 'Demand'), position: 'insideTopLeft', fill: ZONE[a.label] || ZONE.demand, fontSize: 11, fontWeight: 600 }} />
            ))}
            {anns.filter((a) => a.kind === 'line').map((a, k) => (
              <ReferenceLine key={`l${k}`} y={a.price} stroke="#94a3b8" strokeDasharray="5 4" label={{ value: a.label, position: 'insideTopRight', fill: '#94a3b8', fontSize: 11 }} />
            ))}
            <Line dataKey="close" name="Close" stroke="#60a5fa" strokeWidth={2} dot={false} isAnimationActive={false} />
            {anns.filter((a) => a.kind === 'point' || a.kind === 'label' || a.kind === 'arrow').map((a, k) => {
              const d = at(a.index);
              const y = Number.isFinite(a.price) ? a.price : d.close;
              const arrow = a.kind === 'arrow' ? (a.direction === 'down' ? '▼ ' : '▲ ') : '';
              const color = a.kind === 'arrow' ? (a.direction === 'down' ? '#f43f5e' : '#10b981') : '#fbbf24';
              return (
                <ReferenceDot key={`p${k}`} x={d.i} y={y} r={a.kind === 'label' ? 0 : 4} fill={color} stroke="none"
                  label={{ value: `${arrow}${a.label || ''}`.trim(), position: a.direction === 'down' ? 'top' : a.kind === 'arrow' ? 'bottom' : 'top', fill: color, fontSize: 11, fontWeight: 600 }} />
              );
            })}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      {(block.caption || block.ticker) && (
        <figcaption className="text-center text-xs text-slate-500">{block.caption || `${block.ticker}, last ${data.length} sessions`}</figcaption>
      )}
    </figure>
  );
}
