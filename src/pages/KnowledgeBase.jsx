import { useMemo, useState } from 'react';
import { Library, Plus, Search, Star, FileText, Image as ImageIcon, File, Trash2, Tag, Link2, Pencil } from 'lucide-react';
import { Card, PageHeader, Button, Input, Textarea, Dialog, Field, Badge, Empty, Select } from '../components/ui';
import { useEntityList, useEntityMutations } from '../lib/hooks';
import { base44 } from '../api/base44Client';
import { useToast } from '../components/ui/toast';
import { cn, fmtDate } from '../lib/utils';

const TYPE_ICON = { text: FileText, image: ImageIcon, pdf: File };

export default function KnowledgeBase() {
  const { data: notes = [] } = useEntityList('Note');
  const { create, update, remove } = useEntityMutations('Note', { successMsg: { create: 'Note saved', update: 'Note updated', delete: 'Note deleted' } });
  const toast = useToast();
  const [q, setQ] = useState('');
  const [tag, setTag] = useState(null);
  const [sel, setSel] = useState(null);
  const [edit, setEdit] = useState(null);
  const [sort, setSort] = useState('recent');

  const tags = useMemo(() => [...new Set(notes.flatMap((n) => n.tags || []))], [notes]);
  const list = notes
    .filter((n) => (!tag || n.tags?.includes(tag)) && (!q || `${n.title} ${n.content} ${(n.tags || []).join(' ')}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => (sort === 'rating' ? (b.rating ?? 0) - (a.rating ?? 0) : sort === 'refs' ? (b.reference_count ?? 0) - (a.reference_count ?? 0) : b.created_date.localeCompare(a.created_date)));
  const active = sel ? notes.find((n) => n.id === sel) : list[0];

  const save = async () => {
    const data = { ...edit, tags: typeof edit.tags === 'string' ? edit.tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean) : edit.tags };
    if (edit.id) update.mutate({ id: edit.id, data }, { onSuccess: () => setEdit(null) });
    else create.mutate({ ...data, rating: 0, rating_count: 0, reference_count: 0 }, { onSuccess: (n) => { setEdit(null); setSel(n.id); } });
  };
  const upload = async (file) => {
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setEdit((e) => ({ ...e, file_url, type: file.type.includes('pdf') ? 'pdf' : 'image' }));
    } catch (e) { toast({ title: 'Upload failed', description: e.message, tone: 'rose' }); }
  };
  const rate = (n, r) => update.mutate({ id: n.id, data: { rating: Number((((n.rating ?? 0) * (n.rating_count ?? 0) + r) / ((n.rating_count ?? 0) + 1)).toFixed(1)), rating_count: (n.rating_count ?? 0) + 1 } });

  return (
    <div className="space-y-4">
      <PageHeader icon={Library} eyebrow="Learn" title="Knowledge Base" subtitle="Your second brain for strategies, rules, research and lessons" tone="cyan"
        actions={<Button data-tour="kb-new" variant="primary" icon={Plus} onClick={() => setEdit({ title: '', content: '', tags: '', type: 'text' })}>New note</Button>} />

      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        <Card data-tour="kb-list" className="flex max-h-[calc(100vh-200px)] flex-col">
          <div className="space-y-2 border-b border-slate-800/70 p-3">
            <div data-tour="kb-search" className="relative"><Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notes…" className="h-8 pl-8 text-xs" /></div>
            <div className="flex items-center gap-2">
              <Select className="h-7 py-0 text-2xs" value={sort} onChange={(e) => setSort(e.target.value)} options={[{ value: 'recent', label: 'Most recent' }, { value: 'rating', label: 'Top rated' }, { value: 'refs', label: 'Most referenced' }]} />
            </div>
            <div data-tour="kb-tags" className="flex flex-wrap gap-1">
              <button onClick={() => setTag(null)} className={cn('chip', !tag ? 'border-blue-500/30 bg-blue-500/10 text-blue-300' : 'border-slate-800 text-slate-500')}>all</button>
              {tags.map((t) => <button key={t} onClick={() => setTag(t === tag ? null : t)} className={cn('chip', tag === t ? 'border-blue-500/30 bg-blue-500/10 text-blue-300' : 'border-slate-800 text-slate-500 hover:text-slate-300')}>#{t}</button>)}
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-1.5">
            {list.length === 0 && <Empty icon={Library} title="No notes" body="Capture your first insight." />}
            {list.map((n) => {
              const I = TYPE_ICON[n.type] || FileText;
              return (
                <button key={n.id} onClick={() => setSel(n.id)} className={cn('mb-0.5 flex w-full gap-3 rounded-lg p-2.5 text-left transition', active?.id === n.id ? 'bg-blue-500/10' : 'hover:bg-slate-800/40')}>
                  <I className={cn('mt-0.5 h-4 w-4 shrink-0', active?.id === n.id ? 'text-blue-400' : 'text-slate-500')} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-slate-100">{n.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-2xs text-slate-500">{n.content}</p>
                    <div className="mt-1.5 flex items-center gap-2 text-2xs text-slate-600">
                      {n.rating > 0 && <span className="flex items-center gap-0.5 text-amber-400/80"><Star className="h-2.5 w-2.5 fill-current" />{n.rating}</span>}
                      {n.reference_count > 0 && <span className="flex items-center gap-0.5"><Link2 className="h-2.5 w-2.5" />{n.reference_count}</span>}
                      <span>{fmtDate(n.created_date)}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        <Card data-tour="kb-note" className="min-h-[480px]">
          {!active ? <Empty icon={FileText} title="Select a note" /> : (
            <div className="p-6">
              <div className="flex items-start gap-3">
                <div className="flex-1">
                  <h2 className="text-xl font-semibold text-slate-50">{active.title}</h2>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {(active.tags || []).map((t) => <Badge key={t} tone="blue"><Tag className="h-2.5 w-2.5" />{t}</Badge>)}
                    <span className="text-2xs text-slate-500">· {fmtDate(active.created_date, { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                  </div>
                </div>
                <Button size="icon" variant="ghost" onClick={() => setEdit({ ...active, tags: (active.tags || []).join(', ') })} aria-label="Edit"><Pencil className="h-3.5 w-3.5" /></Button>
                <Button size="icon" variant="ghost" onClick={() => confirm('Delete this note?') && remove.mutate(active.id, { onSuccess: () => setSel(null) })} aria-label="Delete"><Trash2 className="h-3.5 w-3.5 text-rose-400" /></Button>
              </div>
              <div className="divider my-5" />
              {active.file_url && active.type === 'image' && <img src={active.file_url} alt="" className="mb-5 max-h-96 rounded-xl border border-slate-800" />}
              {active.file_url && active.type === 'pdf' && <a href={active.file_url} download className="mb-5 inline-flex items-center gap-2 rounded-lg border border-slate-800 px-3 py-2 text-xs text-blue-300"><File className="h-4 w-4" />Download PDF</a>}
              <p className="whitespace-pre-line text-[14px] leading-7 text-slate-300">{active.content}</p>
              <div data-tour="kb-rate" className="mt-8 flex items-center gap-3 border-t border-slate-800/70 pt-4">
                <span className="label">Rate this note</span>
                <div className="flex gap-0.5">{[1, 2, 3, 4, 5].map((r) => <button key={r} onClick={() => rate(active, r)} aria-label={`${r} stars`}><Star className={cn('h-4 w-4 transition hover:scale-125', r <= Math.round(active.rating ?? 0) ? 'fill-amber-400 text-amber-400' : 'text-slate-600')} /></button>)}</div>
                <span className="num text-2xs text-slate-500">{active.rating ?? 0} · {active.rating_count ?? 0} ratings</span>
              </div>
            </div>
          )}
        </Card>
      </div>

      <Dialog open={!!edit} onClose={() => setEdit(null)} size="lg" icon={FileText} title={edit?.id ? 'Edit note' : 'New note'}
        footer={<><Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button><Button data-tour="kb-form-save" variant="primary" onClick={save} disabled={!edit?.title}>Save note</Button></>}>
        {edit && (
          <div className="space-y-3">
            <Field label="Title"><Input data-tour="kb-form-title" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></Field>
            <Field label="Content"><Textarea className="min-h-[220px]" value={edit.content} onChange={(e) => setEdit({ ...edit, content: e.target.value })} /></Field>
            <Field label="Tags (comma separated)"><Input data-tour="kb-form-tags" value={edit.tags} onChange={(e) => setEdit({ ...edit, tags: e.target.value })} placeholder="nse, strategy, psychology" /></Field>
            <Field label="Attachment (image or PDF, max 1.5 MB)"><input type="file" accept="image/*,application/pdf" onChange={(e) => e.target.files[0] && upload(e.target.files[0])} className="text-xs text-slate-400 file:mr-3 file:rounded-md file:border-0 file:bg-slate-800 file:px-3 file:py-1.5 file:text-xs file:text-slate-200" /></Field>
          </div>
        )}
      </Dialog>
    </div>
  );
}
