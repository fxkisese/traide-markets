import React, { useState } from 'react';
import { Settings, RefreshCw, ChevronUp, ChevronDown, X, GripVertical } from 'lucide-react';
import { PANEL_TYPES } from './panelRegistry';

export default function PanelWrapper({
  panel, editMode, onRemove, onSettings, onRefresh,
  children, dragHandleProps, isRefreshing
}) {
  const [collapsed, setCollapsed] = useState(false);
  const meta = PANEL_TYPES[panel.type] || {};
  const Icon = meta.icon;

  return (
    <div className={`flex flex-col bg-[#0d1117] border rounded-sm transition-all h-full overflow-hidden
      ${editMode ? 'border-blue-900/60 ring-1 ring-blue-900/30' : 'border-slate-800/80'}
      ${panel.is_locked ? 'opacity-90' : ''}
    `}>
      {/* Panel Header */}
      <div className={`flex items-center gap-2 px-3 py-2 border-b border-slate-800/60 flex-shrink-0
        ${editMode ? 'bg-slate-900/60' : ''}`}>
        {editMode && !panel.is_locked && (
          <div {...dragHandleProps} className="cursor-grab active:cursor-grabbing text-slate-700 hover:text-slate-500 flex-shrink-0">
            <GripVertical className="w-3 h-3" />
          </div>
        )}
        {Icon && <Icon className="w-3 h-3 text-slate-600 flex-shrink-0" />}
        <span className="text-[9px] text-slate-500 uppercase tracking-widest font-semibold truncate flex-1">
          {meta.label || panel.type}
        </span>
        <div className="flex items-center gap-1 ml-auto flex-shrink-0">
          {onRefresh && (
            <button onClick={onRefresh} className="p-1 text-slate-700 hover:text-slate-400 transition-colors">
              <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
          )}
          {onSettings && (
            <button onClick={onSettings} className="p-1 text-slate-700 hover:text-slate-400 transition-colors">
              <Settings className="w-3 h-3" />
            </button>
          )}
          <button onClick={() => setCollapsed(c => !c)} className="p-1 text-slate-700 hover:text-slate-400 transition-colors">
            {collapsed ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
          </button>
          {editMode && (
            <button onClick={onRemove} className="p-1 text-slate-700 hover:text-rose-400 transition-colors">
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Panel Body */}
      {!collapsed && (
        <div className="flex-1 overflow-auto min-h-0 p-3">
          {children}
        </div>
      )}
    </div>
  );
}