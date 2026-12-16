import { Calculator } from 'lucide-react';

/** Worked example: labelled numbers and the result. */
export default function ExampleBlock({ block }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950/40">
      <div className="flex items-center gap-2 border-b border-slate-800 px-3.5 py-2.5">
        <Calculator className="h-4 w-4 text-cyan-400" />
        <p className="text-[13px] font-semibold text-slate-100">{block.title || 'Worked example'}</p>
      </div>
      {block.rows?.length > 0 && (
        <dl className="divide-y divide-slate-800/70">
          {block.rows.map(([k, v], i) => (
            <div key={i} className="flex items-baseline justify-between gap-4 px-3.5 py-2 text-xs">
              <dt className="text-slate-400">{k}</dt>
              <dd className="num text-right font-medium text-slate-100">{v}</dd>
            </div>
          ))}
        </dl>
      )}
      {block.result && <p className="border-t border-slate-800 bg-cyan-500/5 px-3.5 py-2.5 text-[13px] font-medium text-cyan-200">= {block.result}</p>}
    </div>
  );
}
