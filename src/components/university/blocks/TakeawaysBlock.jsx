import { CheckCircle2 } from 'lucide-react';
import { inline } from './TextBlock';

export default function TakeawaysBlock({ block }) {
  return (
    <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3.5">
      <p className="label mb-2 !text-emerald-300">Key takeaways</p>
      <ul className="space-y-1.5">
        {(block.items || []).map((it, i) => (
          <li key={i} className="flex gap-2 text-[13px] leading-6 text-slate-200">
            <CheckCircle2 className="mt-1 h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <span>{inline(it, `t${i}`)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
