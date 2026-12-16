import { useState } from 'react';
import { Layers } from 'lucide-react';
import { Dialog, Button, Input, Textarea, Select, Field } from '../../ui';
import { base44 } from '../../../api/base44Client';
import { useToast } from '../../ui/toast';
import { TRACK_COLORS, TRACK_PATHS, STATUSES, SLUG_RE } from '../../../lib/lessonSchema';

export const SWATCH = { emerald: 'bg-emerald-500', rose: 'bg-rose-500', blue: 'bg-blue-500', amber: 'bg-amber-500', cyan: 'bg-cyan-500', purple: 'bg-purple-500' };
export const PATH_LABELS ={ nse: 'NSE investing', forex: 'Forex, gold & prop firms', both: 'Both paths' };

/** Create or edit a course track. row: the track being edited, or null for a new one. */
export default function TrackEditor({ open, row, tracks, onClose }) {
  const [f, setF] = useState(() => row
    ? { slug: row.slug, title: row.title || '', description: row.description || '', color: row.color || 'blue', path: row.path || 'both', sort_order: row.sort_order ?? '', status: row.status || 'draft' }
    : { slug: '', title: '', description: '', color: 'blue', path: 'both', sort_order: (Math.max(0, ...tracks.map((t) => t.sort_order ?? 0)) + 10), status: 'draft' });
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const taken = !row && tracks.some((t) => t.slug === f.slug);
  const problems = [
    !SLUG_RE.test(f.slug) && 'Slug: lowercase letters, numbers and dashes (e.g. fx).',
    taken && `Slug "${f.slug}" is already used.`,
    !f.title.trim() && 'Add a title.',
  ].filter(Boolean);

  const save = async () => {
    if (problems.length) return;
    setSaving(true);
    try {
      const data = { title: f.title.trim(), description: f.description, color: f.color, path: f.path, sort_order: f.sort_order === '' ? null : Number(f.sort_order), status: f.status };
      if (row) await base44.entities.CourseTrack.update(row.id, data);
      else await base44.entities.CourseTrack.create({ ...data, slug: f.slug });
      toast({ title: row ? 'Track saved' : 'Track created', description: f.title, tone: 'emerald' });
      onClose();
    } catch (e) {
      toast({ title: 'Could not save the track', description: e.message, tone: 'rose' });
    } finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onClose={onClose} icon={Layers} title={row ? `Edit track: ${row.title}` : 'New track'}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" loading={saving} disabled={problems.length > 0} onClick={save}>Save track</Button></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Title" className="sm:col-span-2"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label="Description" className="sm:col-span-2"><Textarea rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <Field label="Slug" hint={row ? 'Fixed: lessons point at it.' : 'Short id, e.g. fx or prop.'}>
          <Input value={f.slug} disabled={!!row} onChange={(e) => setF({ ...f, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') })} />
        </Field>
        <Field label="Shown on path"><Select value={f.path} onChange={(e) => setF({ ...f, path: e.target.value })} options={TRACK_PATHS.map((p) => ({ value: p, label: PATH_LABELS[p] }))} /></Field>
        <Field label="Colour">
          <div className="flex items-center gap-2">
            <Select value={f.color} onChange={(e) => setF({ ...f, color: e.target.value })} options={TRACK_COLORS} />
            <span className={`h-6 w-6 shrink-0 rounded-full ${SWATCH[f.color] || SWATCH.blue}`} />
          </div>
        </Field>
        <Field label="Order" hint="Lower comes first"><Input type="number" value={f.sort_order} onChange={(e) => setF({ ...f, sort_order: e.target.value })} /></Field>
        <Field label="Status"><Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} options={STATUSES} /></Field>
      </div>
      {problems.length > 0 && f.slug + f.title !== '' && <p className="mt-3 text-xs text-amber-400">{problems.join(' ')}</p>}
    </Dialog>
  );
}
