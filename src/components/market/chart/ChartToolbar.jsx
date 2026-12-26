import { useEffect, useRef, useState } from 'react';
import {
  MousePointer2, TrendingUp, MoveUpRight, Slash, Minus, ArrowRightToLine, SeparatorVertical, Equal, AlignVerticalSpaceAround,
  Square, Type, ArrowBigUp, ArrowBigDown, Ruler, TrendingDown, Magnet, Eye, EyeOff, Trash2,
} from 'lucide-react';
import { cn } from '../../../lib/utils';

/** The drawing tools down the chart's left side, grouped as on TradingView; a group remembers its last tool. */
const GROUPS = [
  { id: 'cursor', tools: [{ id: 'cursor', label: 'Cursor', icon: MousePointer2 }] },
  {
    id: 'lines',
    tools: [
      { id: 'trend', label: 'Trend line', icon: TrendingUp, key: 'Alt+T' },
      { id: 'ray', label: 'Ray', icon: MoveUpRight },
      { id: 'extended', label: 'Extended line', icon: Slash },
      { id: 'hline', label: 'Horizontal line', icon: Minus, key: 'Alt+H' },
      { id: 'hray', label: 'Horizontal ray', icon: ArrowRightToLine, key: 'Alt+J' },
      { id: 'vline', label: 'Vertical line', icon: SeparatorVertical, key: 'Alt+V' },
      { id: 'channel', label: 'Parallel channel', icon: Equal },
    ],
  },
  { id: 'fib', tools: [{ id: 'fib', label: 'Fib retracement', icon: AlignVerticalSpaceAround, key: 'Alt+F' }] },
  {
    id: 'shapes',
    tools: [
      { id: 'rect', label: 'Rectangle', icon: Square },
      { id: 'text', label: 'Text', icon: Type },
      { id: 'arrowUp', label: 'Arrow up', icon: ArrowBigUp },
      { id: 'arrowDown', label: 'Arrow down', icon: ArrowBigDown },
    ],
  },
  {
    id: 'measure',
    tools: [
      { id: 'long', label: 'Long position', icon: TrendingUp, tone: 'text-emerald-400' },
      { id: 'short', label: 'Short position', icon: TrendingDown, tone: 'text-rose-400' },
      { id: 'measure', label: 'Measure', icon: Ruler },
    ],
  },
];
export const TOOL_KEYS = { t: 'trend', h: 'hline', j: 'hray', v: 'vline', f: 'fib' };

const Btn = ({ active, title, onClick, children, className, ...rest }) => (
  <button type="button" title={title} aria-label={title} aria-pressed={active} onClick={onClick}
    className={cn('grid h-8 w-8 place-items-center rounded-md transition-colors', active ? 'bg-blue-500/15 text-blue-400' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100', className)} {...rest}>
    {children}
  </button>
);

export default function ChartToolbar({ tool, onTool, magnet, onMagnet, hidden, onHidden, onClear, count = 0 }) {
  const [last, setLast] = useState({ lines: 'trend', shapes: 'rect', measure: 'long' });
  const [open, setOpen] = useState(null);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!box.current?.contains(e.target)) setOpen(null); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  // A tool picked by keyboard shortcut becomes its group's tool too.
  useEffect(() => {
    const g = GROUPS.find((x) => x.tools.length > 1 && x.tools.some((t) => t.id === tool));
    if (g && last[g.id] !== tool) setLast((l) => ({ ...l, [g.id]: tool }));
  }, [tool]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (g, t) => { if (g.tools.length > 1) setLast((l) => ({ ...l, [g.id]: t })); onTool(t); setOpen(null); };

  return (
    <div ref={box} className="relative z-20 flex w-9 shrink-0 flex-col items-center gap-0.5 border-r border-slate-800/70 py-1">
      {GROUPS.map((g) => {
        const current = g.tools.find((t) => t.id === (last[g.id] || g.tools[0].id)) || g.tools[0];
        const active = g.tools.some((t) => t.id === tool);
        const Icon = current.icon;
        return (
          <div key={g.id} className="group relative">
            <Btn active={active} title={`${current.label}${current.key ? ` (${current.key})` : ''}`} onClick={() => pick(g, current.id)}>
              <Icon className={cn('h-4 w-4', current.tone)} />
            </Btn>
            {g.tools.length > 1 && (
              <button type="button" aria-label={`More ${g.id} tools`} onClick={() => setOpen(open === g.id ? null : g.id)}
                className="absolute -right-0.5 bottom-0 h-3 w-3 text-slate-600 hover:text-slate-200">
                <svg viewBox="0 0 6 6" className="h-full w-full"><path d="M5 1 L5 5 L1 5 Z" fill="currentColor" /></svg>
              </button>
            )}
            {open === g.id && (
              <div className="absolute left-full top-0 z-30 ml-1 w-48 rounded-lg border border-slate-800 bg-surface p-1 shadow-pop">
                {g.tools.map((t) => {
                  const TIcon = t.icon;
                  return (
                    <button key={t.id} type="button" onClick={() => pick(g, t.id)}
                      className={cn('flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs', t.id === tool ? 'bg-blue-500/15 text-blue-300' : 'text-slate-300 hover:bg-slate-800')}>
                      <TIcon className={cn('h-4 w-4 shrink-0', t.tone)} />
                      <span className="flex-1">{t.label}</span>
                      {t.key && <span className="text-2xs text-slate-500">{t.key}</span>}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
      <div className="my-1 h-px w-5 bg-slate-800" />
      <Btn active={magnet} title={magnet ? 'Magnet on: points snap to open, high, low, close' : 'Magnet: snap points to candle prices'} onClick={() => onMagnet(!magnet)}>
        <Magnet className="h-4 w-4" />
      </Btn>
      <Btn active={hidden} title={hidden ? 'Show drawings' : 'Hide drawings'} onClick={() => onHidden(!hidden)}>
        {hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </Btn>
      <Btn title={count ? `Remove all drawings (${count})` : 'No drawings'} onClick={onClear} disabled={!count} className="disabled:opacity-40 disabled:hover:bg-transparent">
        <Trash2 className="h-4 w-4" />
      </Btn>
    </div>
  );
}
