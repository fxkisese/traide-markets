import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../ui';
import { cn, fmtKES, groupBy, sum } from '../../lib/utils';

export default function AdvancedPnLCalendar({ trades, currency = '$' }) {
  const [cursor, setCursor] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const byDay = useMemo(() => groupBy(trades.filter((t) => t.status === 'closed' && t.exit_date), (t) => t.exit_date.slice(0, 10)), [trades]);
  const year = cursor.getFullYear(), month = cursor.getMonth();
  const first = new Date(year, month, 1);
  const startPad = (first.getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const cells = [...Array(startPad).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const key = (d) => `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const monthVals = Array.from({ length: days }, (_, i) => sum(byDay[key(i + 1)] || [], (t) => t.pnl));
  const maxAbs = Math.max(1, ...monthVals.map(Math.abs));
  const monthNet = sum(monthVals);
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  return (
    <div>
      <div className="mb-4 flex items-center gap-2">
        <Button size="icon" variant="ghost" onClick={() => setCursor(new Date(year, month - 1, 1))} aria-label="Previous month"><ChevronLeft className="h-4 w-4" /></Button>
        <p className="w-36 text-center text-sm font-semibold text-slate-50">{cursor.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</p>
        <Button size="icon" variant="ghost" onClick={() => setCursor(new Date(year, month + 1, 1))} aria-label="Next month"><ChevronRight className="h-4 w-4" /></Button>
        <div className="ml-auto text-right">
          <p className="label">Month net</p>
          <p className={cn('num text-lg font-semibold', monthNet >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{currency}{fmtKES(monthNet, { sign: true, dp: 0 })}</p>
        </div>
      </div>
      <div className="grid grid-cols-[repeat(7,1fr)_minmax(64px,0.8fr)] gap-1.5">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Week'].map((d) => <p key={d} className="label pb-1 text-center">{d}</p>)}
        {weeks.map((w, wi) => {
          const wk = sum(w.filter(Boolean).map((d) => sum(byDay[key(d)] || [], (t) => t.pnl)));
          return [
            ...w.map((d, i) => {
              if (!d) return <div key={`${wi}-${i}`} className="aspect-square rounded-lg sm:aspect-[1.3]" />;
              const list = byDay[key(d)] || [];
              const v = sum(list, (t) => t.pnl);
              const a = Math.min(1, Math.abs(v) / maxAbs);
              const isToday = key(d) === new Date().toISOString().slice(0, 10);
              return (
                <div key={`${wi}-${i}`} title={list.length ? `${list.length} trades · ${currency}${v.toFixed(0)}` : 'No trades'}
                  className={cn('group relative flex aspect-square flex-col justify-between rounded-lg border p-1.5 transition hover:scale-[1.04] sm:aspect-[1.3]', list.length ? 'border-transparent' : 'border-slate-800/60 bg-slate-950/30', isToday && 'ring-1 ring-blue-400/60')}
                  style={list.length ? { background: v >= 0 ? `rgba(16,185,129,${0.1 + a * 0.45})` : `rgba(244,63,94,${0.1 + a * 0.45})` } : undefined}>
                  <span className="num text-2xs text-slate-400">{d}</span>
                  {list.length > 0 && (
                    <div className="text-right">
                      <p className="num hidden text-[11px] font-semibold text-slate-50 sm:block">{v >= 0 ? '+' : ''}{fmtKES(v, { compact: true, dp: 0 })}</p>
                      <p className="text-xxs text-slate-50/60">{list.length}t</p>
                    </div>
                  )}
                </div>
              );
            }),
            <div key={`w${wi}`} className="flex flex-col items-end justify-center rounded-lg border border-slate-800/60 bg-slate-950/40 px-2">
              <p className="label !text-xxs">W{wi + 1}</p>
              <p className={cn('num text-xs font-semibold', wk > 0 ? 'text-emerald-400' : wk < 0 ? 'text-rose-400' : 'text-slate-600')}>{wk ? fmtKES(wk, { compact: true, sign: true, dp: 0 }) : '—'}</p>
            </div>,
          ];
        })}
      </div>
    </div>
  );
}
