import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, Eye, EyeOff, Settings2, Trash2, Plus } from 'lucide-react';
import { GROUPS, INDICATOR_LIST, INDICATORS, plotColor, plotWidth } from './indicators';
import { cn } from '../../../lib/utils';

/**
 * Panels drawn inside the chart (so they also work in full screen): the indicator library with a
 * search, and the inputs and style of one indicator on the chart.
 */
function Panel({ title, onClose, children, className }) {
  const box = useRef(null);
  useEffect(() => {
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', key, true);
    box.current?.querySelector('input, button')?.focus({ preventScroll: true });
    return () => window.removeEventListener('keydown', key, true);
  }, [onClose]);
  return (
    <div className="absolute inset-0 z-40 flex items-start justify-center bg-black/30 p-2 pt-8 sm:p-6" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={box} role="dialog" aria-label={title} className={cn('flex max-h-full w-full flex-col overflow-hidden rounded-xl border border-slate-800 bg-surface shadow-pop', className)}>
        <div className="flex items-center justify-between border-b border-slate-800 px-3 py-2.5">
          <h3 className="text-sm font-semibold text-slate-100">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1 text-slate-500 hover:bg-slate-800 hover:text-slate-200"><X className="h-4 w-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function IndicatorPicker({ onClose, onAdd, active, onToggle, onRemove, onSettings, hasVolume }) {
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return INDICATOR_LIST.filter((d) => !needle || d.name.toLowerCase().includes(needle) || d.short.toLowerCase().includes(needle) || d.group.toLowerCase().includes(needle));
  }, [q]);
  const counts = active.reduce((m, x) => ({ ...m, [x.id]: (m[x.id] || 0) + 1 }), {});
  return (
    <Panel title="Indicators" onClose={onClose} className="max-w-lg">
      <div className="border-b border-slate-800 p-2">
        <label className="flex items-center gap-2 rounded-lg bg-slate-900 px-2.5">
          <Search className="h-4 w-4 text-slate-500" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: RSI, MACD, Bollinger…" aria-label="Search indicators"
            className="h-9 w-full bg-transparent text-sm text-slate-100 outline-none placeholder:text-slate-500" />
        </label>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5">
        {!q && active.length > 0 && (
          <div className="mb-2">
            <div className="px-2 pb-1 pt-1.5 text-2xs font-semibold uppercase tracking-wide text-slate-500">On the chart</div>
            {active.map((x) => {
              const def = INDICATORS[x.id];
              return (
                <div key={x.uid} className="flex items-center gap-1 rounded-md px-2 py-1 text-sm hover:bg-slate-800/60">
                  <span className={cn('h-2.5 w-2.5 shrink-0 rounded-full')} style={{ background: plotColor(x, def.plots.find((p) => p.type !== 'hist') || def.plots[0]) }} />
                  <span className={cn('flex-1 truncate', x.hidden ? 'text-slate-500' : 'text-slate-200')}>{def.title(x.params)}</span>
                  <button type="button" title={x.hidden ? 'Show' : 'Hide'} onClick={() => onToggle(x.uid)} className="rounded p-1 text-slate-500 hover:text-slate-200">{x.hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}</button>
                  {(def.params.length > 0 || def.plots.length > 0) && <button type="button" title="Settings" onClick={() => onSettings(x.uid)} className="rounded p-1 text-slate-500 hover:text-slate-200"><Settings2 className="h-3.5 w-3.5" /></button>}
                  <button type="button" title="Remove" onClick={() => onRemove(x.uid)} className="rounded p-1 text-slate-500 hover:text-rose-400"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              );
            })}
          </div>
        )}
        {GROUPS.map((g) => {
          const items = list.filter((d) => d.group === g);
          if (!items.length) return null;
          return (
            <div key={g} className="mb-1">
              <div className="px-2 pb-1 pt-1.5 text-2xs font-semibold uppercase tracking-wide text-slate-500">{g}</div>
              {items.map((d) => (
                <button key={d.id} type="button" onClick={() => onAdd(d.id)}
                  className="group flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-slate-200 hover:bg-slate-800">
                  <span className="flex-1">{d.name} <span className="text-xs text-slate-500">{d.short !== d.name ? d.short : ''}</span></span>
                  {d.needsVolume && !hasVolume && <span className="text-2xs text-slate-500">needs volume</span>}
                  {counts[d.id] > 0 && <span className="rounded bg-blue-500/15 px-1.5 text-2xs text-blue-300">{counts[d.id]}</span>}
                  <Plus className="h-3.5 w-3.5 text-slate-600 group-hover:text-slate-300" />
                </button>
              ))}
            </div>
          );
        })}
        {!list.length && <p className="px-2 py-6 text-center text-sm text-slate-500">No indicator matches “{q}”.</p>}
      </div>
    </Panel>
  );
}

const WIDTHS = [1, 2, 3, 4];

export function IndicatorSettings({ inst, onClose, onChange, onReset }) {
  const def = INDICATORS[inst.id];
  const setParam = (key, v) => onChange({ ...inst, params: { ...inst.params, [key]: v } });
  return (
    <Panel title={def.name} onClose={onClose} className="max-w-sm">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-3">
        {def.params.length > 0 && (
          <div className="space-y-2">
            <div className="text-2xs font-semibold uppercase tracking-wide text-slate-500">Inputs</div>
            {def.params.map((p) => (
              <label key={p.key} className="flex items-center justify-between gap-3 text-sm text-slate-300">
                <span>{p.label}</span>
                {p.options ? (
                  <select value={inst.params[p.key]} onChange={(e) => setParam(p.key, e.target.value)} className="input h-8 w-32 py-0 text-sm">
                    {p.options.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                ) : (
                  <input type="number" inputMode="decimal" value={inst.params[p.key]} min={p.min} max={p.max} step={p.step || 1}
                    onChange={(e) => { const v = Number(e.target.value); if (Number.isFinite(v) && e.target.value !== '') setParam(p.key, Math.min(p.max ?? Infinity, Math.max(p.min ?? -Infinity, v))); }}
                    className="input h-8 w-24 py-0 text-right text-sm" />
                )}
              </label>
            ))}
          </div>
        )}
        <div className="space-y-2">
          <div className="text-2xs font-semibold uppercase tracking-wide text-slate-500">Style</div>
          {def.plots.map((p) => (
            <div key={p.key} className="flex items-center justify-between gap-3 text-sm text-slate-300">
              <span>{p.label}</span>
              <span className="flex items-center gap-2">
                {!p.colorOf && (
                  <input type="color" aria-label={`${p.label} colour`} value={/^#[0-9a-f]{6}$/i.test(plotColor(inst, p)) ? plotColor(inst, p) : '#2962ff'}
                    onChange={(e) => onChange({ ...inst, colors: { ...inst.colors, [p.key]: e.target.value } })}
                    className="h-7 w-9 cursor-pointer rounded border border-slate-700 bg-transparent p-0.5" />
                )}
                {p.type !== 'hist' && p.type !== 'dots' && (
                  <select aria-label={`${p.label} width`} value={plotWidth(inst, p)} onChange={(e) => onChange({ ...inst, widths: { ...inst.widths, [p.key]: Number(e.target.value) } })} className="input h-7 w-16 py-0 text-xs">
                    {WIDTHS.map((w) => <option key={w} value={w}>{w}px</option>)}
                  </select>
                )}
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between border-t border-slate-800 px-3 py-2">
        <button type="button" onClick={onReset} className="text-xs text-slate-400 hover:text-slate-200">Reset to defaults</button>
        <button type="button" onClick={onClose} className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500">Done</button>
      </div>
    </Panel>
  );
}
