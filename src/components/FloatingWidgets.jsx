import { useEffect, useId, useRef, useState } from 'react';
import { Clock, Plus, X } from 'lucide-react';
import MarketSessionsClock, { sessionStates, fmtDuration } from './market/MarketSessionsClock';
import { useTradeLog } from './journal/TradeLogProvider';
import { cn } from '../lib/utils';

const short = (s) => s.name.replace(/ \(.*\)$/, '');
const soonest = (list) => [...list].sort((a, b) => a.minutesToChange - b.minutesToChange)[0];

/** Bottom-right on every page: market sessions (a pill that opens the full clock) and "Log trade". */
export default function FloatingWidgets() {
  return (
    <div className="fab-stack pointer-events-none fixed z-[45] flex items-end gap-2">
      <SessionsWidget />
      <LogTradeButton />
    </div>
  );
}

function useNow(ms) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), ms); return () => clearInterval(id); }, [ms]);
  return now;
}

function SessionsWidget() {
  const [open, setOpen] = useState(false);
  const now = useNow(15_000);
  const root = useRef(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    const onDown = (e) => { if (!root.current?.contains(e.target)) setOpen(false); };
    window.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => { window.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onDown); };
  }, [open]);

  const states = sessionStates(now);
  const openNow = states.filter((s) => s.isOpen);
  const closing = soonest(openNow);
  const next = soonest(states.filter((s) => !s.isOpen));
  const label = openNow.length ? `${openNow.map(short).join(' · ')} open` : 'Markets closed';
  const countdown = closing ? `${short(closing)} closes in ${fmtDuration(closing.minutesToChange)}`
    : next ? `${short(next)} opens in ${fmtDuration(next.minutesToChange)}` : '';

  return (
    <div ref={root} className="pointer-events-auto">
      {open && (
        <div id={panelId} role="dialog" aria-label="Market sessions"
          className="card absolute bottom-full right-0 mb-2 w-[min(22rem,calc(100vw-1.5rem))] animate-fadeUp overflow-y-auto bg-surface p-4 shadow-pop"
          style={{ maxHeight: 'calc(100dvh - 10rem)' }}>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close market sessions"
            className="absolute right-2 top-2 z-[1] rounded-full p-1.5 text-slate-500 transition hover:bg-slate-800 hover:text-slate-200">
            <X className="h-3.5 w-3.5" />
          </button>
          <MarketSessionsClock compact />
        </div>
      )}
      <button type="button" data-tour="float-sessions" onClick={() => setOpen((o) => !o)}
        aria-expanded={open} aria-controls={open ? panelId : undefined} title={countdown || 'Market sessions'}
        className="flex h-11 items-center gap-2 rounded-full border border-slate-800 bg-surface px-3.5 text-xs shadow-pop transition hover:border-slate-700">
        <span className={cn('h-2 w-2 shrink-0 rounded-full', openNow.length ? 'bg-emerald-400' : 'bg-slate-500')} />
        <span className={cn('max-w-[9.5rem] truncate font-medium sm:max-w-[16rem]', openNow.length ? 'text-slate-100' : 'text-slate-400')}>{label}</span>
        <span className="hidden items-center gap-1 text-2xs text-slate-500 md:flex"><Clock className="h-3 w-3" />{countdown}</span>
      </button>
    </div>
  );
}

function LogTradeButton() {
  const { openLog } = useTradeLog();
  return (
    <button type="button" data-tour="float-log-trade" onClick={() => openLog()} aria-label="Log trade" title="Log trade"
      className="pointer-events-auto flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-primary px-3.5 text-[13px] font-semibold text-primary-fg shadow-pop transition hover:bg-primary-hover active:scale-95 sm:px-4">
      <Plus className="h-5 w-5 sm:h-4 sm:w-4" strokeWidth={2.5} />
      <span className="hidden sm:inline">Log trade</span>
    </button>
  );
}
