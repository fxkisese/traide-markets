import { useState } from 'react';
import { Wand2 } from 'lucide-react';
import { Dialog, Button, Textarea, Select, Field } from '../../ui';
import { base44 } from '../../../api/base44Client';
import { normalizeLesson, youtubeLinks } from '../../../lib/lessonSchema';

/**
 * "Draft from my notes": the admin pastes raw notes and YouTube links; the AI writes a lesson in
 * the block format. The result is checked here and always opens in the editor as a draft.
 * onDraft(lesson, warnings) receives the checked lesson.
 */
export default function DraftFromNotes({ open, tracks, onClose, onDraft }) {
  const [notes, setNotes] = useState('');
  const [track, setTrack] = useState(tracks[0]?.slug || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const links = youtubeLinks(notes).length;

  const run = async () => {
    setBusy(true); setError(null);
    try {
      const t = tracks.find((x) => x.slug === track);
      const res = await base44.integrations.Core.InvokeLLM({ task: 'lesson_draft', context: { notes, track, trackTitle: t?.title || '' } });
      // Never trust the shape: check it again before it reaches the editor.
      const { lesson, errors, ok } = normalizeLesson({ ...(res?.lesson || {}), track, status: 'draft' });
      if (!ok) throw new Error(`The draft is not usable: ${errors.join(' ')}`);
      onDraft({ ...lesson, status: 'draft' }, [...(res?.warnings || []), ...errors.filter((e) => !(res?.warnings || []).includes(e))]);
    } catch (e) {
      setError(e.message || 'Something went wrong.');
    } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onClose={() => !busy && onClose()} size="lg" icon={Wand2} title="Draft a lesson from my notes"
      subtitle="The AI writes a draft in plain English. You review it in the editor; nothing is published automatically."
      footer={<><Button variant="ghost" disabled={busy} onClick={onClose}>Cancel</Button><Button variant="primary" icon={Wand2} loading={busy} disabled={notes.trim().length < 20 || !track} onClick={run}>{busy ? 'Writing the draft…' : 'Write draft'}</Button></>}>
      <div className="space-y-3">
        <Field label="Track"><Select value={track} onChange={(e) => setTrack(e.target.value)} options={tracks.map((t) => ({ value: t.slug, label: t.title }))} /></Field>
        <Field label="Your notes and links" hint={`Paste research notes, key points, numbers and YouTube links (${links} YouTube link${links === 1 ? '' : 's'} found; each becomes a video block). Start a line with "# " to suggest a section.`}>
          <Textarea rows={12} value={notes} disabled={busy} onChange={(e) => setNotes(e.target.value)}
            placeholder={'# Why size comes first\nStop decides where you are wrong, size decides how much it costs…\nhttps://www.youtube.com/watch?v=…\n\n# Worked example\n$500 account, 1% risk, 300 point stop on gold…'} />
        </Field>
        {busy && <p className="animate-pulse text-xs text-purple-300">Writing the lesson. This can take up to a minute.</p>}
        {error && <p className="rounded-lg border border-rose-500/30 bg-rose-500/5 p-2.5 text-xs text-rose-300">{error}</p>}
      </div>
    </Dialog>
  );
}
