import { useId, useMemo, useState } from 'react';
import { CheckCircle2, PlayCircle, Lock, ChevronRight, Pin, Pencil, Trophy, Clock } from 'lucide-react';
import { Card, Badge, Button, Progress, Input, Select, Field, Segmented } from '../ui';
import { useEntityList, useEntityMutations } from '../../lib/hooks';
import { useAuth } from '../../lib/AuthContext';
import { useCurriculum } from './useCurriculum';
import LessonViewer from './LessonViewer';
import { liveStreak, pickUpNext, UP_NEXT_REASON } from './learningPath';
import { cn } from '../../lib/utils';

/*
 * The curriculum, organised around one question: "what should I do next?"
 *   1. An overview card names the next lesson and shows overall progress. XP and the streak sit
 *      there as quiet text: they acknowledge effort without competing with the lessons.
 *   2. Tracks are collapsible sections. Only the track with the next lesson starts open, so a
 *      learner sees one short list rather than every lesson in the curriculum at once.
 *   3. Learners can pin tracks (pinned tracks come first and drive the recommendation) and filter
 *      by progress. Both are optional: the default view works with no setup.
 */

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'In progress' },
  { value: 'new', label: 'Not started' },
  { value: 'done', label: 'Completed' },
];

function GoalEditor({ profile, onDone }) {
  const { update } = useEntityMutations('LearningProfile', { successMsg: { update: 'Learning goal saved' } });
  const [goal, setGoal] = useState(profile.goal || '');
  const [difficulty, setDifficulty] = useState(profile.difficulty || 'beginner');
  return (
    <form className="space-y-2.5" onSubmit={(e) => { e.preventDefault(); update.mutate({ id: profile.id, data: { goal: goal.trim(), difficulty } }); onDone(); }}>
      <Field label="Your learning goal"><Input autoFocus value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="e.g. Build a dividend portfolio" /></Field>
      <Field label="Your level" hint="Used to recommend your next lesson.">
        <Select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} options={[{ value: 'beginner', label: 'Beginner' }, { value: 'intermediate', label: 'Intermediate' }, { value: 'advanced', label: 'Advanced' }]} />
      </Field>
      <div className="flex gap-2">
        <Button type="submit" size="sm" variant="primary">Save</Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>Cancel</Button>
      </div>
    </form>
  );
}

function Overview({ eyebrow, upNext, doneCount, total, profile, onOpen }) {
  const [editing, setEditing] = useState(false);
  const streak = liveStreak(profile);
  const xp = profile?.total_xp ?? 0;
  const l = upNext?.lesson;
  return (
    <Card data-tour="uni-overview" className="p-4 sm:p-5">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-stretch">
        <div className="min-w-0 flex-1">
          <p className="label">{eyebrow}</p>
          {l ? (
            <>
              <p className="mt-3 text-2xs font-medium uppercase tracking-wide text-slate-500">Up next · {UP_NEXT_REASON[upNext.reason]}</p>
              <h2 className="mt-1 text-lg font-semibold leading-snug text-slate-50">{l.title}</h2>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                <span>{upNext.track.title}</span><span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" aria-hidden="true" />{l.minutes} min</span><span aria-hidden="true">·</span>
                <span>{l.level}</span>
              </p>
              {l.summary && <p className="mt-2 line-clamp-2 max-w-2xl text-[13px] leading-relaxed text-slate-400">{l.summary}</p>}
              <Button data-tour="uni-start" variant="primary" className="mt-4 w-full sm:w-auto" icon={PlayCircle} onClick={() => onOpen(l.slug)}>
                {upNext.reason === 'resume' ? 'Continue learning' : 'Start lesson'}
              </Button>
            </>
          ) : total > 0 ? (
            <div className="mt-3 flex items-start gap-3">
              <Trophy className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
              <div>
                <h2 className="text-lg font-semibold text-slate-50">You have finished every lesson here</h2>
                <p className="mt-1 text-[13px] text-slate-400">Open any lesson below to review it, or keep your skills sharp in Practice.</p>
              </div>
            </div>
          ) : (
            <p className="mt-3 text-[13px] text-slate-400">No lessons are published yet.</p>
          )}
        </div>

        <div className="border-t border-slate-800 pt-4 lg:w-72 lg:shrink-0 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
          <div className="flex items-baseline justify-between gap-2">
            <p className="label">Overall progress</p>
            <p className="num text-xs text-slate-300">{doneCount} of {total} lessons</p>
          </div>
          <Progress value={doneCount} max={total || 1} className="mt-2" label="Overall curriculum progress" />
          <p className="num mt-2 text-2xs text-slate-500">{xp.toLocaleString()} XP earned · {streak}-day streak</p>
          {profile && (
            <div className="mt-4 border-t border-slate-800 pt-3">
              {editing ? <GoalEditor profile={profile} onDone={() => setEditing(false)} /> : (
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="label">Your goal</p>
                    <p className="mt-0.5 text-xs text-slate-300">{profile.goal || 'No goal set yet'}</p>
                    <p className="mt-0.5 text-2xs capitalize text-slate-500">Level: {profile.difficulty || 'beginner'}</p>
                  </div>
                  <Button size="xs" variant="ghost" icon={Pencil} onClick={() => setEditing(true)} aria-label="Edit learning goal and level">Edit</Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

function LessonRow({ lesson, index, prev, isDone, gated, isAdmin, isNext, score, onOpen }) {
  const locked = gated && !isAdmin;
  const status = isDone ? 'Completed' : locked ? `Locked. Finish "${prev?.title}" first` : isNext ? 'Up next' : 'Not started';
  return (
    <li>
      <button type="button" disabled={locked} onClick={() => onOpen(lesson.slug)}
        aria-label={`Lesson ${index + 1}: ${lesson.title}. ${status}. ${lesson.minutes} minutes, ${lesson.level}.`}
        title={gated && isAdmin ? 'Locked for learners until the previous lesson is complete. As an admin you can open it.' : undefined}
        className={cn('flex min-h-[56px] w-full items-center gap-3 px-4 py-3 text-left transition-colors', locked ? 'cursor-not-allowed' : 'hover:bg-surface-2', isNext && 'bg-surface-2')}>
        <span aria-hidden="true" className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full border text-2xs',
          isDone ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400' : gated ? 'border-slate-800 text-slate-500' : 'border-slate-700 text-slate-200')}>
          {isDone ? <CheckCircle2 className="h-4 w-4" /> : gated ? <Lock className="h-3.5 w-3.5" /> : <span className="num font-semibold">{index + 1}</span>}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className={cn('text-[13px] font-medium', locked ? 'text-slate-400' : 'text-slate-100')}>{lesson.title}</span>
            {isNext && <Badge tone="blue">Up next</Badge>}
          </span>
          {lesson.summary && !locked && <span className="mt-0.5 line-clamp-2 block text-2xs text-slate-400">{lesson.summary}</span>}
          <span className="mt-0.5 block text-2xs text-slate-500">
            {locked ? `Unlocks after "${prev?.title}"` : `${lesson.minutes} min · ${lesson.level}`}
            {isDone && score != null && ` · Quiz ${Math.round(score)}%`}
            {gated && isAdmin && ' · locked for learners'}
          </span>
        </span>
        <span className="hidden shrink-0 text-2xs text-slate-500 sm:inline">{isDone ? 'Review' : `${lesson.xp} XP`}</span>
        {!locked && <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />}
      </button>
    </li>
  );
}

function TrackSection({ track, lessons, done, scores, isAdmin, open, onToggle, pinned, onPin, nextSlug, onOpen }) {
  const id = useId();
  const n = lessons.filter((l) => done.has(l.slug)).length;
  const complete = n === lessons.length;
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center gap-1 pr-2">
        <button type="button" aria-expanded={open} aria-controls={id} onClick={onToggle}
          className="flex min-h-[56px] min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left hover:bg-surface-2">
          <ChevronRight className={cn('h-4 w-4 shrink-0 text-slate-500 transition-transform', open && 'rotate-90')} aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-slate-100">{track.title}</span>
              {complete && <Badge tone="emerald"><CheckCircle2 className="h-2.5 w-2.5" aria-hidden="true" />Complete</Badge>}
            </span>
            {track.description && <span className="mt-0.5 line-clamp-1 block text-2xs text-slate-500">{track.description}</span>}
            <Progress value={n} max={lessons.length} tone={complete ? 'emerald' : 'blue'} height="h-1" className="mt-2 sm:hidden" label={`${track.title} progress`} />
          </span>
          <span className="hidden w-28 shrink-0 sm:block"><Progress value={n} max={lessons.length} tone={complete ? 'emerald' : 'blue'} label={`${track.title} progress`} /></span>
          <span className="num shrink-0 text-xs text-slate-400">{n}/{lessons.length}</span>
        </button>
        {onPin && (
          <button data-tour="uni-pin" type="button" onClick={onPin} aria-pressed={pinned} aria-label={pinned ? `Unpin ${track.title}` : `Pin ${track.title} to the top`}
            title={pinned ? 'Unpin track' : 'Pin to the top'}
            className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-lg transition-colors hover:bg-slate-900', pinned ? 'text-slate-100' : 'text-slate-500 hover:text-slate-200')}>
            <Pin className={cn('h-4 w-4', pinned && 'fill-current')} aria-hidden="true" />
          </button>
        )}
      </div>
      {open && (
        <ol id={id} aria-label={`${track.title} lessons`} className="divide-y divide-slate-800 border-t border-slate-800">
          {lessons.map((l, i) => {
            const isDone = done.has(l.slug);
            // Learners unlock lessons in order; admins can open any lesson to check its content.
            const gated = i > 0 && !done.has(lessons[i - 1].slug) && !isDone;
            return <LessonRow key={l.slug} lesson={l} index={i} prev={lessons[i - 1]} isDone={isDone} gated={gated} isAdmin={isAdmin}
              isNext={l.slug === nextSlug} score={scores[l.slug]} onOpen={onOpen} />;
          })}
        </ol>
      )}
    </Card>
  );
}

/**
 * tracks: the track slugs to show, or 'all'. eyebrow: the overview card's label.
 */
export default function LearningHub({ tracks = 'all', eyebrow = 'Your learning path' }) {
  const { data: progress = [] } = useEntityList('LearningProgress');
  const { data: profiles = [] } = useEntityList('LearningProfile');
  const profMut = useEntityMutations('LearningProfile');
  const { tracks: allTracks, lessons, lessonMap } = useCurriculum();
  const { isAdmin } = useAuth();
  const [openSlug, setOpenSlug] = useState(null);
  const [filter, setFilter] = useState('all');
  const [expanded, setExpanded] = useState(null); // null until the learner toggles: follow "up next"
  const prof = profiles[0];
  const pinned = useMemo(() => new Set(prof?.pinned_tracks || []), [prof?.pinned_tracks]);

  const done = useMemo(() => new Set(progress.filter((p) => p.status === 'completed').map((p) => p.lesson_id)), [progress]);
  const scores = useMemo(() => Object.fromEntries(progress.filter((p) => p.quiz_score != null).map((p) => [p.lesson_id, p.quiz_score])), [progress]);

  // Tracks in display order (pinned first, otherwise curriculum order), each with its lessons.
  const groups = useMemo(() => allTracks
    .filter((t) => tracks === 'all' || tracks.includes(t.slug))
    .map((t, i) => ({ track: t, i, lessons: lessons.filter((l) => l.track === t.slug) }))
    .filter((g) => g.lessons.length)
    .sort((a, b) => (pinned.has(b.track.slug) - pinned.has(a.track.slug)) || a.i - b.i), [allTracks, lessons, tracks, pinned]);

  const upNext = useMemo(() => pickUpNext({ groups, done, progress, lessonMap, difficulty: prof?.difficulty, pinned }), [groups, done, progress, lessonMap, prof?.difficulty, pinned]);
  const total = groups.reduce((s, g) => s + g.lessons.length, 0);
  const doneCount = groups.reduce((s, g) => s + g.lessons.filter((l) => done.has(l.slug)).length, 0);

  const stateOf = (g) => { const n = g.lessons.filter((l) => done.has(l.slug)).length; return n === 0 ? 'new' : n === g.lessons.length ? 'done' : 'active'; };
  const counts = groups.reduce((c, g) => ({ ...c, [stateOf(g)]: c[stateOf(g)] + 1 }), { all: groups.length, active: 0, new: 0, done: 0 });
  const visible = filter === 'all' ? groups : groups.filter((g) => stateOf(g) === filter);

  const openSet = expanded ?? new Set([upNext?.track.slug ?? groups[0]?.track.slug].filter(Boolean));
  const toggle = (slug) => { const s = new Set(openSet); s.has(slug) ? s.delete(slug) : s.add(slug); setExpanded(s); };
  const allOpen = visible.length > 0 && visible.every((g) => openSet.has(g.track.slug));
  const togglePin = prof ? (slug) => {
    const next = pinned.has(slug) ? [...pinned].filter((s) => s !== slug) : [...pinned, slug];
    profMut.update.mutate({ id: prof.id, data: { pinned_tracks: next } });
  } : null;
  const open = openSlug ? lessons.find((l) => l.slug === openSlug) : null;

  return (
    <div className="space-y-4">
      <Overview eyebrow={eyebrow} upNext={upNext} doneCount={doneCount} total={total} profile={prof} onOpen={setOpenSlug} />

      {groups.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="-mx-1 max-w-full overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <Segmented data-tour="uni-filter" ariaLabel="Filter tracks by progress" value={filter} onChange={setFilter}
              options={FILTERS.map((f) => ({ value: f.value, label: `${f.label} (${counts[f.value]})` }))} />
          </div>
          {visible.length > 0 && (
            <Button size="xs" variant="ghost" onClick={() => setExpanded(allOpen ? new Set() : new Set(visible.map((g) => g.track.slug)))}>
              {allOpen ? 'Collapse all' : 'Expand all'}
            </Button>
          )}
        </div>
      )}

      <div data-tour="uni-tracks" className="space-y-3">
        {visible.map((g) => (
          <TrackSection key={g.track.slug} track={g.track} lessons={g.lessons} done={done} scores={scores} isAdmin={isAdmin}
            open={openSet.has(g.track.slug)} onToggle={() => toggle(g.track.slug)}
            pinned={pinned.has(g.track.slug)} onPin={togglePin && (() => togglePin(g.track.slug))}
            nextSlug={upNext?.lesson.slug} onOpen={setOpenSlug} />
        ))}
        {!visible.length && groups.length > 0 && (
          <p className="rounded-xl border border-dashed border-slate-800 px-4 py-8 text-center text-xs text-slate-500">
            No tracks match this filter. <button type="button" className="font-medium text-slate-200 underline underline-offset-2" onClick={() => setFilter('all')}>Show all tracks</button>
          </p>
        )}
      </div>

      <LessonViewer lesson={open} open={!!open} onClose={() => setOpenSlug(null)} />
    </div>
  );
}
