import { useMemo, useState, useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ShieldCheck, ShieldAlert, CheckCircle2, AlertTriangle, XCircle, Settings2, ListX, Gauge, Save } from 'lucide-react';
import { Card, CardHeader, PageHeader, ScoreRing, Badge, Progress, Button, Field, Input, Empty, Segmented } from '../components/ui';
import { useEntityList } from '../lib/hooks';
import { useAuth } from '../lib/AuthContext';
import { computeCompliance } from '../components/compliance/complianceEngine';
import { base44 } from '../api/base44Client';
import { useToast } from '../components/ui/toast';
import { cn, fmtKES, todayISO, sum, usd, localDateISO } from '../lib/utils';

const ST = {
  pass: { icon: CheckCircle2, cls: 'text-emerald-400', tone: 'emerald', label: 'Pass' },
  warn: { icon: AlertTriangle, cls: 'text-amber-400', tone: 'amber', label: 'Watch' },
  fail: { icon: XCircle, cls: 'text-rose-400', tone: 'rose', label: 'Breach' },
};

export default function Compliance() {
  const { user } = useAuth();
  const toast = useToast();
  const { data: trades = [] } = useEntityList('Trade');
  const { data: nse = [] } = useEntityList('NSETrade');
  const { data: accounts = [] } = useEntityList('Account');
  const comp = useMemo(() => computeCompliance({ trades, nseTrades: nse, user, accounts }), [trades, nse, user, accounts]);
  const [filter, setFilter] = useState('all');
  const [rules, setRules] = useState({});
  useEffect(() => { if (user) setRules({ max_risk_per_trade: user.max_risk_per_trade, max_daily_loss: user.max_daily_loss, max_weekly_loss: user.max_weekly_loss, target_rr: user.target_rr }); }, [user]);
  const save = useMutation({ mutationFn: (d) => base44.auth.updateMe(d), onSuccess: () => toast({ title: 'Rules updated', description: 'Compliance recalculated against your new limits.', tone: 'emerald' }) });

  const todayLoss = Math.min(0, sum(trades.filter((t) => (t.exit_date && localDateISO(t.exit_date)) === todayISO()), (t) => t.pnl));
  const budgetUsed = Math.abs(todayLoss) / (user?.max_daily_loss || 1) * 100;
  const cats = ['Risk', 'Process', 'Discipline'];
  const viol = comp.violations.filter((v) => filter === 'all' || v.severity === filter);

  return (
    <div className="space-y-4">
      <PageHeader icon={ShieldCheck} eyebrow="Execution" title="Compliance" subtitle="Your rules, enforced by data. Discipline is a measurable edge." tone="emerald" />

      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        <Card data-tour="compliance-score" className="flex flex-col items-center p-6 text-center">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(16,185,129,.12),transparent_60%)]" />
          <ScoreRing value={comp.score} size={180} stroke={12} label="Health score" />
          <Badge tone={comp.score >= 80 ? 'emerald' : comp.score >= 62 ? 'amber' : 'rose'} dot="pulse" className="mt-4">{comp.status}</Badge>
          <p className="relative mt-3 max-w-xs text-xs text-slate-400">
            {comp.score >= 80 ? 'You trade your plan. Keep the streak alive. Consistency compounds.' : comp.score >= 62 ? 'Mostly disciplined, with recurring slips. Fix the red rule first.' : 'Rule breaches are costing you. Reduce size until your score recovers above 70.'}
          </p>
          <div className="relative mt-5 grid w-full grid-cols-3 gap-2">
            {['pass', 'warn', 'fail'].map((s) => (
              <div key={s} className="rounded-lg border border-slate-800 bg-slate-950/50 py-2">
                <p className={cn('num text-lg font-bold', ST[s].cls)}>{comp.rules.filter((r) => r.status === s).length}</p>
                <p className="label !text-xxs">{ST[s].label}</p>
              </div>
            ))}
          </div>
        </Card>

        <div className="space-y-4">
          <Card data-tour="compliance-budget">
            <CardHeader label="Today" title="Daily risk budget" icon={Gauge} iconTone="text-amber-400" />
            <div className="p-4">
              <div className="mb-2 flex items-end justify-between">
                <p className="num text-2xl font-semibold text-slate-50">{usd(Math.abs(todayLoss), { dp: 0 })}<span className="text-sm text-slate-500"> / ${fmtKES(user?.max_daily_loss, { dp: 0 })}</span></p>
                <Badge tone={budgetUsed > 80 ? 'rose' : budgetUsed > 50 ? 'amber' : 'emerald'}>{budgetUsed > 100 ? 'Limit hit: stop trading' : `${(100 - budgetUsed).toFixed(0)}% remaining`}</Badge>
              </div>
              <div className="relative h-3 overflow-hidden rounded-full bg-slate-800">
                <div className={cn('h-full rounded-full transition-all', budgetUsed > 80 ? 'bg-rose-500' : budgetUsed > 50 ? 'bg-amber-500' : 'bg-emerald-500')} style={{ width: `${Math.min(100, budgetUsed)}%` }} />
                {[50, 80].map((m) => <span key={m} className="absolute inset-y-0 w-px bg-slate-950" style={{ left: `${m}%` }} />)}
              </div>
            </div>
          </Card>

          <div data-tour="compliance-rules" className="grid gap-4 md:grid-cols-3">
            {cats.map((c) => (
              <Card key={c}>
                <CardHeader label="Rules" title={c} icon={c === 'Risk' ? ShieldAlert : c === 'Process' ? ListX : ShieldCheck} iconTone={c === 'Risk' ? 'text-rose-400' : c === 'Process' ? 'text-blue-400' : 'text-purple-400'} />
                <div className="space-y-3 p-4">
                  {comp.rules.filter((r) => r.category === c).map((r) => {
                    const S = ST[r.status];
                    return (
                      <div key={r.id}>
                        <div className="mb-1.5 flex items-center gap-2 text-xs">
                          <S.icon className={cn('h-3.5 w-3.5 shrink-0', S.cls)} />
                          <span className="flex-1 text-slate-300">{r.label}</span>
                          <span className="num text-slate-400">{Math.round(r.adherence * 100)}%</span>
                        </div>
                        <Progress value={r.adherence * 100} tone={S.tone} />
                        <p className="mt-1 text-2xs text-slate-600">{r.violations.length} of {r.total} breached</p>
                      </div>
                    );
                  })}
                </div>
              </Card>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <Card data-tour="compliance-log">
          <CardHeader label="Audit trail" title={`Violation log · ${comp.violations.length}`} icon={ListX} iconTone="text-rose-400"
            actions={<Segmented options={[{ value: 'all', label: 'All' }, { value: 'high', label: 'High' }, { value: 'medium', label: 'Med' }, { value: 'low', label: 'Low' }]} value={filter} onChange={setFilter} />} />
          {viol.length === 0 ? <Empty icon={CheckCircle2} title="Clean record" body="No violations at this severity." /> : (
            <div className="max-h-[420px] overflow-y-auto">
              {viol.slice(0, 80).map((v, i) => (
                <div key={i} className="flex items-center gap-3 border-b border-slate-800/40 px-4 py-2.5 text-xs">
                  <span className={cn('h-2 w-2 shrink-0 rounded-full', v.severity === 'high' ? 'bg-rose-500' : v.severity === 'medium' ? 'bg-amber-500' : 'bg-slate-500')} />
                  <span className="num w-24 shrink-0 text-slate-500">{String(v.date).slice(0, 10)}</span>
                  <span className="flex-1 text-slate-300">{v.detail}</span>
                  <Badge tone="slate" className="hidden sm:inline-flex">{v.rule}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card data-tour="compliance-config">
          <CardHeader label="Configuration" title="Your trading rules" icon={Settings2} />
          <div className="space-y-3 p-4">
            <Field label="Max risk per trade (%)"><Input type="number" step="0.25" value={rules.max_risk_per_trade ?? ''} onChange={(e) => setRules({ ...rules, max_risk_per_trade: Number(e.target.value) })} /></Field>
            <Field label="Max daily loss ($)"><Input type="number" value={rules.max_daily_loss ?? ''} onChange={(e) => setRules({ ...rules, max_daily_loss: Number(e.target.value) })} /></Field>
            <Field label="Max weekly loss ($)"><Input type="number" value={rules.max_weekly_loss ?? ''} onChange={(e) => setRules({ ...rules, max_weekly_loss: Number(e.target.value) })} /></Field>
            <Field label="Minimum planned R:R"><Input type="number" step="0.1" value={rules.target_rr ?? ''} onChange={(e) => setRules({ ...rules, target_rr: Number(e.target.value) })} /></Field>
            <Button data-tour="compliance-save" variant="primary" className="w-full" icon={Save} loading={save.isPending} onClick={() => save.mutate(rules)}>Save rules</Button>
            <p className="text-2xs text-slate-500">Changes apply retroactively, so your full history is re-scored instantly.</p>
          </div>
        </Card>
      </div>
    </div>
  );
}
