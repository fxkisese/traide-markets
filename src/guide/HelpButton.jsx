import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { HelpCircle, PlayCircle, LifeBuoy, RotateCcw, CheckCircle2 } from 'lucide-react';
import { useGuide } from './GuideProvider';
import { cn } from '../lib/utils';

/** The "?" in the top bar: tours for this page, the Help Center, and the welcome tour again. */
export default function HelpButton() {
  const guide = useGuide();
  const [open, setOpen] = useState(false);
  const btn = useRef(null);
  const menu = useRef(null);
  const id = useId();
  const tours = open && guide ? guide.toursForPage().slice(0, 4) : [];

  const items = () => [...(menu.current?.querySelectorAll('[role="menuitem"]') || [])];
  useEffect(() => {
    if (!open) return undefined;
    items()[0]?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); btn.current?.focus(); }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const all = items();
        const i = all.indexOf(document.activeElement);
        all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus();
      }
    };
    menu.current?.addEventListener('keydown', onKey);
    const m = menu.current;
    return () => m?.removeEventListener('keydown', onKey);
  }, [open]);

  if (!guide) return null;
  const run = (tourId) => { setOpen(false); guide.start(tourId); };
  const itemCls = 'flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[13px] text-slate-200 transition-colors hover:bg-slate-800 focus:bg-slate-800 focus:outline-none';

  return (
    <div className="relative">
      <button ref={btn} type="button" data-tour="topbar-help" onClick={() => setOpen((o) => !o)}
        className="grid h-9 w-9 place-items-center rounded-full text-slate-300 transition-colors hover:bg-slate-800"
        aria-label="Help and guided tours" aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined} title="Help">
        <HelpCircle className="h-4 w-4" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div ref={menu} id={id} role="menu" aria-label="Help"
            className="card absolute right-0 z-50 mt-2 w-[min(18rem,calc(100vw-1.5rem))] animate-fadeUp overflow-hidden bg-surface py-1 shadow-pop">
            {tours.length > 0 && (
              <>
                <p className="px-4 pb-1 pt-2 text-2xs font-medium uppercase tracking-wide text-slate-500">Show me how this page works</p>
                {tours.map((t) => (
                  <button key={t.id} type="button" role="menuitem" tabIndex={-1} className={itemCls} onClick={() => run(t.id)}>
                    <PlayCircle className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">{t.title}</span>
                    {guide.completed.has(t.id) && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-label="done" />}
                  </button>
                ))}
                <div className="my-1 border-t border-slate-800" />
              </>
            )}
            <Link to="/guide" role="menuitem" tabIndex={-1} className={itemCls} onClick={() => setOpen(false)}>
              <LifeBuoy className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />Open Help Center
            </Link>
            <button type="button" role="menuitem" tabIndex={-1} className={cn(itemCls)} onClick={() => run('welcome')}>
              <RotateCcw className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />Replay the welcome tour
            </button>
          </div>
        </>
      )}
    </div>
  );
}
