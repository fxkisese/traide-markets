import { ArrowUp, ArrowDown, Trash2, Plus, CheckCircle2, AlertCircle } from 'lucide-react';
import { Button, Input, Textarea, Select, Field } from '../../ui';
import { CALLOUT_TONES, DRILLS, APPLY_LINKS, ANNOTATION_KINDS, youtubeId, youtubeStart, youtubeThumb, isHttpUrl } from '../../../lib/lessonSchema';

export const BLOCK_LABELS = {
  text: 'Text', video: 'YouTube video', image: 'Image', chart: 'Chart', callout: 'Callout',
  example: 'Worked example', takeaways: 'Key takeaways', apply: 'Apply it', mindmap: 'Mind map',
};

/** A new block of a type, with sensible starting values. */
export function newBlock(type) {
  switch (type) {
    case 'text': return { type, text: '' };
    case 'video': return { type, url: '' };
    case 'image': return { type, url: '', alt: '' };
    case 'chart': return { type, ticker: 'SCOM', range: 120, annotations: [] };
    case 'callout': return { type, tone: 'tip', title: '', text: '' };
    case 'example': return { type, title: '', rows: [['', '']], result: '' };
    case 'takeaways': return { type, items: [] };
    case 'apply': return { type, text: '' };
    case 'mindmap': return { type, title: '', branches: [{ title: '', items: [] }] };
    default: return { type: 'text', text: '' };
  }
}

/** Moves item i of a list by d (-1 up, +1 down). */
export const move = (list, i, d) => {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const next = list.slice();
  [next[i], next[j]] = [next[j], next[i]];
  return next;
};

const numOrEmpty = (v) => (v === '' || v == null ? '' : Number(v));

function VideoFields({ b, set }) {
  const id = youtubeId(b.url);
  return (
    <div className="space-y-2">
      <Field label="YouTube link" hint="watch, youtu.be or shorts links all work">
        <Input value={b.url || ''} placeholder="https://www.youtube.com/watch?v=…" onChange={(e) => {
          const url = e.target.value;
          const start = youtubeStart(url);
          set({ ...b, url, ...(start && !b.start ? { start } : {}) });
        }} />
      </Field>
      {b.url && (id ? (
        <div className="flex items-center gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-2">
          <img src={youtubeThumb(id)} alt="" className="h-14 w-24 shrink-0 rounded object-cover" />
          <p className="flex items-center gap-1.5 text-xs text-emerald-300"><CheckCircle2 className="h-3.5 w-3.5" />Valid video ({id})</p>
        </div>
      ) : <p className="flex items-center gap-1.5 text-xs text-rose-400"><AlertCircle className="h-3.5 w-3.5" />Not a YouTube video link.</p>)}
      <div className="grid gap-2 sm:grid-cols-[120px_1fr]">
        <Field label="Start at (seconds)"><Input type="number" min="0" inputMode="numeric" value={b.start ?? ''} onChange={(e) => set({ ...b, start: numOrEmpty(e.target.value) })} /></Field>
        <Field label="Caption"><Input value={b.caption || ''} onChange={(e) => set({ ...b, caption: e.target.value })} /></Field>
      </div>
    </div>
  );
}

function AnnotationRow({ a, set, remove }) {
  const f = (k, label, type = 'number') => (
    <Field label={label} className="min-w-0">
      <Input type={type} inputMode={type === 'number' ? 'decimal' : undefined} value={a[k] ?? ''} onChange={(e) => set({ ...a, [k]: type === 'number' ? numOrEmpty(e.target.value) : e.target.value })} />
    </Field>
  );
  return (
    <div className="grid grid-cols-2 items-end gap-2 rounded-lg border border-slate-800 p-2 sm:grid-cols-[110px_1fr_1fr_1fr_auto]">
      <Field label="Kind"><Select value={a.kind} onChange={(e) => set({ kind: e.target.value, label: a.label || '' })} options={ANNOTATION_KINDS} /></Field>
      {a.kind === 'zone' && <>{f('from', 'From price')}{f('to', 'To price')}<Field label="Type"><Select value={a.label || 'demand'} onChange={(e) => set({ ...a, label: e.target.value })} options={['demand', 'supply']} /></Field></>}
      {a.kind === 'line' && <>{f('price', 'Price')}{f('label', 'Label', 'text')}<span /></>}
      {['point', 'label', 'arrow'].includes(a.kind) && <>{f('index', 'Bar # (0 = first)')}{f('label', 'Label', 'text')}
        {a.kind === 'arrow' ? <Field label="Direction"><Select value={a.direction || 'up'} onChange={(e) => set({ ...a, direction: e.target.value })} options={['up', 'down']} /></Field> : f('price', 'Price (optional)')}</>}
      <Button variant="ghost" size="icon" onClick={remove} aria-label="Remove annotation"><Trash2 className="h-4 w-4" /></Button>
    </div>
  );
}

function ChartFields({ b, set }) {
  const anns = b.annotations || [];
  const setAnn = (i, a) => set({ ...b, annotations: anns.map((x, j) => (j === i ? a : x)) });
  return (
    <div className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-[1fr_120px]">
        <Field label="Ticker" hint="NSE ticker (e.g. SCOM, EQTY) or a global instrument key; leave empty to use a custom series">
          <Input value={b.ticker || ''} onChange={(e) => set({ ...b, ticker: e.target.value.toUpperCase() })} />
        </Field>
        <Field label="Sessions shown"><Input type="number" min="10" max="1000" value={b.range ?? ''} onChange={(e) => set({ ...b, range: numOrEmpty(e.target.value) })} /></Field>
      </div>
      <Field label="Custom series (optional)" hint="Closing prices separated by commas. Used instead of the ticker.">
        <Input key={(b.series || []).join(',')} defaultValue={(b.series || []).join(', ')} placeholder="102, 104.5, 103, 107…" onBlur={(e) => {
          const series = e.target.value.split(/[,\s]+/).filter(Boolean).map(Number).filter(Number.isFinite);
          set({ ...b, series: series.length ? series : undefined });
        }} />
      </Field>
      <Field label="Caption"><Input value={b.caption || ''} onChange={(e) => set({ ...b, caption: e.target.value })} /></Field>
      <p className="label pt-1">Annotations</p>
      {anns.map((a, i) => <AnnotationRow key={i} a={a} set={(x) => setAnn(i, x)} remove={() => set({ ...b, annotations: anns.filter((_, j) => j !== i) })} />)}
      <div className="flex flex-wrap gap-2">
        <Button size="xs" icon={Plus} onClick={() => set({ ...b, annotations: [...anns, { kind: 'zone', from: '', to: '', label: 'demand' }] })}>Demand/supply zone</Button>
        <Button size="xs" icon={Plus} onClick={() => set({ ...b, annotations: [...anns, { kind: 'line', price: '', label: '' }] })}>Level line</Button>
        <Button size="xs" icon={Plus} onClick={() => set({ ...b, annotations: [...anns, { kind: 'point', index: '', label: '' }] })}>Point</Button>
        <Button size="xs" icon={Plus} onClick={() => set({ ...b, annotations: [...anns, { kind: 'arrow', index: '', label: '', direction: 'up' }] })}>Arrow</Button>
      </div>
    </div>
  );
}

function ExampleFields({ b, set }) {
  const rows = b.rows || [];
  const setRow = (i, k, v) => set({ ...b, rows: rows.map((r, j) => (j === i ? (k === 0 ? [v, r[1]] : [r[0], v]) : r)) });
  return (
    <div className="space-y-2">
      <Field label="Title"><Input value={b.title || ''} placeholder="KES 200,000 account, 1% risk" onChange={(e) => set({ ...b, title: e.target.value })} /></Field>
      <p className="label">Rows</p>
      {rows.map((r, i) => (
        <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2">
          <Input value={r[0]} placeholder="Label" onChange={(e) => setRow(i, 0, e.target.value)} />
          <Input value={r[1]} placeholder="Value" onChange={(e) => setRow(i, 1, e.target.value)} />
          <Button variant="ghost" size="icon" onClick={() => set({ ...b, rows: rows.filter((_, j) => j !== i) })} aria-label="Remove row"><Trash2 className="h-4 w-4" /></Button>
        </div>
      ))}
      <Button size="xs" icon={Plus} onClick={() => set({ ...b, rows: [...rows, ['', '']] })}>Row</Button>
      <Field label="Result"><Input value={b.result || ''} placeholder="500 shares" onChange={(e) => set({ ...b, result: e.target.value })} /></Field>
    </div>
  );
}

function MindMapFields({ b, set }) {
  const branches = b.branches || [];
  const setBranch = (i, br) => set({ ...b, branches: branches.map((x, j) => (j === i ? br : x)) });
  return (
    <div className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="Central topic"><Input value={b.title || ''} placeholder="Forex Foundations" onChange={(e) => set({ ...b, title: e.target.value })} /></Field>
        <Field label="Caption"><Input value={b.caption || ''} onChange={(e) => set({ ...b, caption: e.target.value })} /></Field>
      </div>
      <p className="label pt-1">Branches</p>
      {branches.map((br, i) => (
        <div key={i} className="space-y-2 rounded-lg border border-slate-800 p-2">
          <div className="flex items-end gap-1">
            <Field label={`Branch ${i + 1}`} className="min-w-0 flex-1"><Input value={br.title || ''} placeholder="Pips" onChange={(e) => setBranch(i, { ...br, title: e.target.value })} /></Field>
            <Button variant="ghost" size="icon" disabled={i === 0} onClick={() => set({ ...b, branches: move(branches, i, -1) })} aria-label="Move branch up"><ArrowUp className="h-4 w-4" /></Button>
            <Button variant="ghost" size="icon" disabled={i === branches.length - 1} onClick={() => set({ ...b, branches: move(branches, i, 1) })} aria-label="Move branch down"><ArrowDown className="h-4 w-4" /></Button>
            <Button variant="ghost" size="icon" onClick={() => set({ ...b, branches: branches.filter((_, j) => j !== i) })} aria-label="Remove branch"><Trash2 className="h-4 w-4" /></Button>
          </div>
          <Field label="Points (one per line)" hint="**bold** and [links](https://…) work">
            <Textarea rows={3} value={(br.items || []).join('\n')} onChange={(e) => setBranch(i, { ...br, items: e.target.value.split('\n') })} />
          </Field>
        </div>
      ))}
      <Button size="xs" icon={Plus} disabled={branches.length >= 12} onClick={() => set({ ...b, branches: [...branches, { title: '', items: [] }] })}>Branch</Button>
    </div>
  );
}

/** The form for one block. */
export function BlockFields({ block: b, onChange: set }) {
  switch (b.type) {
    case 'text':
      return <Field label="Text" hint="**bold**, *italic*, - bullet lists, [link](https://…). A blank line starts a new paragraph."><Textarea rows={6} value={b.text || ''} onChange={(e) => set({ ...b, text: e.target.value })} /></Field>;
    case 'video': return <VideoFields b={b} set={set} />;
    case 'image':
      return (
        <div className="space-y-2">
          <Field label="Image URL" hint={b.url && !isHttpUrl(b.url) ? 'Use an https:// link' : undefined}><Input value={b.url || ''} placeholder="https://…" onChange={(e) => set({ ...b, url: e.target.value })} /></Field>
          {isHttpUrl(b.url) && <img src={b.url} alt="" className="max-h-32 rounded border border-slate-800" />}
          <div className="grid gap-2 sm:grid-cols-2">
            <Field label="Alt text (describes the image)"><Input value={b.alt || ''} onChange={(e) => set({ ...b, alt: e.target.value })} /></Field>
            <Field label="Caption"><Input value={b.caption || ''} onChange={(e) => set({ ...b, caption: e.target.value })} /></Field>
          </div>
        </div>
      );
    case 'chart': return <ChartFields b={b} set={set} />;
    case 'callout':
      return (
        <div className="space-y-2">
          <div className="grid gap-2 sm:grid-cols-[140px_1fr]">
            <Field label="Tone"><Select value={b.tone} onChange={(e) => set({ ...b, tone: e.target.value })} options={CALLOUT_TONES} /></Field>
            <Field label="Title"><Input value={b.title || ''} onChange={(e) => set({ ...b, title: e.target.value })} /></Field>
          </div>
          <Field label="Text"><Textarea rows={3} value={b.text || ''} onChange={(e) => set({ ...b, text: e.target.value })} /></Field>
        </div>
      );
    case 'example': return <ExampleFields b={b} set={set} />;
    case 'takeaways':
      return <Field label="Takeaways (one per line)"><Textarea rows={4} value={(b.items || []).join('\n')} onChange={(e) => set({ ...b, items: e.target.value.split('\n') })} /></Field>;
    case 'apply':
      return (
        <div className="space-y-2">
          <Field label="Task"><Textarea rows={2} value={b.text || ''} placeholder="Size 5 random gold setups." onChange={(e) => set({ ...b, text: e.target.value })} /></Field>
          <div className="grid gap-2 sm:grid-cols-2">
            <Field label="Opens a practice drill"><Select value={b.drill || ''} onChange={(e) => set({ ...b, drill: e.target.value || undefined, ...(e.target.value ? { link: undefined } : {}) })} options={[{ value: '', label: 'None' }, ...DRILLS]} /></Field>
            <Field label="…or an app page"><Select value={b.link || ''} disabled={!!b.drill} onChange={(e) => set({ ...b, link: e.target.value || undefined })} options={[{ value: '', label: 'None' }, ...APPLY_LINKS]} /></Field>
          </div>
        </div>
      );
    case 'mindmap': return <MindMapFields b={b} set={set} />;
    default: return null;
  }
}

/** One block in the section editor: header with reorder/delete, then its form. */
export function BlockCard({ block, index, count, onChange, onMove, onRemove }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/30">
      <div className="flex items-center gap-1 border-b border-slate-800 px-3 py-1.5">
        <p className="mr-auto text-xs font-semibold text-slate-300">{BLOCK_LABELS[block.type] || block.type}</p>
        <Button variant="ghost" size="icon" disabled={index === 0} onClick={() => onMove(-1)} aria-label="Move block up"><ArrowUp className="h-4 w-4" /></Button>
        <Button variant="ghost" size="icon" disabled={index === count - 1} onClick={() => onMove(1)} aria-label="Move block down"><ArrowDown className="h-4 w-4" /></Button>
        <Button variant="ghost" size="icon" onClick={onRemove} aria-label="Delete block"><Trash2 className="h-4 w-4" /></Button>
      </div>
      <div className="p-3"><BlockFields block={block} onChange={onChange} /></div>
    </div>
  );
}
