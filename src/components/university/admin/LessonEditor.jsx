import { useMemo, useState } from 'react';
import { PencilLine, Eye, Save, Plus, ArrowUp, ArrowDown, Trash2, AlertCircle, Layers, HelpCircle, Link2, FileText } from 'lucide-react';
import { Dialog, Button, Input, Textarea, Select, Field, Tabs, Badge } from '../../ui';
import { base44 } from '../../../api/base44Client';
import { useToast } from '../../ui/toast';
import { LEVELS, STATUSES, BLOCK_TYPES, normalizeLesson, lessonSaveProblems, isHttpUrl } from '../../../lib/lessonSchema';
import LessonViewer from '../LessonViewer';
import { BlockCard, BLOCK_LABELS, newBlock, move } from './BlockEditor';
import { QuizEditor, SourcesEditor } from './QuizEditor';

export const blankLesson = (track = '', slug = '') => ({
  slug, track, title: '', summary: '', level: 'Beginner', minutes: 5, xp: 150, status: 'draft',
  sections: [{ h: 'Introduction', blocks: [{ type: 'text', text: '' }] }], quiz: [], sources: [],
});

/** The lesson as it will be saved (normalized), plus everything that blocks saving. */
function check(draft, { slugs, trackSlugs }) {
  const { lesson, errors } = normalizeLesson(draft);
  const badSources = draft.sources.filter((s) => (s.url || s.title) && !isHttpUrl(s.url)).length;
  const problems = [
    ...lessonSaveProblems(lesson, { slugs, trackSlugs }),
    ...errors.filter((e) => !/^The lesson has no (title|content)/.test(e)),
    ...(badSources ? [`${badSources} source(s) need an https:// link.`] : []),
  ];
  return { lesson, problems };
}

/**
 * Full-screen lesson editor. row: the database row being edited (null for a new lesson).
 * initial: the lesson to start from (a blank, a duplicate, or an AI draft).
 */
export default function LessonEditor({ open, row, initial, tracks, allLessons, onClose }) {
  const [draft, setDraft] = useState(() => structuredClone(initial));
  const [tab, setTab] = useState('details');
  const [preview, setPreview] = useState(null);
  const [saving, setSaving] = useState(false);
  const [showProblems, setShowProblems] = useState(false);
  const toast = useToast();
  const startJson = useMemo(() => JSON.stringify(initial), [initial]);
  const dirty = JSON.stringify(draft) !== startJson;
  const slugs = allLessons.filter((l) => l.id !== row?.id).map((l) => l.slug);
  const trackSlugs = tracks.map((t) => t.slug);
  const { lesson, problems } = check(draft, { slugs, trackSlugs });

  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const setSection = (i, s) => set({ sections: draft.sections.map((x, j) => (j === i ? s : x)) });
  // Escape reaches both dialogs: while the preview is open, only the preview closes.
  const close = () => { if (preview) return; if (!dirty || window.confirm('Discard your unsaved changes to this lesson?')) onClose(); };

  const save = async (status = draft.status) => {
    const next = { ...lesson, status };
    const blockers = status === draft.status ? problems : check({ ...draft, status }, { slugs, trackSlugs }).problems;
    if (blockers.length) { setShowProblems(true); return; }
    setSaving(true);
    try {
      const data = {
        slug: next.slug, track: next.track, title: next.title, summary: next.summary, level: next.level,
        minutes: next.minutes, xp: next.xp, status: next.status, sections: next.sections, quiz: next.quiz, sources: next.sources,
      };
      if (row) await base44.entities.Lesson.update(row.id, data);
      else {
        const inTrack = allLessons.filter((l) => l.track === next.track).map((l) => l.sort_order ?? 0);
        await base44.entities.Lesson.create({ ...data, sort_order: (inTrack.length ? Math.max(...inTrack) : 0) + 10 });
      }
      toast({ title: status === 'published' ? 'Lesson published' : 'Draft saved', description: next.title, tone: 'emerald' });
      onClose();
    } catch (e) {
      toast({ title: 'Could not save the lesson', description: e.message, tone: 'rose' });
    } finally { setSaving(false); }
  };

  const tabs = [
    { value: 'details', label: 'Details', icon: FileText },
    { value: 'sections', label: 'Sections', icon: Layers, count: draft.sections.length },
    { value: 'quiz', label: 'Quiz', icon: HelpCircle, count: draft.quiz.length },
    { value: 'sources', label: 'Sources', icon: Link2, count: draft.sources.length },
  ];

  return (
    <>
      <Dialog open={open} onClose={close} size="full" icon={PencilLine}
        title={row ? `Edit: ${row.title || row.slug}` : 'New lesson'}
        subtitle={<span className="flex items-center gap-2">{draft.slug || 'no slug yet'} <Badge tone={draft.status === 'published' ? 'emerald' : 'amber'}>{draft.status}</Badge>{dirty && <span className="text-amber-400">unsaved</span>}</span>}
        footer={
          <>
            {problems.length > 0 && (
              <button type="button" onClick={() => setShowProblems((v) => !v)} className="mr-auto flex items-center gap-1 text-xs text-amber-400">
                <AlertCircle className="h-3.5 w-3.5" />{problems.length} to fix
              </button>
            )}
            <Button variant="ghost" icon={Eye} onClick={() => setPreview(lesson)}>Preview</Button>
            <Button variant="secondary" icon={Save} loading={saving} onClick={() => save('draft')}>Save draft</Button>
            <Button variant="success" loading={saving} onClick={() => save('published')}>{row?.status === 'published' ? 'Save & keep published' : 'Publish'}</Button>
          </>
        }>
        {showProblems && problems.length > 0 && (
          <div className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-200">
            <p className="mb-1 font-semibold">Fix these before saving:</p>
            <ul className="list-disc space-y-0.5 pl-5">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
          </div>
        )}
        <Tabs value={tab} onChange={setTab} tabs={tabs} className="mb-4" />

        {tab === 'details' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Title" className="sm:col-span-2"><Input value={draft.title} onChange={(e) => set({ title: e.target.value })} /></Field>
            <Field label="Summary (one line on the lesson card)" className="sm:col-span-2"><Input value={draft.summary} maxLength={300} onChange={(e) => set({ summary: e.target.value })} /></Field>
            <Field label="Slug" hint={row ? 'Fixed once saved: learners\' progress is stored against it.' : 'Lowercase, e.g. risk-4. Cannot change after saving.'}>
              <Input value={draft.slug} disabled={!!row} onChange={(e) => set({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') })} />
            </Field>
            <Field label="Track"><Select value={draft.track} onChange={(e) => set({ track: e.target.value })} options={[{ value: '', label: 'Choose a track' }, ...tracks.map((t) => ({ value: t.slug, label: `${t.title}${t.status !== 'published' ? ' (draft)' : ''}` }))]} /></Field>
            <Field label="Level"><Select value={draft.level} onChange={(e) => set({ level: e.target.value })} options={LEVELS} /></Field>
            <Field label="Status"><Select value={draft.status} onChange={(e) => set({ status: e.target.value })} options={STATUSES} /></Field>
            <Field label="Minutes"><Input type="number" min="1" inputMode="numeric" value={draft.minutes} onChange={(e) => set({ minutes: e.target.value === '' ? '' : Number(e.target.value) })} /></Field>
            <Field label="XP"><Input type="number" min="0" step="25" inputMode="numeric" value={draft.xp} onChange={(e) => set({ xp: e.target.value === '' ? '' : Number(e.target.value) })} /></Field>
          </div>
        )}

        {tab === 'sections' && (
          <div className="space-y-5">
            {draft.sections.map((s, si) => (
              <section key={si} className="space-y-3 rounded-xl border border-slate-700/70 p-3">
                <div className="flex items-center gap-1">
                  <span className="label mr-1 shrink-0">§{si + 1}</span>
                  <Input value={s.h} placeholder="Section heading" onChange={(e) => setSection(si, { ...s, h: e.target.value })} />
                  <Button variant="ghost" size="icon" disabled={si === 0} onClick={() => set({ sections: move(draft.sections, si, -1) })} aria-label="Move section up"><ArrowUp className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="icon" disabled={si === draft.sections.length - 1} onClick={() => set({ sections: move(draft.sections, si, 1) })} aria-label="Move section down"><ArrowDown className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="icon" aria-label="Delete section"
                    onClick={() => { if (!s.blocks.length || window.confirm(`Delete section "${s.h}" and its ${s.blocks.length} block(s)?`)) set({ sections: draft.sections.filter((_, j) => j !== si) }); }}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                {s.blocks.map((b, bi) => (
                  <BlockCard key={bi} block={b} index={bi} count={s.blocks.length}
                    onChange={(nb) => setSection(si, { ...s, blocks: s.blocks.map((x, j) => (j === bi ? nb : x)) })}
                    onMove={(d) => setSection(si, { ...s, blocks: move(s.blocks, bi, d) })}
                    onRemove={() => setSection(si, { ...s, blocks: s.blocks.filter((_, j) => j !== bi) })} />
                ))}
                <Select value="" aria-label="Add a block" className="sm:max-w-xs"
                  onChange={(e) => { if (e.target.value) setSection(si, { ...s, blocks: [...s.blocks, newBlock(e.target.value)] }); }}
                  options={[{ value: '', label: '+ Add a block…' }, ...BLOCK_TYPES.map((t) => ({ value: t, label: BLOCK_LABELS[t] }))]} />
              </section>
            ))}
            <Button icon={Plus} onClick={() => set({ sections: [...draft.sections, { h: `Section ${draft.sections.length + 1}`, blocks: [] }] })}>Add section</Button>
          </div>
        )}

        {tab === 'quiz' && <QuizEditor quiz={draft.quiz} onChange={(quiz) => set({ quiz })} />}
        {tab === 'sources' && (
          <div className="space-y-3">
            <p className="text-xs text-slate-500">Videos, articles, notes and books this lesson draws on. Learners see them as further learning.</p>
            <SourcesEditor sources={draft.sources} onChange={(sources) => set({ sources })} />
          </div>
        )}
        {tab === 'details' && (
          <Field label="Lesson JSON (advanced: paste a lesson to replace everything above)" className="mt-5">
            <Textarea rows={3} placeholder='{ "title": "…", "sections": [ … ] }' onBlur={(e) => {
              if (!e.target.value.trim()) return;
              try {
                const { lesson: l, errors, ok } = normalizeLesson(JSON.parse(e.target.value));
                if (!ok) throw new Error(errors.join(' '));
                setDraft({ ...l, slug: row ? draft.slug : l.slug || draft.slug, track: l.track || draft.track, status: 'draft' });
                e.target.value = '';
                toast({ title: 'Lesson JSON loaded as a draft', description: errors.length ? `${errors.length} item(s) were skipped.` : undefined, tone: errors.length ? 'amber' : 'emerald' });
              } catch (err) { toast({ title: 'That JSON is not a usable lesson', description: err.message, tone: 'rose' }); }
            }} />
          </Field>
        )}
      </Dialog>
      <LessonViewer preview lesson={preview} open={!!preview} onClose={() => setPreview(null)} />
    </>
  );
}
