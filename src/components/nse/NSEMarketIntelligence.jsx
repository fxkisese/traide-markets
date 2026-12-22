import { BarChart, Bar, XAxis, YAxis, Cell, ResponsiveContainer, Tooltip, ReferenceLine } from 'recharts';
import { Brain, Globe2, TrendingUp, TrendingDown, Minus, Landmark } from 'lucide-react';
import { Card, CardHeader, Badge, ScoreRing, Skeleton, ChartTooltip, Sparkline } from '../ui';
import { useAI } from '../../lib/hooks';
import { useIndices } from '../market/useLivePrice';
import NSEInvestorIntel from './NSEInvestorIntel';
import { cn, fmtPct, fmtNum } from '../../lib/utils';

const BIAS = { positive: ['emerald', TrendingUp], negative: ['rose', TrendingDown], watch: ['amber', Minus] };

export default function NSEMarketIntelligence() {
  const bucket = Math.floor(Date.now() / 20000);
  const { data: mi } = useAI('market_intel', {}, { key: [bucket] });
  const idx = useIndices();
  return (
    <div className="space-y-4">
      {!mi ? <div className="grid gap-4 lg:grid-cols-3"><Skeleton className="h-64" /><Skeleton className="h-64 lg:col-span-2" /></div> : (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="flex flex-col items-center p-5 text-center">
            <p className="label mb-3">Market sentiment</p>
            <ScoreRing value={mi.sentimentScore} size={140} label={mi.sentiment} tone={mi.sentiment === 'Bullish' ? '#10b981' : mi.sentiment === 'Bearish' ? '#f43f5e' : '#f59e0b'} />
            <div className="mt-4 grid w-full grid-cols-3 gap-2 text-center">
              {[['Adv', mi.advancers, 'text-emerald-400'], ['Unch', mi.unchanged, 'text-slate-400'], ['Dec', mi.decliners, 'text-rose-400']].map(([l, v, c]) => (
                <div key={l} className="rounded-lg bg-slate-950/50 py-1.5"><p className={cn('num text-base font-bold', c)}>{v}</p><p className="label !text-xxs">{l}</p></div>
              ))}
            </div>
          </Card>
          <Card data-tour="nse-intel-brief" className="lg:col-span-2">
            <CardHeader label="AI brief" title="NSE session summary" icon={Brain} iconTone="text-purple-400" actions={<Badge tone="purple">auto-updating</Badge>} />
            <div className="p-4">
              <p className="text-[13px] leading-relaxed text-slate-300">{mi.summary}</p>
              <div className="mt-4 grid grid-cols-3 gap-3">
                {['NASI', 'NSE20', 'NSE25'].map((k) => idx[k] && (
                  <div key={k} className="rounded-xl border border-slate-800 bg-slate-950/40 p-3">
                    <div className="flex items-center justify-between"><p className="label">{k}</p><span className={cn('num text-2xs', idx[k].changePct >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{fmtPct(idx[k].changePct)}</span></div>
                    <p className="num mt-1 text-base font-semibold text-slate-50">{fmtNum(idx[k].price)}</p>
                    <Sparkline data={idx[k].spark} width={120} height={26} className="mt-1 w-full" />
                  </div>
                ))}
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {[['Leaders', mi.leaders, 'emerald'], ['Laggards', mi.laggards, 'rose']].map(([l, list, t]) => (
                  <div key={l}>
                    <p className="label mb-1.5">{l}</p>
                    <div className="flex flex-wrap gap-1.5">{list.length ? list.map((q) => <Badge key={q.ticker} tone={t}>{q.ticker} {fmtPct(q.changePct, 1)}</Badge>) : <span className="text-2xs text-slate-500">No prices yet</span>}</div>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>
      )}

      <NSEInvestorIntel />

      {mi && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card data-tour="nse-sectors">
            <CardHeader label="Rotation" title="Sector performance" icon={Landmark} />
            <div className="h-[260px] p-3">
              {mi.sectors.length ? (
                <ResponsiveContainer>
                  <BarChart data={mi.sectors} layout="vertical" margin={{ left: 10, right: 20 }}>
                    <XAxis type="number" tickLine={false} axisLine={false} tickFormatter={(v) => `${v.toFixed(1)}%`} />
                    <YAxis type="category" dataKey="sector" tickLine={false} axisLine={false} width={130} />
                    <ReferenceLine x={0} stroke="#8b8b8b" />
                    <Tooltip content={<ChartTooltip formatter={(v) => fmtPct(v)} />} />
                    <Bar dataKey="change" name="Avg change" radius={[0, 4, 4, 0]} barSize={14}>{mi.sectors.map((s) => <Cell key={s.sector} fill={s.change >= 0 ? '#10b981' : '#f43f5e'} />)}</Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : <p className="grid h-full place-items-center text-xs text-slate-500">Sector moves appear once NSE prices load.</p>}
            </div>
          </Card>
          <Card>
            <CardHeader label="Macro" title="Kenyan macro drivers" icon={Globe2} iconTone="text-cyan-400" />
            <div className="divide-y divide-slate-800/50">
              {mi.macro.map((m) => {
                const [tone, Icon] = BIAS[m.bias] || BIAS.watch;
                return (
                  <div key={m.factor} className="flex gap-3 px-4 py-3">
                    <span className={cn('mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg', { emerald: 'bg-emerald-500/10 text-emerald-400', rose: 'bg-rose-500/10 text-rose-400', amber: 'bg-amber-500/10 text-amber-400' }[tone])}><Icon className="h-3.5 w-3.5" /></span>
                    <div className="flex-1">
                      <div className="flex items-center gap-2"><p className="text-[13px] font-medium text-slate-100">{m.factor}</p><Badge tone={m.impact === 'high' ? 'rose' : 'slate'} className="ml-auto">{m.impact}</Badge></div>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-400">{m.note}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
