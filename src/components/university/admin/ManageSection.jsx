import { useState } from 'react';
import { Plus, Wand2, Layers, PencilLine, Copy, Trash2, ArrowUp, ArrowDown, Download, Settings2 } from 'lucide-react';
import { Card, CardHeader, Badge, Button, Empty } from '../../ui';
import { base44 } from '../../../api/base44Client';
import { useToast } from '../../ui/toast';
import { normalizeLesson } from '../../../lib/lessonSchema';
import { useCurriculum, FALLBACK_TRACKS, FALLBACK_LESSONS } from '../useCurriculum';
import LessonEditor, { blankLesson } from './LessonEditor';
import TrackEditor, { SWATCH, PATH_LABELS } from './TrackEditor';
import DraftFromNotes from './DraftFromNotes';
import { move } from './BlockEditor';
import { cn } from '../../../lib/utils';

const STATUS_TONE = { published: 'emerald', draft: 'amber' };

/** A slug not used yet: base-1, base-2, ... (or base-copy-1 for duplicates). */
function freeSlug(base, taken) {
  for (let n = 1; n < 1000; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
  return `${base}-${Date.now().toString(36)}`;
}

/** Renumbers a list's sort_order (10, 20, ...) after a move, saving only the rows that changed. */
async function reorder(entity, list, i, d) {
  const next = move(list, i, d);
  await Promise.all(next.map((r, idx) => ((r.sort_order ?? null) !== (idx + 1) * 10 ? base44.entities[entity].update(r.id, { sort_order: (idx + 1) * 10 }) : null)));
}

/** Trading University admin: tracks, lessons, the editor and AI drafts. Admins only (the server enforces it too). */
export default function ManageSection() {
  const { rows, loading } = useCurriculum({ includeDrafts: true });
  const toast = useToast();
  const [editor, setEditor] = useState(null); // { row, initial, key }
  const [trackEditor, setTrackEditor] = useState(null); // { row }
  const [drafting, setDrafting] = useState(false);
  const [busy, setBusy] = useState(false);
  const { tracks, lessons } = rows;
  const slugs = new Set(lessons.map((l) => l.slug));
  const fail = (e) => toast({ title: 'Something went wrong', description: e.message, tone: 'rose' });

  const run = async (fn) => { setBusy(true); try { await fn(); } catch (e) { fail(e); } finally { setBusy(false); } };

  const importBuiltIn = () => run(async () => {
    const haveTracks = new Set(tracks.map((t) => t.slug));
    const newTracks = FALLBACK_TRACKS.filter((t) => !haveTracks.has(t.slug));
    const newLessons = FALLBACK_LESSONS.filter((l) => !slugs.has(l.slug));
    if (newTracks.length) await base44.entities.CourseTrack.bulkCreate(newTracks);
    if (newLessons.length) await base44.entities.Lesson.bulkCreate(newLessons);
    toast({ title: 'Built-in curriculum imported', description: `${newTracks.length} tracks and ${newLessons.length} lessons added, published.`, tone: 'emerald' });
  });

  const openNew = (track) => setEditor({ row: null, initial: blankLesson(track, track ? freeSlug(track, slugs) : ''), key: Date.now() });
  const openEdit = (row) => setEditor({ row, initial: { ...normalizeLesson(row).lesson, slug: row.slug, status: row.status || 'draft' }, key: row.id });
  const duplicate = (row) => {
    const { lesson } = normalizeLesson(row);
    setEditor({ row: null, initial: { ...lesson, slug: freeSlug(`${row.slug}-copy`, slugs), title: `${lesson.title} (copy)`, status: 'draft' }, key: Date.now() });
  };
  const removeLesson = (row) => {
    if (!window.confirm(`Delete "${row.title}"? Learners who completed it keep their XP, but the lesson disappears.`)) return;
    run(async () => { await base44.entities.Lesson.delete(row.id); toast({ title: 'Lesson deleted', description: row.title, tone: 'slate' }); });
  };
  const removeTrack = (t, count) => {
    if (count) { toast({ title: 'Track is not empty', description: `Move or delete its ${count} lesson(s) first.`, tone: 'amber' }); return; }
    if (!window.confirm(`Delete the track "${t.title}"?`)) return;
    run(async () => { await base44.entities.CourseTrack.delete(t.id); toast({ title: 'Track deleted', tone: 'slate' }); });
  };

  const known = new Set(tracks.map((t) => t.slug));
  const orphans = lessons.filter((l) => !known.has(l.track));
  const missingBuiltIn = FALLBACK_LESSONS.filter((l) => !slugs.has(l.slug)).length;

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="mr-auto min-w-0">
            <p className="text-sm font-semibold text-slate-100">Manage Trading University</p>
            <p className="text-xs text-slate-500">{lessons.length} lessons ({lessons.filter((l) => l.status === 'published').length} published) in {tracks.length} tracks. Only admins see this tab and drafts.</p>
          </div>
          <Button size="sm" icon={Layers} onClick={() => setTrackEditor({ row: null })}>New track</Button>
          <Button size="sm" icon={Plus} disabled={!tracks.length} onClick={() => openNew(tracks[0]?.slug || '')}>New lesson</Button>
          <Button size="sm" variant="primary" icon={Wand2} disabled={!tracks.length} onClick={() => setDrafting(true)}>Draft from my notes</Button>
        </div>
        {!loading && missingBuiltIn > 0 && (
          <div className="mt-3 flex flex-col gap-2 rounded-lg border border-blue-500/25 bg-blue-500/5 p-3 sm:flex-row sm:items-center">
            <p className="flex-1 text-xs text-slate-300">
              {lessons.length ? `${missingBuiltIn} built-in lessons are not in the database yet.` : 'Learners currently see the built-in curriculum. Import it to edit those lessons here.'} Existing progress is kept: lessons keep their ids.
            </p>
            <Button size="sm" icon={Download} loading={busy} onClick={importBuiltIn}>Import built-in curriculum</Button>
          </div>
        )}
      </Card>

      {!loading && !tracks.length && <Card><Empty icon={Settings2} title="No tracks yet" body="Import the built-in curriculum, or create a track to start adding lessons." /></Card>}

      {tracks.map((t, ti) => {
        const ls = lessons.filter((l) => l.track === t.slug);
        return (
          <Card key={t.id}>
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 px-4 py-3">
              <div className="min-w-0 flex-1 basis-full sm:basis-auto">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-100"><span className={cn('h-2.5 w-2.5 shrink-0 rounded-full', SWATCH[t.color] || SWATCH.blue)} /><span className="truncate">{t.title}</span></h3>
                <p className="mt-0.5 truncate text-xs text-slate-500">{t.slug} · {PATH_LABELS[t.path] || t.path || 'no path'} · {ls.length} lesson{ls.length === 1 ? '' : 's'}</p>
              </div>
              <Badge tone={STATUS_TONE[t.status] || 'amber'}>{t.status || 'draft'}</Badge>
              <div className="ml-auto flex items-center">
                <Button variant="ghost" size="icon" disabled={busy || ti === 0} onClick={() => run(() => reorder('CourseTrack', tracks, ti, -1))} aria-label="Move track up"><ArrowUp className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" disabled={busy || ti === tracks.length - 1} onClick={() => run(() => reorder('CourseTrack', tracks, ti, 1))} aria-label="Move track down"><ArrowDown className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" onClick={() => setTrackEditor({ row: t })} aria-label="Edit track"><PencilLine className="h-4 w-4" /></Button>
                <Button variant="ghost" size="icon" onClick={() => removeTrack(t, ls.length)} aria-label="Delete track"><Trash2 className="h-4 w-4" /></Button>
              </div>
            </div>
            <LessonRows list={ls} busy={busy} onEdit={openEdit} onDuplicate={duplicate} onDelete={removeLesson}
              onMove={(i, d) => run(() => reorder('Lesson', ls, i, d))} />
            <div className="border-t border-slate-800 p-2"><Button variant="ghost" size="sm" icon={Plus} onClick={() => openNew(t.slug)}>Lesson in {t.title}</Button></div>
          </Card>
        );
      })}

      {orphans.length > 0 && (
        <Card>
          <CardHeader title="Lessons without a track" label="Their track was deleted or renamed. Edit them to pick a track." />
          <LessonRows list={orphans} busy={busy} onEdit={openEdit} onDuplicate={duplicate} onDelete={removeLesson} />
        </Card>
      )}

      {editor && <LessonEditor key={editor.key} open row={editor.row} initial={editor.initial} tracks={tracks} allLessons={lessons} onClose={() => setEditor(null)} />}
      {trackEditor && <TrackEditor open row={trackEditor.row} tracks={tracks} onClose={() => setTrackEditor(null)} />}
      {drafting && (
        <DraftFromNotes open tracks={tracks} onClose={() => setDrafting(false)} onDraft={(lesson, warnings) => {
          setDrafting(false);
          setEditor({ row: null, initial: { ...lesson, slug: freeSlug(lesson.track || 'lesson', slugs), status: 'draft' }, key: Date.now() });
          toast({ title: 'Draft ready: review it before publishing', description: warnings.length ? warnings.join(' ') : 'Check the facts, numbers and quiz answers.', tone: warnings.length ? 'amber' : 'emerald' });
        }} />
      )}
    </div>
  );
}

function LessonRows({ list, busy, onEdit, onDuplicate, onDelete, onMove }) {
  if (!list.length) return <p className="px-4 py-3 text-xs text-slate-500">No lessons yet.</p>;
  return (
    <ul className="divide-y divide-slate-800/70">
      {list.map((l, i) => (
        <li key={l.id} className="flex flex-wrap items-center gap-2 px-3 py-2.5 sm:flex-nowrap">
          <div className="min-w-0 flex-1 basis-full sm:basis-auto">
            <p className="truncate text-[13px] font-medium text-slate-100">{l.title || 'Untitled'}</p>
            <p className="truncate text-2xs text-slate-500">{l.slug} · {l.level} · {l.minutes} min · {(l.sections || []).length} sections · {(l.quiz || []).length} questions</p>
          </div>
          <Badge tone={STATUS_TONE[l.status] || 'amber'}>{l.status || 'draft'}</Badge>
          <div className="ml-auto flex items-center">
            {onMove && <>
              <Button variant="ghost" size="icon" disabled={busy || i === 0} onClick={() => onMove(i, -1)} aria-label="Move lesson up"><ArrowUp className="h-4 w-4" /></Button>
              <Button variant="ghost" size="icon" disabled={busy || i === list.length - 1} onClick={() => onMove(i, 1)} aria-label="Move lesson down"><ArrowDown className="h-4 w-4" /></Button>
            </>}
            <Button variant="ghost" size="icon" onClick={() => onEdit(l)} aria-label="Edit lesson"><PencilLine className="h-4 w-4" /></Button>
            <Button variant="ghost" size="icon" onClick={() => onDuplicate(l)} aria-label="Duplicate lesson"><Copy className="h-4 w-4" /></Button>
            <Button variant="ghost" size="icon" onClick={() => onDelete(l)} aria-label="Delete lesson"><Trash2 className="h-4 w-4" /></Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
