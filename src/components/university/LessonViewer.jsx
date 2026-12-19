import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, CheckCircle2, XCircle, Award, ChevronRight, ChevronLeft, Clock, Sparkles, Eye, RotateCcw } from 'lucide-react';
import { Dialog, Button, Badge, Progress } from '../ui';
import { base44 } from '../../api/base44Client';
import { useEntityList, useEntityMutations } from '../../lib/hooks';
import { useToast } from '../ui/toast';
import { cn } from '../../lib/utils';
import LessonBlocks from './blocks';
import { dayKey, nextStreak } from './learningPath';

const PASS = 70;

/** The lesson's steps as a row of labelled segments: where you are, and a way back to what you've read. */
function StepNav({ labels, step, reached, onPick }) {
  return (
    <nav data-tour="lesson-steps" aria-label="Lesson sections" className="mb-5">
      <ol className="flex gap-1">
        {labels.map((label, i) => {
          const here = i === step, can = i <= reached;
          return (
            <li key={i} className="min-w-0 flex-1">
              <button type="button" disabled={!can} onClick={() => onPick(i)} aria-current={here ? 'step' : undefined}
                aria-label={`Step ${i + 1} of ${labels.length}: ${label}${i < reached && !here ? ' (visited)' : ''}`} title={label}
                className="group block w-full py-1.5 disabled:cursor-default">
                <span className={cn('block h-1.5 rounded-full transition-colors', here ? 'bg-primary' : i < reached || i < step ? 'bg-slate-500' : 'bg-slate-800', can && !here && 'group-hover:bg-slate-400')} />
              </button>
            </li>
          );
        })}
      </ol>
      <p className="mt-1 text-2xs text-slate-500">Step {step + 1} of {labels.length}: <span className="text-slate-300">{labels[step]}</span></p>
    </nav>
  );
}

/**
 * Plays a lesson: one section per step (its blocks in order), then the quiz.
 * Progress is keyed by the lesson's slug (the old ids, nse-1, risk-2...), so existing
 * learning_progress rows keep matching. preview: an admin previewing an unsaved lesson;
 * nothing is saved and "apply" buttons do not navigate.
 */
export default function LessonViewer({ lesson, open, onClose, preview = false }) {
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(0);
  const [answers, setAnswers] = useState({});
  const [explain, setExplain] = useState({});
  const { data: progress = [] } = useEntityList('LearningProgress', { enabled: !preview });
  const { data: profiles = [] } = useEntityList('LearningProfile', { enabled: !preview });
  const { create, update } = useEntityMutations('LearningProgress');
  const prof = useEntityMutations('LearningProfile');
  const toast = useToast();
  const navigate = useNavigate();
  const heading = useRef(null);
  const attempt = useRef(0);
  const key = lesson?.slug ?? lesson?.id;
  useEffect(() => { if (open) { attempt.current += 1; setStep(0); setReached(0); setAnswers({}); setExplain({}); } }, [open, key]);
  if (!lesson) return null;

  const sections = lesson.sections || [];
  const quiz = lesson.quiz || [];
  const total = sections.length + 1;
  const inQuiz = step >= sections.length;
  const done = Object.keys(answers).length === quiz.length;
  const correct = quiz.filter((q, i) => answers[i] === q.answer).length;
  const score = quiz.length ? Math.round((correct / quiz.length) * 100) : 100;
  const existing = progress.find((p) => p.lesson_id === key);
  const wasDone = existing?.status === 'completed';
  const section = sections[step];
  const labels = [...sections.map((s, i) => s.h || `Section ${i + 1}`), 'Knowledge check'];

  // Moving between steps puts focus on the new heading, so screen readers announce it and
  // keyboard users continue from the top of the new content.
  const goTo = (i) => {
    const n = Math.max(0, Math.min(total - 1, i));
    setStep(n); setReached((r) => Math.max(r, n));
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: false }));
  };

  const answer = async (qi, oi) => {
    if (answers[qi] != null) return;
    setAnswers((a) => ({ ...a, [qi]: oi }));
    const q = quiz[qi];
    const at = attempt.current;
    let text = q.explanation;
    try {
      const res = await base44.integrations.Core.InvokeLLM({ task: 'quiz_explain', context: { correct: oi === q.answer, answer: q.options[q.answer], explanation: q.explanation } });
      text = res?.explanation || q.explanation;
    } catch { /* fall back to the lesson's own explanation */ }
    // A retake started while this was loading: this explanation belongs to the old answer.
    if (at === attempt.current) setExplain((e) => ({ ...e, [qi]: text }));
  };
  const retake = () => { attempt.current += 1; setAnswers({}); setExplain({}); goTo(0); };

  const complete = () => {
    if (preview) { toast({ title: 'Preview finished', description: `Quiz score ${score}%. Nothing was saved.`, tone: 'slate' }); onClose(); return; }
    // Keep the best quiz score, so reviewing a lesson never lowers it.
    const best = Math.max(score, existing?.quiz_score ?? 0);
    const data = { lesson_id: key, track: lesson.track, status: 'completed', xp: lesson.xp, quiz_score: best };
    if (existing) update.mutate({ id: existing.id, data });
    else create.mutate(data);
    // XP is earned once per lesson; any lesson finished today (a review included) keeps the day streak going.
    const p = profiles[0];
    if (p) {
      const patch = { streak: nextStreak(p), last_active: dayKey() };
      if (!wasDone) patch.total_xp = (p.total_xp || 0) + (lesson.xp || 0);
      prof.update.mutate({ id: p.id, data: patch });
    }
    toast(wasDone
      ? { title: 'Lesson reviewed', description: `Quiz score ${score}%`, tone: 'emerald' }
      : { title: `Lesson complete · +${lesson.xp} XP`, description: `Quiz score ${score}%`, tone: 'emerald' });
    onClose();
  };

  const go = preview ? undefined : (href) => { onClose(); navigate(href); };

  return (
    <Dialog open={open} onClose={onClose} size="lg" icon={preview ? Eye : BookOpen} title={lesson.title || 'Untitled lesson'}
      subtitle={<span className="flex flex-wrap items-center gap-2"><Clock className="h-3 w-3" aria-hidden="true" />{lesson.minutes} min · {lesson.level} · {lesson.xp} XP
        {preview && <Badge tone="amber">Preview</Badge>}
        {!preview && wasDone && <Badge tone="emerald">Completed{existing.quiz_score != null ? ` · best ${Math.round(existing.quiz_score)}%` : ''}</Badge>}</span>}
      footer={
        <>
          {step > 0 && <Button variant="ghost" icon={ChevronLeft} onClick={() => goTo(step - 1)}>Back</Button>}
          <span className="mr-auto" />
          {!inQuiz ? <Button data-tour="lesson-continue" variant="primary" onClick={() => goTo(step + 1)}>{step + 1 === sections.length ? 'Go to quiz' : 'Continue'} <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" /></Button>
            : <Button data-tour="lesson-complete" variant="success" disabled={!done} onClick={complete} icon={Award}>{preview ? 'Finish preview' : wasDone ? 'Finish review' : 'Complete lesson'}</Button>}
        </>
      }>
      {total > 1 ? <StepNav labels={labels} step={step} reached={reached} onPick={goTo} /> : <Progress value={1} max={1} className="mb-5" label="Lesson progress" />}
      {!inQuiz ? (
        <div key={step} className="animate-fadeUp">
          <h3 ref={heading} tabIndex={-1} className="mb-4 text-lg font-semibold text-slate-50 outline-none">{section.h}</h3>
          <LessonBlocks blocks={section.blocks} onGo={go} />
        </div>
      ) : (
        <div className="animate-fadeUp space-y-5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-purple-400" aria-hidden="true" />
            <h3 ref={heading} tabIndex={-1} className="text-sm font-semibold text-slate-50 outline-none">Knowledge check</h3>
            {quiz.length > 0 && <span className="ml-auto text-2xs text-slate-500">{Object.keys(answers).length} of {quiz.length} answered</span>}
          </div>
          {!quiz.length && <p className="text-xs text-slate-500">This lesson has no quiz yet.</p>}
          {quiz.map((q, qi) => {
            const answered = answers[qi] != null;
            return (
              <fieldset key={qi} className="rounded-xl border border-slate-800 bg-slate-950/40 p-4">
                <legend className="sr-only">Question {qi + 1} of {quiz.length}</legend>
                <p className="text-[13px] font-medium text-slate-100">{qi + 1}. {q.q}</p>
                {q.image && <img src={q.image} alt={`Illustration for question ${qi + 1}`} loading="lazy" className="mt-3 max-h-64 rounded-lg border border-slate-800" />}
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {q.options.map((o, oi) => {
                    const picked = answers[qi] === oi, right = oi === q.answer;
                    return (
                      <button key={oi} type="button" onClick={() => answer(qi, oi)} disabled={answered} aria-pressed={picked}
                        className={cn('flex min-h-[40px] items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition',
                          !answered && 'border-slate-800 text-slate-300 hover:border-blue-500/50 hover:bg-blue-500/5',
                          answered && right && 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200',
                          answered && picked && !right && 'border-rose-500/40 bg-rose-500/10 text-rose-200',
                          answered && !picked && !right && 'border-slate-800 text-slate-500')}>
                        {answered && right && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                        {answered && picked && !right && <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                        {o}
                        {answered && right && <span className="sr-only"> (correct answer)</span>}
                        {answered && picked && !right && <span className="sr-only"> (your answer, incorrect)</span>}
                      </button>
                    );
                  })}
                </div>
                <div aria-live="polite">
                  {answered && (
                    <p className="mt-3 rounded-lg border border-purple-500/20 bg-purple-500/5 p-2.5 text-xs text-purple-100">
                      <span className="font-semibold">{answers[qi] === q.answer ? 'Correct. ' : 'Not quite. '}</span>
                      {explain[qi] ?? <span className="animate-pulse text-purple-300">Coach is explaining…</span>}
                    </p>
                  )}
                </div>
              </fieldset>
            );
          })}
          {done && quiz.length > 0 && (
            <div role="status" className={cn('flex flex-wrap items-center gap-3 rounded-xl border p-4', score >= PASS ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-amber-500/30 bg-amber-500/5')}>
              <Badge tone={score >= PASS ? 'emerald' : 'amber'}>{score}%</Badge>
              <p className="min-w-0 flex-1 text-xs text-slate-300">
                You got {correct} of {quiz.length} right. {score >= PASS ? 'Nice work. Finish the lesson to save your progress.' : 'Re-read the sections and try the quiz again, or finish now and come back later.'}
              </p>
              {score < PASS && <Button size="sm" variant="secondary" icon={RotateCcw} onClick={retake}>Review and retake</Button>}
            </div>
          )}
        </div>
      )}
    </Dialog>
  );
}
