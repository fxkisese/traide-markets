import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

function getSessionStatus() {
  const hour = new Date().getUTCHours();
  if (hour >= 0 && hour < 2) return { session: 'Asian Session', color: 'text-amber-400', dot: 'bg-amber-500' };
  if (hour >= 7 && hour < 12) return { session: 'London Session', color: 'text-blue-400', dot: 'bg-blue-500' };
  if (hour >= 12 && hour < 16) return { session: 'NY/London Overlap', color: 'text-emerald-400', dot: 'bg-emerald-500' };
  if (hour >= 13 && hour < 21) return { session: 'New York Session', color: 'text-purple-400', dot: 'bg-purple-500' };
  return { session: 'Off-Hours', color: 'text-slate-500', dot: 'bg-slate-700' };
}

export default function MarketPulse() {
  const [collapsed, setCollapsed] = useState(false);
  const { session, color, dot } = getSessionStatus();

  return (
    <div className="mx-3 mb-2 bg-slate-800/40 border border-slate-700/40 rounded-sm">
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="w-full flex items-center justify-between px-3 py-2 hover:bg-slate-800/60 transition-colors"
      >
        <div className="flex items-center gap-1.5">
          <div className={`w-1.5 h-1.5 rounded-full ${dot} animate-pulse`} />
          <span className="text-[9px] text-slate-500 uppercase tracking-widest font-semibold">Market Pulse</span>
        </div>
        {collapsed ? <ChevronDown className="w-3 h-3 text-slate-700" /> : <ChevronUp className="w-3 h-3 text-slate-700" />}
      </button>

      {!collapsed && (
        <div className="px-3 pb-2.5 space-y-1">
          <div className="flex items-center justify-between py-0.5">
            <span className="text-[9px] text-slate-600 uppercase tracking-widest">Session</span>
            <span className={`text-[10px] font-mono font-semibold ${color}`}>{session}</span>
          </div>
          <div className="flex items-center justify-between py-0.5">
            <span className="text-[9px] text-slate-600 uppercase tracking-widest">Status</span>
            <span className="text-[10px] font-mono text-white">Active</span>
          </div>
        </div>
      )}
    </div>
  );
}