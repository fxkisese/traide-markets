import React, { useState } from 'react';
import { Plus, Edit2, Copy, Trash2, Star, ChevronDown, Check, X } from 'lucide-react';

export default function LayoutManager({ layouts, currentId, onCreate, onSwitch, onRename, onDuplicate, onDelete, onSetDefault }) {
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [newName, setNewName] = useState('');
  const [showNew, setShowNew] = useState(false);

  const current = layouts.find(l => l.id === currentId);

  return (
    <div className="relative">
      <button onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 px-3 py-1.5 border border-slate-800 bg-slate-900/60 rounded-sm text-xs text-slate-300 hover:border-slate-700 transition-all">
        <span className="max-w-[120px] truncate">{current?.name || 'No Layout'}</span>
        <ChevronDown className="w-3 h-3 text-slate-600 flex-shrink-0" />
      </button>

      {open && (
        <div className="absolute top-full left-0 mt-1 w-72 bg-[#0a0d13] border border-slate-800 rounded-sm shadow-2xl z-50">
          <div className="p-2 border-b border-slate-800">
            <div className="text-[9px] text-slate-700 uppercase tracking-widest px-1 mb-1">Saved Layouts</div>
            <div className="space-y-0.5 max-h-48 overflow-y-auto">
              {layouts.map(l => (
                <div key={l.id} className={`flex items-center gap-1 px-2 py-1.5 rounded-sm group ${l.id === currentId ? 'bg-slate-800/60' : 'hover:bg-slate-900'}`}>
                  {editingId === l.id ? (
                    <div className="flex items-center gap-1 flex-1">
                      <input value={editName} onChange={e => setEditName(e.target.value)}
                        className="flex-1 bg-transparent border-b border-slate-700 text-xs text-slate-300 focus:outline-none"
                        autoFocus onKeyDown={e => { if (e.key === 'Enter') { onRename(l.id, editName); setEditingId(null); }}} />
                      <button onClick={() => { onRename(l.id, editName); setEditingId(null); }}><Check className="w-3 h-3 text-emerald-500" /></button>
                      <button onClick={() => setEditingId(null)}><X className="w-3 h-3 text-slate-600" /></button>
                    </div>
                  ) : (
                    <>
                      <button onClick={() => { onSwitch(l.id); setOpen(false); }} className="flex-1 text-left text-xs text-slate-300 truncate">
                        {l.name}
                      </button>
                      {l.is_default && <Star className="w-2.5 h-2.5 text-amber-500 flex-shrink-0" />}
                      <div className="hidden group-hover:flex items-center gap-0.5">
                        <button onClick={() => { setEditName(l.name); setEditingId(l.id); }} className="p-0.5 text-slate-700 hover:text-slate-400"><Edit2 className="w-2.5 h-2.5" /></button>
                        <button onClick={() => onDuplicate(l.id)} className="p-0.5 text-slate-700 hover:text-slate-400"><Copy className="w-2.5 h-2.5" /></button>
                        <button onClick={() => onSetDefault(l.id)} className="p-0.5 text-slate-700 hover:text-amber-400"><Star className="w-2.5 h-2.5" /></button>
                        {layouts.length > 1 && (
                          <button onClick={() => onDelete(l.id)} className="p-0.5 text-slate-700 hover:text-rose-400"><Trash2 className="w-2.5 h-2.5" /></button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
          <div className="p-2">
            {showNew ? (
              <div className="flex items-center gap-1">
                <input value={newName} onChange={e => setNewName(e.target.value)}
                  placeholder="Layout name…"
                  className="flex-1 px-2 py-1 bg-slate-900 border border-slate-800 text-xs text-slate-300 rounded-sm focus:outline-none focus:border-slate-700 placeholder-slate-700"
                  autoFocus onKeyDown={e => { if (e.key === 'Enter' && newName) { onCreate(newName); setNewName(''); setShowNew(false); setOpen(false); }}} />
                <button onClick={() => { if (newName) { onCreate(newName); setNewName(''); setShowNew(false); setOpen(false); }}}
                  className="px-2 py-1 bg-blue-600 text-white text-xs rounded-sm">Add</button>
                <button onClick={() => setShowNew(false)} className="text-slate-700"><X className="w-3 h-3" /></button>
              </div>
            ) : (
              <button onClick={() => setShowNew(true)}
                className="flex items-center gap-1.5 w-full px-2 py-1.5 text-xs text-slate-600 hover:text-slate-400 transition-colors">
                <Plus className="w-3 h-3" /> New Layout
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}