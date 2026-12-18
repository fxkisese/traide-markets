import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { GraduationCap, BookOpen, Dumbbell, BookMarked, Microscope, ExternalLink, Plus, ShieldCheck, Settings2 } from 'lucide-react';
import { Card, PageHeader, Tabs, Badge, Button, Input, Select, Field } from '../components/ui';
import NSELearningHub from '../components/nse/NSELearningHub';
import ManageSection from '../components/university/admin/ManageSection';
import { PLAYBOOKS } from '../components/university/curriculum';
import { DRILLS } from '../lib/lessonSchema';
import PriceActionDrill from '../components/university/practice/PriceActionDrill';
import { useEntityList, useEntityMutations } from '../lib/hooks';
import { useAuth } from '../lib/AuthContext';
import { cn } from '../lib/utils';

function PracticeSection({ drill, setDrill }) {
  const chips = [{ value: '', label: 'Free practice' }, ...DRILLS];
  return (
    <div className="space-y-4">
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="Drills">
        {chips.map((d) => {
          const on = (drill || '') === d.value;
          return (
            <button key={d.value || 'free'} type="button" role="tab" aria-selected={on} onClick={() => setDrill(d.value)}
              className={cn('shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors', on ? 'border-primary bg-primary text-primary-fg' : 'border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-100')}>
              {d.label}
            </button>
          );
        })}
      </div>
      <PriceActionDrill key={drill || 'free'} drill={drill} />
    </div>
  );
}
function PlaybookSection() {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {PLAYBOOKS.map((p) => (
        <Card key={p.id} hover className="overflow-hidden">
          <div className={cn('absolute inset-x-0 top-0 h-1', { emerald: 'bg-emerald-500', blue: 'bg-blue-500', purple: 'bg-purple-500', amber: 'bg-amber-500' }[p.color])} />
          <div className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div><p className="text-base font-semibold text-slate-50">{p.name}</p><p className="mt-0.5 text-2xs text-slate-500">{p.market} · {p.timeframe}</p></div>
              <BookMarked className={cn('h-5 w-5', `text-${p.color}-400`)} />
            </div>
            <div className="mt-3 flex gap-2"><Badge tone="slate">Win rate {p.winRate}</Badge><Badge tone="slate">Avg {p.rr}</Badge></div>
            <ol className="mt-4 space-y-2">
              {p.rules.map((r, i) => (
                <li key={r} className="flex gap-3 text-xs text-slate-300"><span className="num grid h-5 w-5 shrink-0 place-items-center rounded-full bg-slate-800 text-2xs text-slate-400">{i + 1}</span>{r}</li>
              ))}
            </ol>
          </div>
        </Card>
      ))}
      <p className="text-2xs text-slate-600 md:col-span-2">Win rates are illustrative targets for practice. Backtest and paper-trade any playbook before risking capital.</p>
    </div>
  );
}

function ResearchSection() {
  const { isAdmin } = useAuth();
  const { data: sources = [] } = useEntityList('ResearchSource');
  const { create } = useEntityMutations('ResearchSource', { successMsg: { create: 'Source added' } });
  const [f, setF] = useState({ title: '', url: '', publisher: '', topic: 'macro', credibility: 'secondary' });
  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2">
        {sources.map((s) => (
          <a key={s.id} href={s.url} target="_blank" rel="noreferrer" className="card card-hover flex items-start gap-3 p-4">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-slate-800 bg-slate-900"><Microscope className="h-4 w-4 text-cyan-400" /></span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-medium text-slate-100">{s.title}</p>
              <p className="mt-0.5 text-2xs text-slate-500">{s.publisher} · {s.topic}</p>
              <Badge tone={s.credibility === 'primary' ? 'emerald' : 'slate'} className="mt-2">{s.credibility === 'primary' ? <><ShieldCheck className="h-2.5 w-2.5" />primary source</> : 'secondary'}</Badge>
            </div>
            <ExternalLink className="h-3.5 w-3.5 text-slate-600" />
          </a>
        ))}
      </div>
      {isAdmin && (
        <Card className="p-4">
          <p className="label mb-3">Add research source (admin)</p>
          <form className="grid gap-2 sm:grid-cols-[2fr_2fr_1fr_1fr_auto]" onSubmit={(e) => { e.preventDefault(); if (!f.title || !f.url) return; create.mutate({ ...f, added_by: 'admin' }); setF({ ...f, title: '', url: '', publisher: '' }); }}>
            <Input placeholder="Title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
            <Input placeholder="https://…" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} />
            <Input placeholder="Publisher" value={f.publisher} onChange={(e) => setF({ ...f, publisher: e.target.value })} />
            <Select value={f.credibility} onChange={(e) => setF({ ...f, credibility: e.target.value })} options={['primary', 'secondary']} />
            <Button variant="primary" type="submit" icon={Plus}>Add</Button>
          </form>
        </Card>
      )}
    </div>
  );
}

function GoalCard() {
  const { data: profiles = [] } = useEntityList('LearningProfile');
  const { update } = useEntityMutations('LearningProfile', { successMsg: { update: 'Learning profile saved' } });
  const p = profiles[0];
  const [goal, setGoal] = useState(null);
  if (!p) return null;
  return (
    <Card className="p-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_180px_auto] sm:items-end">
        <Field label="Your learning goal"><Input value={goal ?? p.goal} onChange={(e) => setGoal(e.target.value)} /></Field>
        <Field label="Difficulty"><Select value={p.difficulty} onChange={(e) => update.mutate({ id: p.id, data: { difficulty: e.target.value } })} options={['beginner', 'intermediate', 'advanced']} /></Field>
        <Button variant="subtle" disabled={goal == null} onClick={() => { update.mutate({ id: p.id, data: { goal } }); setGoal(null); }}>Save</Button>
      </div>
    </Card>
  );
}

const TABS = ['learn', 'practice', 'playbooks', 'research', 'manage'];

export default function TradingUniversity() {
  const { isAdmin } = useAuth();
  // ?tab=practice&drill=position-sizing: "Apply it" buttons in lessons link here.
  const [params, setParams] = useSearchParams();
  const asked = params.get('tab');
  const tab = TABS.includes(asked) && (asked !== 'manage' || isAdmin) ? asked : 'learn';
  const drill = params.get('drill');
  const setTab = (t) => setParams(t === 'learn' ? {} : { tab: t }, { replace: true });
  const setDrill = (d) => setParams(d ? { tab: 'practice', drill: d } : { tab: 'practice' }, { replace: true });
  const tabs = [
    { value: 'learn', label: 'Curriculum', icon: BookOpen }, { value: 'practice', label: 'Practice', icon: Dumbbell },
    { value: 'playbooks', label: 'Playbooks', icon: BookMarked }, { value: 'research', label: 'Research', icon: Microscope },
    ...(isAdmin ? [{ value: 'manage', label: 'Manage', icon: Settings2 }] : []),
  ];
  return (
    <div className="space-y-4">
      <PageHeader icon={GraduationCap} eyebrow="Learn" title="Trading University" subtitle="Structured curriculum, deliberate practice, battle-tested playbooks" tone="blue" />
      <Tabs value={tab} onChange={setTab} tabs={tabs} />
      <div key={tab} className="animate-fadeUp space-y-4">
        {tab === 'learn' && <><GoalCard /><NSELearningHub tracks="all" /></>}
        {tab === 'practice' && <PracticeSection drill={DRILLS.some((d) => d.value === drill) ? drill : ''} setDrill={setDrill} />}

        {tab === 'playbooks' && <PlaybookSection />}
        {tab === 'research' && <ResearchSection />}
        {tab === 'manage' && isAdmin && <ManageSection />}
      </div>
    </div>
  );
}
