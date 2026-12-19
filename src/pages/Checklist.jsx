import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ListChecks, Plus, Trash2, RotateCcw, ShieldCheck, ShieldX, GripVertical, ArrowRight, Calculator } from 'lucide-react';
import { Card, CardHeader, PageHeader, Button, Input, Select, Badge, ScoreRing, Field, Empty } from '../components/ui';
import { useEntityList, useEntityMutations } from '../lib/hooks';
import { useAuth } from '../lib/AuthContext';
import { cn, fmtKES } from '../lib/utils';

const CAT = {
  supply_demand: ['amber', 'Supply & demand'], risk_management: ['rose', 'Risk'], psychology: ['purple', 'Psychology'], timing: ['blue', 'Timing'], general: ['slate', 'General'],
};

function RiskCalc() {
  const { user } = useAuth();
  const [c, setC] = useState({ balance: user?.account_balance_kes ?? 250000, risk: user?.max_risk_per_trade ?? 1, entry: 50, stop: 47, target: 58 });
  const riskAmt = (c.balance * c.risk) / 100;
  const dist = Math.abs(c.entry - c.stop) || 1;
  const qty = Math.floor(riskAmt / dist);
  const rr = Math.abs(c.target - c.entry) / dist;
  const set = (k) => (e) => setC({ ...c, [k]: Number(e.target.value) });
  return (
    <Card data-tour="risk-calc">
      <CardHeader label="Tool" title="Position size calculator" icon={Calculator} iconTone="text-cyan-400" />
      <div className="grid grid-cols-2 gap-3 p-4">
        <Field label="Capital (KES)"><Input type="number" value={c.balance} onChange={set('balance')} /></Field>
        <Field label="Risk %"><Input type="number" step="0.25" value={c.risk} onChange={set('risk')} /></Field>
        <Field label="Entry"><Input type="number" step="0.05" value={c.entry} onChange={set('entry')} /></Field>
        <Field label="Stop"><Input data-tour="risk-calc-stop" type="number" step="0.05" value={c.stop} onChange={set('stop')} /></Field>
        <Field label="Target" className="col-span-2"><Input type="number" step="0.05" value={c.target} onChange={set('target')} /></Field>
      </div>
      <div data-tour="risk-calc-results" className="grid grid-cols-3 gap-px border-t border-slate-800/70 bg-slate-800/50 text-center">
        {[['Shares', qty.toLocaleString(), 'text-slate-50'], ['Risk KES', fmtKES(riskAmt, { dp: 0 }), 'text-rose-300'], ['R:R', `${rr.toFixed(2)}R`, rr >= 2 ? 'text-emerald-400' : 'text-amber-400']].map(([l, v, cl]) => (
          <div key={l} className="bg-surface py-3"><p className="label">{l}</p><p className={cn('num mt-1 text-lg font-bold', cl)}>{v}</p></div>
        ))}
      </div>
      <p className="px-4 py-2.5 text-2xs text-slate-500">Position value KES {fmtKES(qty * c.entry, { dp: 0 })} · {((qty * c.entry / c.balance) * 100).toFixed(1)}% of capital</p>
    </Card>
  );
}

export default function Checklist() {
  const { data: items = [] } = useEntityList('ChecklistItem', { sort: 'order' });
  const { create, update, remove } = useEntityMutations('ChecklistItem');
  const [checked, setChecked] = useState({});
  const [draft, setDraft] = useState({ label: '', category: 'general' });
  const [editMode, setEditMode] = useState(false);
  const active = items.filter((i) => i.is_active !== false);
  const score = active.length ? Math.round((active.filter((i) => checked[i.id]).length / active.length) * 100) : 0;
  const critical = active.filter((i) => i.category === 'risk_management' || i.category === 'psychology');
  const criticalOk = critical.every((i) => checked[i.id]);
  const verdict = score === 100 ? 'go' : score >= 80 && criticalOk ? 'caution' : 'nogo';
  const grouped = useMemo(() => Object.keys(CAT).map((k) => ({ k, items: active.filter((i) => i.category === k) })).filter((g) => g.items.length), [active]);

  return (
    <div className="space-y-4">
      <PageHeader icon={ListChecks} eyebrow="Execution" title="Pre-trade Checklist" subtitle="No trade leaves the desk without passing every rule." tone="amber"
        actions={<><Button data-tour="checklist-reset" variant="ghost" icon={RotateCcw} onClick={() => setChecked({})}>Reset</Button><Button data-tour="checklist-edit" variant={editMode ? 'primary' : 'secondary'} onClick={() => setEditMode((e) => !e)}>{editMode ? 'Done editing' : 'Edit rules'}</Button></>} />

      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <div data-tour="checklist-rules" className="space-y-4">
          {editMode && (
            <Card className="p-4">
              <form className="flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); if (!draft.label.trim()) return; create.mutate({ ...draft, order: items.length, is_active: true }); setDraft({ ...draft, label: '' }); }}>
                <Input value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} placeholder="New rule, e.g. Spread is under 2 pips" />
                <Select className="sm:w-48" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} options={Object.entries(CAT).map(([v, [, l]]) => ({ value: v, label: l }))} />
                <Button type="submit" variant="primary" icon={Plus}>Add rule</Button>
              </form>
            </Card>
          )}
          {grouped.length === 0 && <Card><Empty icon={ListChecks} title="No rules yet" body="Add the conditions every trade must meet." /></Card>}
          {grouped.map((g) => (
            <Card key={g.k}>
              <CardHeader label={`${g.items.filter((i) => checked[i.id]).length}/${g.items.length}`} title={CAT[g.k][1]} actions={<Badge tone={CAT[g.k][0]}>{g.k === 'risk_management' || g.k === 'psychology' ? 'critical' : 'standard'}</Badge>} />
              <div className="divide-y divide-slate-800/50">
                {g.items.map((i) => (
                  <div key={i.id} className={cn('group flex items-center gap-3 px-4 py-3 transition', checked[i.id] && 'bg-emerald-500/[.04]')}>
                    {editMode && <GripVertical className="h-4 w-4 text-slate-600" />}
                    <button data-tour="checklist-tick" onClick={() => setChecked((c) => ({ ...c, [i.id]: !c[i.id] }))} className="flex flex-1 items-center gap-3 text-left">
                      <span className={cn('grid h-5 w-5 shrink-0 place-items-center rounded-md border-2 transition-all', checked[i.id] ? 'scale-110 border-emerald-400 bg-emerald-500 shadow-glow-emerald' : 'border-slate-600 group-hover:border-slate-400')}>
                        {checked[i.id] && <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="white" strokeWidth="4"><path d="M5 13l4 4L19 7" /></svg>}
                      </span>
                      <span className={cn('text-[13px] transition', checked[i.id] ? 'text-slate-400 line-through decoration-emerald-500/50' : 'text-slate-200')}>{i.label}</span>
                    </button>
                    {editMode && <button onClick={() => remove.mutate(i.id)} className="text-slate-600 hover:text-rose-400" aria-label="Delete rule"><Trash2 className="h-3.5 w-3.5" /></button>}
                    {editMode && <button onClick={() => update.mutate({ id: i.id, data: { is_active: false } })} className="text-2xs text-slate-500 hover:text-slate-300">disable</button>}
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>

        <div className="space-y-4 xl:sticky xl:top-28 xl:self-start">
          <Card data-tour="checklist-verdict" className={cn('overflow-hidden p-6 text-center transition-all', verdict === 'go' && 'shadow-glow-emerald', verdict === 'nogo' && score > 0 && 'border-rose-500/20')}>
            <div className={cn('absolute inset-0 opacity-60', verdict === 'go' ? 'bg-[radial-gradient(circle_at_50%_0%,rgba(16,185,129,.18),transparent_70%)]' : verdict === 'caution' ? 'bg-[radial-gradient(circle_at_50%_0%,rgba(245,158,11,.15),transparent_70%)]' : 'bg-[radial-gradient(circle_at_50%_0%,rgba(244,63,94,.1),transparent_70%)]')} />
            <div className="relative flex flex-col items-center">
              <ScoreRing value={score} size={150} label="Readiness" />
              <div className={cn('mt-4 flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold uppercase tracking-wider', verdict === 'go' ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' : verdict === 'caution' ? 'border-amber-500/40 bg-amber-500/10 text-amber-300' : 'border-rose-500/40 bg-rose-500/10 text-rose-300')}>
                {verdict === 'go' ? <ShieldCheck className="h-4 w-4" /> : <ShieldX className="h-4 w-4" />}
                {verdict === 'go' ? 'Cleared to trade' : verdict === 'caution' ? 'Proceed with caution' : 'No trade'}
              </div>
              <p className="mt-3 text-xs text-slate-400">{verdict === 'go' ? 'Every rule satisfied. Execute your plan exactly as written.' : !criticalOk ? 'A critical risk or psychology rule is unchecked. That alone is a no.' : 'Not all rules are met. Is this really an A-grade setup?'}</p>
              {verdict === 'go' && <Link to="/Journal?new=1" className="mt-4 w-full"><Button variant="success" className="w-full">Log this trade <ArrowRight className="h-3.5 w-3.5" /></Button></Link>}
            </div>
          </Card>
          <RiskCalc />
        </div>
      </div>
    </div>
  );
}
