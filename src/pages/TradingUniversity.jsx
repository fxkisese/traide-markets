import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ComposedChart, Line, XAxis, YAxis, ResponsiveContainer, ReferenceArea, CartesianGrid } from 'recharts';
import { GraduationCap, BookOpen, Dumbbell, BookMarked, Microscope, ArrowUp, ArrowDown, RotateCcw, ExternalLink, Trophy, Plus, ShieldCheck, Settings2 } from 'lucide-react';
import { Card, CardHeader, PageHeader, Tabs, Badge, Button, Input, Select, Field } from '../components/ui';
import NSELearningHub from '../components/nse/NSELearningHub';
import ManageSection from '../components/university/admin/ManageSection';
import { PLAYBOOKS } from '../components/university/curriculum';
import { DRILLS } from '../lib/lessonSchema';
import { generateHistory } from '../components/market/priceEngine';
import { NSE_STOCKS } from '../components/nse/nseData';
import { useEntityList, useEntityMutations } from '../lib/hooks';
import { useAuth } from '../lib/AuthContext';
import { cn } from '../lib/utils';

function PracticeSection() {
  const [round, setRound] = useState(() => newRound());
  const [guess, setGuess] = useState(null);
  const [score, setScore] = useState({ right: 0, total: 0 });
  function newRound() {
    const s = NSE_STOCKS[Math.floor(Math.random() * NSE_STOCKS.length)];
    const hist = generateHistory(s.ticker);
    const end = 60 + Math.floor(Math.random() * (hist.length - 80));
    return { ticker: s.ticker, name: s.name, data: hist.slice(end - 60, end + 10).map((c, i) => ({ i, close: c.close })), split: 59 };
  }
  const { data, split } = round;
  const outcome = data.at(-1).close > data[split].close ? 'up' : 'down';
  const shown = guess ? data : data.slice(0, split + 1);
  const pick = (g) => { setGuess(g); setScore((s) => ({ right: s.right + (g === outcome ? 1 : 0), total: s.total + 1 })); };
  const move = ((data.at(-1).close - data[split].close) / data[split].close) * 100;
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
      <Card>
        <CardHeader label="Price-action drill" title={guess ? `${round.ticker} · ${round.name}` : 'Mystery NSE stock'} icon={Dumbbell} iconTone="text-amber-400" actions={<Badge tone="slate">60 days shown → predict next 10</Badge>} />
        <div className="h-[340px] p-4">
          <ResponsiveContainer>
            <ComposedChart data={shown}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="i" hide domain={[0, 69]} type="number" />
              <YAxis domain={['auto', 'auto']} orientation="right" tickLine={false} axisLine={false} width={50} />
              {guess && <ReferenceArea x1={split} x2={69} fill={outcome === 'up' ? '#10b981' : '#f43f5e'} fillOpacity={0.08} />}
              <Line dataKey="close" stroke="#60a5fa" strokeWidth={2} dot={false} isAnimationActive={!!guess} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-slate-800/70 p-4">
          {!guess ? (
            <>
              <p className="text-xs text-slate-400">Where does price go over the next 10 sessions?</p>
              <div className="ml-auto flex gap-2">
                <Button variant="success" icon={ArrowUp} onClick={() => pick('up')}>Higher</Button>
                <Button variant="danger" icon={ArrowDown} onClick={() => pick('down')}>Lower</Button>
              </div>
            </>
          ) : (
            <>
              <Badge tone={guess === outcome ? 'emerald' : 'rose'}>{guess === outcome ? 'Correct' : 'Missed'}</Badge>
              <p className="text-xs text-slate-300">{round.ticker} moved <span className={cn('num font-semibold', move >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{move >= 0 ? '+' : ''}{move.toFixed(2)}%</span>. What did the structure tell you?</p>
              <Button className="ml-auto" variant="primary" icon={RotateCcw} onClick={() => { setRound(newRound()); setGuess(null); }}>Next chart</Button>
            </>
          )}
        </div>
      </Card>
      <Card className="p-5 text-center">
        <Trophy className="mx-auto h-8 w-8 text-amber-400" />
        <p className="label mt-3">Session accuracy</p>
        <p className="num mt-1 text-4xl font-bold text-slate-50">{score.total ? Math.round((score.right / score.total) * 100) : 0}%</p>
        <p className="num mt-1 text-xs text-slate-500">{score.right} / {score.total} correct</p>
        <p className="mt-5 text-left text-xs leading-relaxed text-slate-400">Random guessing scores ~50%. Above 60% over 30+ charts suggests you read structure well. Focus on trend, higher lows, and where price sits relative to recent ranges.</p>
      </Card>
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
        {tab === 'practice' && <>
          {drill && (
            <Card className="border-purple-500/30 p-4 text-xs text-slate-300">
              The <span className="font-semibold text-slate-100">{DRILLS.find((d) => d.value === drill)?.label || drill}</span> drill is coming soon. Until then, practise reading structure on the chart below.
            </Card>
          )}
          <PracticeSection />
        </>}
        {tab === 'playbooks' && <PlaybookSection />}
        {tab === 'research' && <ResearchSection />}
        {tab === 'manage' && isAdmin && <ManageSection />}
      </div>
    </div>
  );
}
