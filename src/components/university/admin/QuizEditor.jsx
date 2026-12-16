import { ArrowUp, ArrowDown, Trash2, Plus } from 'lucide-react';
import { Button, Input, Textarea, Field, Select } from '../../ui';
import { SOURCE_KINDS, youtubeId } from '../../../lib/lessonSchema';
import { move } from './BlockEditor';
import { cn } from '../../../lib/utils';

export function QuizEditor({ quiz, onChange }) {
  const setQ = (i, q) => onChange(quiz.map((x, j) => (j === i ? q : x)));
  return (
    <div className="space-y-3">
      {quiz.map((q, i) => (
        <div key={i} className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/30 p-3">
          <div className="flex items-center gap-1">
            <p className="mr-auto text-xs font-semibold text-slate-300">Question {i + 1}</p>
            <Button variant="ghost" size="icon" disabled={i === 0} onClick={() => onChange(move(quiz, i, -1))} aria-label="Move question up"><ArrowUp className="h-4 w-4" /></Button>
            <Button variant="ghost" size="icon" disabled={i === quiz.length - 1} onClick={() => onChange(move(quiz, i, 1))} aria-label="Move question down"><ArrowDown className="h-4 w-4" /></Button>
            <Button variant="ghost" size="icon" onClick={() => onChange(quiz.filter((_, j) => j !== i))} aria-label="Delete question"><Trash2 className="h-4 w-4" /></Button>
          </div>
          <Field label="Question"><Textarea rows={2} value={q.q} onChange={(e) => setQ(i, { ...q, q: e.target.value })} /></Field>
          <p className="label">Options (tap the circle to mark the correct one)</p>
          {q.options.map((o, oi) => (
            <div key={oi} className="flex items-center gap-2">
              <button type="button" onClick={() => setQ(i, { ...q, answer: oi })} aria-label={`Mark option ${oi + 1} correct`}
                className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full border text-xs font-semibold', q.answer === oi ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300' : 'border-slate-700 text-slate-500')}>
                {String.fromCharCode(65 + oi)}
              </button>
              <Input value={o} onChange={(e) => setQ(i, { ...q, options: q.options.map((x, j) => (j === oi ? e.target.value : x)) })} />
              <Button variant="ghost" size="icon" disabled={q.options.length <= 2} aria-label="Remove option"
                onClick={() => setQ(i, { ...q, options: q.options.filter((_, j) => j !== oi), answer: q.answer === oi ? 0 : q.answer > oi ? q.answer - 1 : q.answer })}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
          {q.options.length < 5 && <Button size="xs" icon={Plus} onClick={() => setQ(i, { ...q, options: [...q.options, ''] })}>Option</Button>}
          <Field label="Explanation (shown after answering)"><Textarea rows={2} value={q.explanation || ''} onChange={(e) => setQ(i, { ...q, explanation: e.target.value })} /></Field>
          <Field label="Image URL (optional)"><Input value={q.image || ''} placeholder="https://…" onChange={(e) => setQ(i, { ...q, image: e.target.value || undefined })} /></Field>
        </div>
      ))}
      <Button icon={Plus} onClick={() => onChange([...quiz, { q: '', options: ['', ''], answer: 0, explanation: '' }])}>Add question</Button>
    </div>
  );
}

export function SourcesEditor({ sources, onChange }) {
  const setS = (i, s) => onChange(sources.map((x, j) => (j === i ? s : x)));
  return (
    <div className="space-y-2">
      {sources.map((s, i) => (
        <div key={i} className="grid grid-cols-[1fr_auto] gap-2 rounded-lg border border-slate-800 p-2 sm:grid-cols-[1.2fr_1.5fr_120px_auto]">
          <Input value={s.title} placeholder="Title" onChange={(e) => setS(i, { ...s, title: e.target.value })} className="col-span-1" />
          <Button variant="ghost" size="icon" className="sm:order-last" onClick={() => onChange(sources.filter((_, j) => j !== i))} aria-label="Remove source"><Trash2 className="h-4 w-4" /></Button>
          <Input value={s.url} placeholder="https://…" onChange={(e) => setS(i, { ...s, url: e.target.value, ...(youtubeId(e.target.value) ? { kind: 'youtube' } : {}) })} className="col-span-2 sm:col-span-1" />
          <Select value={s.kind} onChange={(e) => setS(i, { ...s, kind: e.target.value })} options={SOURCE_KINDS} className="col-span-2 sm:col-span-1" />
        </div>
      ))}
      <Button icon={Plus} onClick={() => onChange([...sources, { title: '', url: '', kind: 'article' }])}>Add source</Button>
    </div>
  );
}
