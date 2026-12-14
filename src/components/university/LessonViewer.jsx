import { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, XCircle, Award, ChevronRight, Clock, Sparkles } from 'lucide-react';
import { Dialog, Button, Badge, Progress } from '../ui';
import { base44 } from '../../api/base44Client';
import { useEntityList, useEntityMutations } from '../../lib/hooks';
import { useToast } from '../ui/toast';
import { cn } from '../../lib/utils';

export default function LessonViewer({ lesson, open, onClose }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [explain, setExplain] = useState({});
  const { data: progress = [] } = useEntityList('LearningProgress');
  const { data: profiles = [] } = useEntityList('LearningProfile');
  const { create, update } = useEntityMutations('LearningProgress');
  const prof = useEntityMutations('LearningProfile');
  const toast = useToast();
  useEffect(() => { if (open) { setStep(0); setAnswers({}); setExplain({}); } }, [open, lesson?.id]);
  if (!lesson) return null;

  const total = lesson.sections.length + 1;
  const inQuiz = step >= lesson.sections.length;
  const done = Object.keys(answers).length === lesson.quiz.length;
  const correct = lesson.quiz.filter((q, i) => answers[i] === q.answer).length;
  const score = Math.round((correct / lesson.quiz.length) * 100);
  const existing = progress.find((p) => p.lesson_id === lesson.id);

  const answer = async (qi, oi) => {
    if (answers[qi] != null) return;
    setAnswers((a) => ({ ...a, [qi]: oi }));
    const q = lesson.quiz[qi];
    const res = await base44.integrations.Core.InvokeLLM({ task: 'quiz_explain', context: { correct: oi === q.answer, answer: q.options[q.answer], explanation: q.explanation } });
    setExplain((e) => ({ ...e, [qi]: res.explanation }));
  };

  const complete = () => {
    const data = { lesson_id: lesson.id, track: lesson.track, status: 'completed', xp: lesson.xp, quiz_score: score };
    if (existing) update.mutate({ id: existing.id, data });
    else {
      create.mutate(data);
      const p = profiles[0];
      if (p) prof.update.mutate({ id: p.id, data: { total_xp: (p.total_xp || 0) + lesson.xp, streak: (p.streak || 0) + 1 } });
    }
    toast({ title: `Lesson complete · +${lesson.xp} XP`, description: `Quiz score ${score}%`, tone: 'emerald' });
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} size="lg" icon={BookOpen} title={lesson.title}
      subtitle={<span className="flex items-center gap-2"><Clock className="h-3 w-3" />{lesson.minutes} min · {lesson.level} · {lesson.xp} XP</span>}
      footer={
        <>
          <span className="mr-auto text-2xs text-slate-500">Step {Math.min(step + 1, total)} of {total}</span>
          {step > 0 && <Button variant="ghost" onClick={() => setStep((s) => s - 1)}>Back</Button>}
          {!inQuiz ? <Button variant="primary" onClick={() => setStep((s) => s + 1)}>Continue <ChevronRight className="h-3.5 w-3.5" /></Button>
            : <Button variant="success" disabled={!done} onClick={complete} icon={Award}>Complete lesson</Button>}
        </>
      }>
      <Progress value={step + 1} max={total} className="mb-5" />
      {!inQuiz ? (
        <div key={step} className="animate-fadeUp">
          <p className="label mb-2">Section {step + 1}</p>
          <h3 className="text-lg font-semibold text-slate-50">{lesson.sections[step].h}</h3>
          <p className="mt-3 text-[14px] leading-7 text-slate-300">{lesson.sections[step].body}</p>
        </div>
      ) : (
        <div className="animate-fadeUp space-y-5">
          <div className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-purple-400" /><p className="text-sm font-semibold text-slate-50">Knowledge check</p>{done && <Badge tone={score >= 70 ? 'emerald' : 'amber'} className="ml-auto">{score}%</Badge>}</div>
          {lesson.quiz.map((q, qi) => (
            <div key={qi} className="rounded-xl border border-slate-800 bg-slate-950/40 p-4">
              <p className="text-[13px] font-medium text-slate-100">{qi + 1}. {q.q}</p>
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
