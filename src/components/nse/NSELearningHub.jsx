import { useState } from 'react';
import { GraduationCap, CheckCircle2, PlayCircle, Lock, Flame, Star } from 'lucide-react';
import { Card, CardHeader, Badge, Progress } from '../ui';
import { useEntityList } from '../../lib/hooks';
import { useCurriculum } from '../university/useCurriculum';
import { useAuth } from '../../lib/AuthContext';
import LessonViewer from '../university/LessonViewer';
import { cn } from '../../lib/utils';

/** tracks: the track slugs to show, or 'all'. */
export default function NSELearningHub({ tracks = ['nse', 'fund'] }) {
  const { data: progress = [] } = useEntityList('LearningProgress');
  const { data: profiles = [] } = useEntityList('LearningProfile');
  const { tracks: allTracks, lessons } = useCurriculum();
  const { isAdmin } = useAuth();
  const [openSlug, setOpenSlug] = useState(null);
  const done = new Set(progress.filter((p) => p.status === 'completed').map((p) => p.lesson_id));
  const prof = profiles[0];
  const shown = allTracks.filter((t) => tracks === 'all' || tracks.includes(t.slug));
  const open = openSlug ? lessons.find((l) => l.slug === openSlug) : null;

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden p-5">
        <div className="absolute -right-10 -top-16 h-48 w-48 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-6">
          <div className="flex-1">
            <p className="label">NSE Academy</p>
            <p className="mt-1 text-lg font-semibold text-slate-50">Master the Kenyan market, one lesson at a time</p>
            <p className="mt-1 text-xs text-slate-400">Goal: {prof?.goal ?? 'Set a learning goal in Trading University'}</p>
          </div>
          {[['Total XP', prof?.total_xp ?? 0, Star, 'text-amber-400'], ['Day streak', prof?.streak ?? 0, Flame, 'text-rose-400'], ['Completed', done.size, CheckCircle2, 'text-emerald-400']].map(([l, v, I, c]) => (
            <div key={l} className="text-center"><I className={cn('mx-auto h-5 w-5', c)} /><p className="num mt-1 text-xl font-bold text-slate-50">{v}</p><p className="label !text-xxs">{l}</p></div>
          ))}
        </div>
      </Card>
      {shown.map((t) => {
        const ls = lessons.filter((l) => l.track === t.slug);
        if (!ls.length) return null;
        const n = ls.filter((l) => done.has(l.slug)).length;
        return (
          <Card key={t.slug}>
            <CardHeader label={`${n}/${ls.length} complete`} title={t.title} icon={GraduationCap} iconTone={`text-${t.color}-400`}
              actions={<div className="w-28"><Progress value={n} max={ls.length} tone={t.color} /></div>} />
            <div className="grid gap-px bg-slate-800/50 sm:grid-cols-2">
              {ls.map((l, i) => {
                const isDone = done.has(l.slug);
                // Learners unlock lessons in order; admins can open any lesson to check its content.
                const gated = i > 0 && !done.has(ls[i - 1].slug) && !isDone;
                const locked = gated && !isAdmin;
                return (
                  <button key={l.slug} disabled={locked} onClick={() => setOpenSlug(l.slug)} title={gated && isAdmin ? 'Locked for learners until the previous lesson is complete. As an admin you can open it.' : undefined}
                    className={cn('flex items-center gap-3 bg-surface p-4 text-left transition', locked ? 'cursor-not-allowed opacity-50' : 'hover:bg-surface-2')}>
                    <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-full border', isDone ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400' : gated ? 'border-slate-700 text-slate-500' : 'border-blue-500/40 bg-blue-500/10 text-blue-400')}>
                      {isDone ? <CheckCircle2 className="h-4 w-4" /> : gated ? <Lock className="h-3.5 w-3.5" /> : <PlayCircle className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-medium text-slate-100">{l.title}</p>
                      {l.summary && <p className="line-clamp-2 text-2xs text-slate-400">{l.summary}</p>}
                      <p className="text-2xs text-slate-500">{l.minutes} min · {l.level}{gated && isAdmin ? ' · locked for learners' : ''}</p>
                    </div>
                    <Badge tone={isDone ? 'emerald' : 'slate'}>+{l.xp} XP</Badge>
                  </button>
                );
              })}
            </div>
          </Card>
        );
      })}
      <LessonViewer lesson={open} open={!!open} onClose={() => setOpenSlug(null)} />
    </div>
  );
}
