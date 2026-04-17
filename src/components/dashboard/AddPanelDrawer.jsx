import React from 'react';
import { X } from 'lucide-react';
import { PANEL_TYPES } from './panelRegistry';

export default function AddPanelDrawer({ onAdd, onClose, existingTypes }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-[#0a0d13] border border-slate-800 rounded-sm w-full max-w-md">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
          <div>
            <p className="text-[9px] text-slate-700 uppercase tracking-widest">Panel Library</p>
            <h3 className="text-sm font-semibold text-white mt-0.5">Add Panel</h3>
          </div>
          <button onClick={onClose} className="text-slate-700 hover:text-slate-400"><X className="w-4 h-4" /></button>
        </div>
        <div className="p-3 grid grid-cols-2 gap-2 max-h-80 overflow-y-auto">
          {Object.entries(PANEL_TYPES).map(([type, meta]) => {
            const Icon = meta.icon;
            return (
              <button key={type} onClick={() => { onAdd(type); onClose(); }}
                className="flex items-start gap-2.5 p-3 bg-slate-900/60 border border-slate-800 rounded-sm hover:border-slate-700 hover:bg-slate-900 transition-all text-left">
                <div className="p-1.5 bg-slate-800 rounded-sm flex-shrink-0">
                  <Icon className="w-3 h-3 text-slate-400" />
                </div>
                <div>
                  <div className="text-[10px] text-slate-300 font-semibold">{meta.label}</div>
                  <div className="text-[9px] text-slate-700 leading-tight mt-0.5">{meta.description}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}