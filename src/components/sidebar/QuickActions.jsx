import React, { useState } from 'react';
import { PlusCircle, BookOpen, MessageCircle, Radar, ChevronDown, ChevronUp } from 'lucide-react';
import { createPageUrl } from '../../utils';
import { useNavigate } from 'react-router-dom';

const ACTIONS = [
  { label: 'Log Trade', icon: PlusCircle, path: 'Journal', color: 'text-emerald-400 hover:bg-emerald-950/20 hover:border-emerald-800/40' },
  { label: 'Open Journal', icon: BookOpen, path: 'Journal', color: 'text-blue-400 hover:bg-blue-950/20 hover:border-blue-800/40' },
  { label: 'Ask Coach AI', icon: MessageCircle, path: 'Coach', color: 'text-purple-400 hover:bg-purple-950/20 hover:border-purple-800/40' },
  { label: 'Scan Market', icon: Radar, path: 'TradingOS', color: 'text-amber-400 hover:bg-amber-950/20 hover:border-amber-800/40' },
];

export default function QuickActions({ onClose }) {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();

  const go = (path) => {
    navigate(createPageUrl(path));
    onClose?.();
  };

  return (
    <div className="mx-3 mb-2 bg-slate-800/40 border border-slate-700/40 rounded-sm">
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="w-full flex items-center justify-between px-3 py-2 hover:bg-slate-800/60 transition-colors"
      >
        <span className="text-[9px] text-slate-500 uppercase tracking-widest font-semibold">Quick Actions</span>
        {collapsed ? <ChevronDown className="w-3 h-3 text-slate-700" /> : <ChevronUp className="w-3 h-3 text-slate-700" />}
      </button>

      {!collapsed && (
        <div className="px-2 pb-2 grid grid-cols-2 gap-1">
          {ACTIONS.map(a => {
            const Icon = a.icon;
            return (
              <button key={a.label} onClick={() => go(a.path)}
                className={`flex items-center gap-1.5 px-2 py-1.5 border border-transparent rounded-sm text-[9px] font-mono uppercase tracking-wide transition-all ${a.color}`}>
                <Icon className="w-3 h-3 flex-shrink-0" />
                {a.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}