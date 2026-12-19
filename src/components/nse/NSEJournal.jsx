import { useState } from 'react';
import { Plus, BookOpenText, Sparkles, Trash2, LogOut } from 'lucide-react';
import { Card, CardHeader, Button, Badge, Empty, Dialog, Field, Input, Textarea, Segmented } from '../ui';
import { useEntityList, useEntityMutations } from '../../lib/hooks';
import { useLivePrices } from '../market/useLivePrice';
import { estimateFees } from './nseData';
import { cn, fmtKES, fmtDate, sum } from '../../lib/utils';

const ETONE = { fomo: 'rose', fearful: 'amber', calm: 'emerald', confident: 'blue', uncertain: 'slate' };

export default function NSEJournal({ onLog }) {
  const { data: trades = [] } = useEntityList('NSETrade', { sort: '-trade_date' });
  const { update, remove } = useEntityMutations('NSETrade', { successMsg: { update: 'Position closed', delete: 'Trade removed' } });
  const quotes = useLivePrices();
  const [closing, setClosing] = useState(null);
  const [exit, setExit] = useState({ price: '', lesson: '' });
  const [filter, setFilter] = useState('all');
  const [expanded, setExpanded] = useState(null);

  const rows = trades.filter((t) => filter === 'all' || t.status === filter);
  const closed = trades.filter((t) => t.status === 'closed');
  const realised = sum(closed, (t) => t.pnl_kes);
  const fees = sum(trades, (t) => t.brokerage_fee_kes);

  const confirmClose = () => {
    const px = Number(exit.price);
    const pnl = (px - closing.price_kes) * closing.quantity - closing.brokerage_fee_kes - estimateFees(px * closing.quantity);
    update.mutate({ id: closing.id, data: { status: 'closed', exit_price_kes: px, pnl_kes: Number(pnl.toFixed(2)), lesson_learned: exit.lesson, closed_at: new Date().toISOString() } }, { onSuccess: () => setClosing(null) });
  };

  return (
    <Card>
      <CardHeader label="NSE" title="Trade journal" icon={BookOpenText} iconTone="text-emerald-400"
        actions={<><Segmented data-tour="nse-journal-filter" ariaLabel="Show trades" options={[{ value: 'all', label: 'All' }, { value: 'open', label: 'Open' }, { value: 'closed', label: 'Closed' }]} value={filter} onChange={setFilter} /><Button size="sm" variant="success" icon={Plus} onClick={onLog}>Log trade</Button></>} />
      <div className="grid grid-cols-3 divide-x divide-slate-800/70 border-b border-slate-800/70 text-center">
        {[['Realised P&L', `KES ${fmtKES(realised, { sign: true, dp: 0 })}`, realised >= 0 ? 'text-emerald-400' : 'text-rose-400'], ['Win rate', `${closed.length ? Math.round((closed.filter((t) => t.pnl_kes > 0).length / closed.length) * 100) : 0}%`, 'text-slate-50'], ['Fees paid', `KES ${fmtKES(fees, { dp: 0 })}`, 'text-amber-300']].map(([l, v, c]) => (
          <div key={l} className="py-3"><p className="label">{l}</p><p className={cn('num mt-1 text-sm font-semibold', c)}>{v}</p></div>
        ))}
      </div>
      {rows.length === 0 ? <Empty icon={BookOpenText} title="No trades yet" body="Log your first NSE trade to start building your track record." action={<Button variant="success" icon={Plus} onClick={onLog}>Log trade</Button>} /> : (
        <div className="divide-y divide-slate-800/50">
          {rows.map((t) => {
            const last = quotes[t.ticker]?.price;
            const pnl = t.status === 'closed' ? t.pnl_kes : (last - t.price_kes) * t.quantity - t.brokerage_fee_kes;
            const pct = (pnl / t.total_value_kes) * 100;
            const open = expanded === t.id;
            return (
              <div key={t.id}>
                <button onClick={() => setExpanded(open ? null : t.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-slate-800/20">
                  <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-lg border text-2xs font-bold', t.action === 'buy' ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300' : 'border-rose-500/25 bg-rose-500/10 text-rose-300')}>{t.action === 'buy' ? 'BUY' : 'SELL'}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-semibold text-slate-50">{t.ticker}</span>
                      <Badge tone={ETONE[t.emotion_tag]}>{t.emotion_tag}</Badge>
                      {t.status === 'open' && <Badge tone="cyan" dot="pulse">open</Badge>}
                    </div>
                    <p className="num mt-0.5 text-2xs text-slate-500">{fmtDate(t.trade_date, { day: 'numeric', month: 'short', year: '2-digit' })} · {t.quantity.toLocaleString()} @ {t.price_kes.toFixed(2)} · {t.executed_via?.replace('_', ' ')}</p>
                  </div>
                  <div className="text-right">
                    <p className={cn('num text-[13px] font-semibold', pnl >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{fmtKES(pnl, { sign: true, dp: 0 })}</p>
                    <p className={cn('num text-2xs', pct >= 0 ? 'text-emerald-500/70' : 'text-rose-500/70')}>{pct >= 0 ? '+' : ''}{pct.toFixed(1)}%{t.status === 'open' && ' unrl.'}</p>
                  </div>
                </button>
                {open && (
                  <div className="animate-fadeUp space-y-3 bg-slate-950/40 px-4 pb-4 pt-1 sm:pl-16">
                    {t.reasoning && <div><p className="label mb-1">Thesis</p><p className="text-xs text-slate-300">{t.reasoning}</p></div>}
                    {t.coach_feedback && <p className="flex gap-2 rounded-lg border border-purple-500/20 bg-purple-500/5 p-2.5 text-xs text-purple-100"><Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-purple-300" />{t.coach_feedback}</p>}
                    {t.lesson_learned && <div><p className="label mb-1">Lesson</p><p className="text-xs italic text-slate-400">“{t.lesson_learned}”</p></div>}
                    <div className="flex gap-2">
                      {t.status === 'open' && <Button size="xs" variant="subtle" icon={LogOut} onClick={() => { setClosing(t); setExit({ price: last?.toFixed(2), lesson: '' }); }}>Close position</Button>}
                      <Button size="xs" variant="ghost" icon={Trash2} onClick={() => confirm('Delete this trade?') && remove.mutate(t.id)}>Delete</Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      <Dialog open={!!closing} onClose={() => setClosing(null)} size="sm" icon={LogOut} title={`Close ${closing?.ticker}`} subtitle={`${closing?.quantity?.toLocaleString()} shares @ ${closing?.price_kes}`}
        footer={<><Button variant="ghost" onClick={() => setClosing(null)}>Cancel</Button><Button variant="primary" onClick={confirmClose} disabled={!exit.price}>Close position</Button></>}>
        <div className="space-y-3">
          <Field label="Exit price (KES)"><Input type="number" step="0.05" value={exit.price} onChange={(e) => setExit({ ...exit, price: e.target.value })} /></Field>
          {closing && exit.price && (() => {
            const p = (Number(exit.price) - closing.price_kes) * closing.quantity - closing.brokerage_fee_kes - estimateFees(Number(exit.price) * closing.quantity);
            return <p className={cn('num rounded-lg border p-2 text-center text-sm font-semibold', p >= 0 ? 'border-emerald-500/30 text-emerald-400' : 'border-rose-500/30 text-rose-400')}>Net after fees: KES {fmtKES(p, { sign: true })}</p>;
          })()}
          <Field label="Lesson learned"><Textarea value={exit.lesson} onChange={(e) => setExit({ ...exit, lesson: e.target.value })} placeholder="What would you repeat or change?" /></Field>
        </div>
      </Dialog>
    </Card>
  );
}
