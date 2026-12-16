import { Target, ArrowRight } from 'lucide-react';
import { Button } from '../../ui';
import { DRILLS, APPLY_LINKS } from '../../../lib/lessonSchema';
import { inline } from './TextBlock';

/** Where an apply block leads: a Practice drill or an app page. */
export function applyTarget(block) {
  if (block.drill) {
    const d = DRILLS.find((x) => x.value === block.drill);
    return { href: `/TradingUniversity?tab=practice&drill=${encodeURIComponent(block.drill)}`, label: d ? `Practice: ${d.label}` : 'Open practice' };
  }
  if (block.link) {
    const l = APPLY_LINKS.find((x) => x.value === block.link);
    return { href: block.link, label: `Open ${l?.label || block.link.replace(/^\//, '')}` };
  }
  return null;
}

/** "Apply it" task. onGo(href) navigates (the lesson closes first); without it the button is shown inactive (preview). */
export default function ApplyBlock({ block, onGo }) {
  const target = applyTarget(block);
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-purple-500/30 bg-purple-500/5 p-3.5 sm:flex-row sm:items-center">
      <Target className="hidden h-5 w-5 shrink-0 text-purple-400 sm:block" />
      <div className="min-w-0 flex-1">
        <p className="label !text-purple-300">Apply it</p>
        <p className="mt-0.5 text-[13px] leading-6 text-slate-200">{inline(block.text || '', 'a')}</p>
      </div>
      {target && (
        <Button variant="subtle" size="sm" className="shrink-0" disabled={!onGo} onClick={() => onGo?.(target.href)} title={onGo ? undefined : `Opens ${target.href} for learners`}>
          {target.label} <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  );
}
