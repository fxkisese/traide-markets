import { Network } from 'lucide-react';
import { inline } from './TextBlock';

/**
 * Mind map: a central topic and numbered branches, each with its key points.
 * Laid out as a tree (one column on phones, two from `sm`) so it stays readable at any width.
 */
export default function MindMapBlock({ block }) {
  const branches = block.branches || [];
  const odd = branches.length % 2 === 1;
  return (
    <figure className="space-y-2">
      <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3 sm:p-4">
        <div className="flex justify-center">
          <p className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-1.5 text-[13px] font-semibold text-primary-fg">
            <Network className="h-4 w-4" aria-hidden />{block.title || 'Mind map'}
          </p>
        </div>
        <div className="mx-auto h-4 w-px bg-slate-700" aria-hidden />
        <ol className="grid gap-2.5 sm:grid-cols-2">
          {branches.map((br, i) => (
            <li key={i} className={`rounded-lg border border-slate-800 bg-surface p-3 ${odd && i === branches.length - 1 ? 'sm:col-span-2' : ''}`}>
              <p className="flex items-center gap-2 text-[13px] font-semibold text-slate-100">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary text-[11px] font-bold text-primary-fg" aria-hidden>{i + 1}</span>
                {br.title}
              </p>
              {br.items?.length > 0 && (
                <ul className="mt-2 space-y-1 border-l border-slate-700 pl-3 ml-2.5">
                  {br.items.map((it, j) => <li key={j} className="text-xs leading-5 text-slate-300">{inline(it, `m${i}-${j}`)}</li>)}
                </ul>
              )}
            </li>
          ))}
        </ol>
      </div>
      {block.caption && <figcaption className="text-center text-xs text-slate-500">{block.caption}</figcaption>}
    </figure>
  );
}
