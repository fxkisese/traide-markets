import { useMemo, useState } from 'react';
import { LifeBuoy, Search, PlayCircle, CheckCircle2, RotateCcw, Sparkles, ShieldCheck } from 'lucide-react';
import { Card, PageHeader, Button, Input, Badge, Progress, Empty } from '../components/ui';
import { useGuide } from '../guide/GuideProvider';
import { STAGES, TOURS } from '../guide/tours';
import { cn } from '../lib/utils';

const text = (t) => [t.title, t.what, t.why, ...(t.how || []), ...(t.tips || []), ...(t.mistakes || [])].join(' ').toLowerCase();

function List({ label, items, ordered }) {
  if (!items?.length) return null;
  const L = ordered ? 'ol' : 'ul';
  return (
    <div>
      <p className="mb-1 text-xs font-semibold text-slate-200">{label}</p>
      <L className={cn('space-y-1 pl-5 text-[13px] leading-relaxed text-slate-400', ordered ? 'list-decimal' : 'list-disc')}>
        {items.map((x, i) => <li key={i}>{x}</li>)}
      </L>
    </div>
  );
}

function FeatureCard({ t, done, onShow }) {
  return (
    <Card id={t.id} className="flex flex-col p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="flex flex-wrap items-center gap-2 text-[15px] font-semibold text-slate-50">
            {t.title}
            {done && <span className="inline-flex items-center gap-1 text-2xs font-medium text-emerald-400"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />Done</span>}
          </h3>
          <p className="mt-1 text-[13px] leading-relaxed text-slate-300">{t.what}</p>
          <p className="mt-1 text-[13px] leading-relaxed text-slate-500">{t.why}</p>
        </div>
      </div>
      {t.ai && <div className="mt-2"><Badge tone="slate"><Sparkles className="h-2.5 w-2.5" aria-hidden="true" />Uses AI, with a simpler fallback</Badge></div>}
      <details className="group mt-3">
        <summary className="cursor-pointer select-none text-xs font-medium text-slate-300 hover:text-slate-100">How to, tips and common mistakes</summary>
        <div className="mt-3 space-y-3">
          <List label="How to do it" items={t.how} ordered />
          <List label="Tips" items={t.tips} />
          <List label="Common mistakes" items={t.mistakes} />
        </div>
      </details>
      <div className="mt-4 flex items-center gap-2 pt-1">
        <Button size="sm" variant={done ? 'secondary' : 'primary'} icon={PlayCircle} onClick={onShow} aria-label={`Show me: ${t.title}`}>
          {done ? 'Show me again' : 'Show me'}
        </Button>
        <span className="text-2xs text-slate-500">{t.steps.length} steps</span>
      </div>
    </Card>
  );
}

export default function Guide() {
  const guide = useGuide();
  const [q, setQ] = useState('');
  const completed = guide?.completed ?? new Set();
  const query = q.trim().toLowerCase();
  const matches = useMemo(() => (query ? TOURS.filter((t) => text(t).includes(query)) : TOURS), [query]);
  const doneCount = TOURS.filter((t) => completed.has(t.id)).length;

  return (
    <div className="space-y-5">
      <PageHeader icon={LifeBuoy} eyebrow="Learn" title="Help Center" tone="blue"
        subtitle="A short guided tour for every feature, in the order we suggest learning them." />

      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-100">{doneCount} of {TOURS.length} tours done</p>
            <Progress value={doneCount} max={TOURS.length} tone="emerald" className="mt-2 max-w-md" label="Tours completed" />
            <p className="mt-2 flex items-start gap-1.5 text-xs text-slate-500">
              <ShieldCheck className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Tours are practice. Nothing you type or tap during a tour is saved, and no trade is ever placed.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative sm:w-72">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" aria-hidden="true" />
              <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search help, e.g. stop loss, alerts" aria-label="Search the Help Center" className="h-10 pl-8" />
            </div>
            <Button icon={RotateCcw} onClick={() => guide?.start('welcome')}>Welcome tour</Button>
          </div>
        </div>
      </Card>

      {matches.length === 0 && (
        <Card><Empty icon={Search} title={`Nothing matches “${q.trim()}”`} body="Try a simpler word, like “journal”, “risk” or “NSE”." /></Card>
      )}

      {STAGES.map((s) => {
        const list = matches.filter((t) => t.stage === s.id);
        if (!list.length) return null;
        const n = list.filter((t) => completed.has(t.id)).length;
        return (
          <section key={s.id} aria-labelledby={`stage-${s.id}`} className="space-y-3">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 id={`stage-${s.id}`} className="text-base font-semibold text-slate-50">{s.id}. {s.title}</h2>
              <p className="text-xs text-slate-500">{s.blurb}</p>
              {!query && <span className="num ml-auto text-2xs text-slate-500">{n}/{list.length} done</span>}
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {list.map((t) => <FeatureCard key={t.id} t={t} done={completed.has(t.id)} onShow={() => guide?.start(t.id)} />)}
            </div>
          </section>
        );
      })}

      <p className="pb-2 text-center text-2xs text-slate-500">
        Traide Markets is an educational tool, not investment advice. <a className="underline underline-offset-2 hover:text-slate-300" href="/privacy">Privacy</a> · <a className="underline underline-offset-2 hover:text-slate-300" href="/terms">Terms</a>
      </p>
    </div>
  );
}
