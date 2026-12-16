import { Lightbulb, AlertTriangle, XOctagon, MapPin } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { inline } from './TextBlock';

const TONES = {
  tip: { icon: Lightbulb, label: 'Tip', cls: 'border-blue-500/30 bg-blue-500/5', ic: 'text-blue-400' },
  warning: { icon: AlertTriangle, label: 'Watch out', cls: 'border-amber-500/30 bg-amber-500/5', ic: 'text-amber-400' },
  mistake: { icon: XOctagon, label: 'Common mistake', cls: 'border-rose-500/30 bg-rose-500/5', ic: 'text-rose-400' },
  kenya: { icon: MapPin, label: 'Kenya note', cls: 'border-emerald-500/30 bg-emerald-500/5', ic: 'text-emerald-400' },
};

export default function CalloutBlock({ block }) {
  const t = TONES[block.tone] || TONES.tip;
  const Icon = t.icon;
  return (
    <aside className={cn('flex gap-3 rounded-xl border p-3.5', t.cls)}>
      <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', t.ic)} />
      <div className="min-w-0 text-[13px] leading-6 text-slate-300">
        <p className="font-semibold text-slate-100">{block.title || t.label}</p>
        {block.text && <p className="mt-0.5 whitespace-pre-line">{inline(block.text, 'c')}</p>}
      </div>
    </aside>
  );
}
