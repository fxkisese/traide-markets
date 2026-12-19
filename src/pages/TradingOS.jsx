import { useEffect, useState } from 'react';
import { Boxes, Plus, X, ChevronLeft, ChevronRight, Save, LayoutTemplate, Maximize2, Minimize2 } from 'lucide-react';
import { Card, PageHeader, Button, Select, Dialog, Input, Badge } from '../components/ui';
import { PANELS } from '../components/dashboard/panelRegistry';
import { useEntityList, useEntityMutations } from '../lib/hooks';
import { useAuth } from '../lib/AuthContext';
import { cn } from '../lib/utils';

function PanelWrapper({ id, wide, onRemove, onMove, onToggleWide, first, last }) {
  const P = PANELS[id];
  if (!P) return null;
  return (
    <Card className={cn('group flex flex-col', wide && 'md:col-span-2')}>
      <div className="flex items-center gap-2 border-b border-slate-800/70 px-4 py-2.5">
        <P.icon className={cn('h-3.5 w-3.5', P.tone)} />
        <p className="text-xs font-semibold text-slate-200">{P.title}</p>
        <div className="ml-auto flex items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
          <button disabled={first} onClick={() => onMove(-1)} className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-slate-50 disabled:opacity-30" aria-label="Move left"><ChevronLeft className="h-3.5 w-3.5" /></button>
          <button disabled={last} onClick={() => onMove(1)} className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-slate-50 disabled:opacity-30" aria-label="Move right"><ChevronRight className="h-3.5 w-3.5" /></button>
          <button onClick={onToggleWide} className="hidden rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-slate-50 md:block" aria-label="Toggle width">{wide ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}</button>
          <button onClick={onRemove} className="rounded p-1 text-slate-500 hover:bg-rose-500/20 hover:text-rose-400" aria-label="Remove panel"><X className="h-3.5 w-3.5" /></button>
        </div>
      </div>
      <div className="flex-1 p-4"><P.C /></div>
    </Card>
  );
}

export default function TradingOS() {
  const { user } = useAuth();
  const { data: layouts = [] } = useEntityList('DashboardLayout');
  const { create, update } = useEntityMutations('DashboardLayout', { successMsg: { create: 'Layout created', update: 'Layout saved' } });
  const [activeId, setActiveId] = useState(null);
  const [panels, setPanels] = useState([]);
  const [wide, setWide] = useState({});
  const [drawer, setDrawer] = useState(false);
  const [newName, setNewName] = useState('');
  const [dirty, setDirty] = useState(false);
  const active = layouts.find((l) => l.id === activeId) || layouts.find((l) => l.is_default) || layouts[0];

  useEffect(() => { if (active) { setActiveId(active.id); setPanels(active.panels.map((p) => (typeof p === 'string' ? p : p.id))); setWide(Object.fromEntries(active.panels.filter((p) => p.wide).map((p) => [p.id, true]))); setDirty(false); } }, [active?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const change = (next) => { setPanels(next); setDirty(true); };
  const move = (i, d) => { const n = [...panels]; [n[i], n[i + d]] = [n[i + d], n[i]]; change(n); };
  const save = () => { update.mutate({ id: active.id, data: { panels: panels.map((id) => (wide[id] ? { id, wide: true } : id)) } }); setDirty(false); };

  return (
    <div className="space-y-4">
      <PageHeader icon={Boxes} eyebrow="Intelligence" title="Trading OS" subtitle="Compose your own command surface from modular panels" tone="blue"
        actions={<>
          <Select data-tour="os-layout" aria-label="Layout" className="w-44" value={active?.id ?? ''} onChange={(e) => setActiveId(e.target.value)} options={layouts.map((l) => ({ value: l.id, label: l.name }))} />
          <Button data-tour="os-add" icon={Plus} onClick={() => setDrawer(true)}>Add panel</Button>
          <Button data-tour="os-save" variant={dirty ? 'primary' : 'secondary'} icon={Save} disabled={!dirty} onClick={save}>Save</Button>
        </>} />

      <div data-tour="os-grid" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {panels.map((id, i) => (
          <PanelWrapper key={id} id={id} wide={wide[id]} first={i === 0} last={i === panels.length - 1}
            onRemove={() => change(panels.filter((p) => p !== id))} onMove={(d) => move(i, d)} onToggleWide={() => { setWide((w) => ({ ...w, [id]: !w[id] })); setDirty(true); }} />
        ))}
        <button onClick={() => setDrawer(true)} className="flex min-h-[180px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-800 text-xs text-slate-500 transition hover:border-blue-500/40 hover:bg-blue-500/[.03] hover:text-slate-300">
          <Plus className="h-5 w-5" />Add panel
        </button>
      </div>

      <Dialog open={drawer} onClose={() => setDrawer(false)} size="lg" icon={LayoutTemplate} title="Panel library" subtitle="Click to add. Hover a panel to reorder, resize or remove it.">
        <div data-tour="os-library" className="grid gap-2 sm:grid-cols-2">
          {Object.entries(PANELS).map(([id, P]) => {
            const on = panels.includes(id);
            return (
              <button key={id} disabled={on} onClick={() => change([...panels, id])} className={cn('flex items-center gap-3 rounded-xl border p-3 text-left transition', on ? 'border-slate-800 opacity-40' : 'border-slate-800 hover:border-blue-500/40 hover:bg-blue-500/5')}>
                <span className="grid h-9 w-9 place-items-center rounded-lg border border-slate-800 bg-slate-900"><P.icon className={cn('h-4 w-4', P.tone)} /></span>
                <span className="flex-1 text-[13px] font-medium text-slate-200">{P.title}</span>
                {on ? <Badge tone="slate">added</Badge> : <Plus className="h-4 w-4 text-slate-500" />}
              </button>
            );
          })}
        </div>
        <div className="mt-5 border-t border-slate-800 pt-4">
          <p className="label mb-2">New layout</p>
          <form data-tour="os-new-layout" className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!newName.trim()) return; create.mutate({ user_email: user.email, name: newName.trim(), panels: ['session', 'pnl', 'watchlist'], is_default: false }, { onSuccess: (l) => { setActiveId(l.id); setDrawer(false); } }); setNewName(''); }}>
            <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Morning prep" />
            <Button type="submit" variant="primary">Create</Button>
          </form>
        </div>
      </Dialog>
    </div>
  );
}
