import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Zap, RefreshCw, Target, ShieldAlert, ArrowRight } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { Card, CardHeader, Badge, Button, Segmented, Skeleton, Sparkline } from '../ui';
import { useAI } from '../../lib/hooks';
import { useLivePrices } from '../market/useLivePrice';
import { cn, fmtPct } from '../../lib/utils';

export default function NSESignals({ limit }) {
  const { data, isFetching } = useAI('signals', {}, { key: ['nse'] });
  const qc = useQueryClient();
  const quotes = useLivePrices();
  const [dir, setDir] = useState('active');
  const list = (data?.signals ?? []).filter((s) => (dir === 'all' ? true : dir === 'active' ? s.direction !== 'hold' : s.direction === dir)).slice(0, limit ?? 99);

  return (
    <Card>
      <CardHeader label="AI signal engine" title="NSE technical signals" icon={Zap}
        actions={<><Segmented data-tour="nse-signals-filter" ariaLabel="Signal direction" options={[{ value: 'active', label: 'Active' }, { value: 'buy', label: 'Buy' }, { value: 'sell', label: 'Sell' }, { value: 'all', label: 'All' }]} value={dir} onChange={setDir} />
          <Button size="icon" variant="ghost" onClick={() => qc.invalidateQueries({ queryKey: ['ai', 'signals'] })} aria-label="Refresh"><RefreshCw className={cn('h-3.5 w-3.5', isFetching && 'animate-spin')} /></Button></>} />
      <div className="grid gap-3 p-3 md:grid-cols-2 2xl:grid-cols-3">
        {!data && Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-44" />)}
        {list.map((s) => {
          const q = quotes[s.ticker];
          const buy = s.direction === 'buy', sell = s.direction === 'sell';
          const rr = Math.abs(s.target_kes - s.entry_kes) / Math.abs(s.entry_kes - s.stop_kes);
          return (
            <div key={s.ticker} className={cn('relative overflow-hidden rounded-xl border bg-slate-950/40 p-4 transition hover:-translate-y-0.5', buy ? 'border-emerald-500/20 hover:border-emerald-500/40' : sell ? 'border-rose-500/20 hover:border-rose-500/40' : 'border-slate-800')}>
              <div className={cn('absolute -right-10 -top-10 h-28 w-28 rounded-full blur-2xl', buy ? 'bg-emerald-500/10' : sell ? 'bg-rose-500/10' : 'bg-slate-500/5')} />
              <div className="relative flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2"><span className="text-base font-bold text-slate-50">{s.ticker}</span><Badge tone={buy ? 'emerald' : sell ? 'rose' : 'slate'}>{s.direction}</Badge></div>
                  <p className="text-2xs text-slate-500">{s.company_name}</p>
                </div>
                <div className="text-right">
                  <p className="num text-sm font-semibold text-slate-50">{q.price.toFixed(2)}</p>
                  <p className={cn('num text-2xs', q.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{fmtPct(q.changePct)}</p>
                </div>
              </div>
              <div className="relative mt-3 flex items-center gap-3">
                <div className="flex-1">
                  <div className="mb-1 flex justify-between text-2xs"><span className="text-slate-500">Confidence</span><span className="num text-slate-300">{s.confidence}%</span></div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-800"><div className={cn('h-full rounded-full', buy ? 'bg-emerald-600' : sell ? 'bg-rose-600' : 'bg-slate-600')} style={{ width: `${s.confidence}%` }} /></div>
                </div>
                <Sparkline data={q.spark} width={60} height={24} />
              </div>
              {s.direction !== 'hold' && (
                <div className="relative mt-3 grid grid-cols-3 gap-1.5 text-center">
                  {[['Entry', s.entry_kes, 'text-slate-200', null], ['Stop', s.stop_kes, 'text-rose-300', ShieldAlert], ['Target', s.target_kes, 'text-emerald-300', Target]].map(([l, v, c, I]) => (
                    <div key={l} className="rounded-lg bg-slate-900/80 py-1.5"><p className="label flex items-center justify-center gap-1 !text-xxs">{I && <I className="h-2.5 w-2.5" />}{l}</p><p className={cn('num text-xs font-semibold', c)}>{v.toFixed(2)}</p></div>
                  ))}
                </div>
              )}
              <ul className="relative mt-3 space-y-0.5">{s.rationale.slice(0, 3).map((r) => <li key={r} className="text-2xs text-slate-400">• {r}</li>)}</ul>
              <div className="relative mt-3 flex items-center justify-between text-2xs text-slate-500">
                <span>{s.timeframe}{s.direction !== 'hold' && ` · ${rr.toFixed(1)}R`}</span>
                <Link to={`/StockAnalyzer?t=${s.ticker}`} className="flex items-center gap-1 text-blue-400 hover:text-blue-300">Analyse <ArrowRight className="h-3 w-3" /></Link>
              </div>
            </div>
          );
        })}
      </div>
      <p className="border-t border-slate-800/70 px-4 py-2.5 text-2xs text-slate-600">Signals are generated from RSI, moving-average structure, momentum and yield on simulated data. For education only. Not investment advice.</p>
    </Card>
  );
}
