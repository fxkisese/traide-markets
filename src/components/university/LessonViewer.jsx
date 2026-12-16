import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, CheckCircle2, XCircle, Award, ChevronRight, Clock, Sparkles, Eye } from 'lucide-react';
import { Dialog, Button, Badge, Progress } from '../ui';
import { base44 } from '../../api/base44Client';
import { useEntityList, useEntityMutations } from '../../lib/hooks';
import { useToast } from '../ui/toast';
import { cn } from '../../lib/utils';
import LessonBlocks from './blocks';

/**
 * Plays a lesson: one section per step (its blocks in order), then the quiz.
 * Progress is keyed by the lesson's slug (the old ids, nse-1, risk-2...), so existing
 * learning_progress rows keep matching. preview: an admin previewing an unsaved lesson;
 * nothing is saved and "apply" buttons do not navigate.
 */
export default function LessonViewer({ lesson, open, onClose, preview = false }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [explain, setExplain] = useState({});
  const { data: progress = [] } = useEntityList('LearningProgress', { enabled: !preview });
  const { data: profiles = [] } = useEntityList('LearningProfile', { enabled: !preview });
  const { create, update } = useEntityMutations('LearningProgress');
  const prof = useEntityMutations('LearningProfile');
  const toast = useToast();
  const navigate = useNavigate();
  const key = lesson?.slug ?? lesson?.id;
  useEffect(() => { if (open) { setStep(0); setAnswers({}); setExplain({}); } }, [open, key]);
  if (!lesson) return null;

  const sections = lesson.sections || [];
  const quiz = lesson.quiz || [];
  const total = sections.length + 1;
  const inQuiz = step >= sections.length;
  const done = Object.keys(answers).length === quiz.length;
  const correct = quiz.filter((q, i) => answers[i] === q.answer).length;
  const score = quiz.length ? Math.round((correct / quiz.length) * 100) : 100;
  const existing = progress.find((p) => p.lesson_id === key);
  const section = sections[step];

  const answer = async (qi, oi) => {
    if (answers[qi] != null) return;
    setAnswers((a) => ({ ...a, [qi]: oi }));
    const q = quiz[qi];
    const res = await base44.integrations.Core.InvokeLLM({ task: 'quiz_explain', context: { correct: oi === q.answer, answer: q.options[q.answer], explanation: q.explanation } });
    setExplain((e) => ({ ...e, [qi]: res.explanation }));
  };

  const complete = () => {
    if (preview) { toast({ title: 'Preview finished', description: `Quiz score ${score}%. Nothing was saved.`, tone: 'slate' }); onClose(); return; }
    const data = { lesson_id: key, track: lesson.track, status: 'completed', xp: lesson.xp, quiz_score: score };
    if (existing) update.mutate({ id: existing.id, data });
    else {
      create.mutate(data);
      const p = profiles[0];
      if (p) prof.update.mutate({ id: p.id, data: { total_xp: (p.total_xp || 0) + lesson.xp, streak: (p.streak || 0) + 1 } });
    }
    toast({ title: `Lesson complete · +${lesson.xp} XP`, description: `Quiz score ${score}%`, tone: 'emerald' });
    onClose();
  };

  const go = preview ? undefined : (href) => { onClose(); navigate(href); };

  return (
    <Dialog open={open} onClose={onClose} size="lg" icon={preview ? Eye : BookOpen} title={lesson.title || 'Untitled lesson'}
      subtitle={<span className="flex items-center gap-2"><Clock className="h-3 w-3" />{lesson.minutes} min · {lesson.level} · {lesson.xp} XP{preview && <Badge tone="amber">Preview</Badge>}</span>}
      footer={
        <>
          <span className="mr-auto text-2xs text-slate-500">Step {Math.min(step + 1, total)} of {total}</span>
          {step > 0 && <Button variant="ghost" onClick={() => setStep((s) => s - 1)}>Back</Button>}
          {!inQuiz ? <Button variant="primary" onClick={() => setStep((s) => s + 1)}>Continue <ChevronRight className="h-3.5 w-3.5" /></Button>
            : <Button variant="success" disabled={!done} onClick={complete} icon={Award}>{preview ? 'Finish preview' : 'Complete lesson'}</Button>}
        </>
      }>
      <Progress value={step + 1} max={total} className="mb-5" />
      {!inQuiz ? (
        <div key={step} className="animate-fadeUp">
          <p className="label mb-2">Section {step + 1}</p>
          <h3 className="mb-4 text-lg font-semibold text-slate-50">{section.h}</h3>
          <LessonBlocks blocks={section.blocks} onGo={go} />
        </div>
      ) : (
        <div className="animate-fadeUp space-y-5">
          <div className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-purple-400" /><p className="text-sm font-semibold text-slate-50">Knowledge check</p>{done && quiz.length > 0 && <Badge tone={score >= 70 ? 'emerald' : 'amber'} className="ml-auto">{score}%</Badge>}</div>
          {!quiz.length && <p className="text-xs text-slate-500">This lesson has no quiz yet.</p>}
          {quiz.map((q, qi) => (
            <div key={qi} className="rounded-xl border border-slate-800 bg-slate-950/40 p-4">
              <p className="text-[13px] font-medium text-slate-100">{qi + 1}. {q.q}</p>
              {q.image && <img src={q.image} alt="" loading="lazy" className="mt-3 max-h-64 rounded-lg border border-slate-800" />}
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {q.options.map((o, oi) => {
                  const picked = answers[qi] === oi, answered = answers[qi] != null, right = oi === q.answer;
                  return (
                    <button key={oi} onClick={() => answer(qi, oi)} disabled={answered}
                      className={cn('flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition',
                        !answered && 'border-slate-800 text-slate-300 hover:border-blue-500/50 hover:bg-blue-500/5',
                        answered && right && 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200',
                        answered && picked && !right && 'border-rose-500/40 bg-rose-500/10 text-rose-200',
                        answered && !picked && !right && 'border-slate-800 text-slate-500')}>
                      {answered && right && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
                      {answered && picked && !right && <XCircle className="h-3.5 w-3.5 shrink-0" />}
                      {o}
                    </button>
                  );
                })}
              </div>
              {answers[qi] != null && (
                <p className="mt-3 rounded-lg border border-purple-500/20 bg-purple-500/5 p-2.5 text-xs text-purple-100">
                  {explain[qi] ?? <span className="animate-pulse text-purple-300">Coach is explaining…</span>}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </Dialog>
  );
}
