import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { format } from 'date-fns';

const FILTERS = ['all', '7d', '30d'];

function SessionBadge({ label, color }) {
  return (
    <span className={`text-[8px] px-1.5 py-0.5 rounded-sm font-mono ${color}`}>{label}</span>
  );
}

export default function SessionSidebar({ conversations, selected, onSelect, onCreate, loading }) {
  const [filter, setFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');

  const cutoff = filter === '7d' ? 7 : filter === '30d' ? 30 : null;

  const filtered = conversations.filter(c => {
    if (cutoff) {
      const created = new Date(c.metadata?.created_at || c.created_date);
      if (created < new Date(Date.now() - cutoff * 86400000)) return false;
    }
    if (typeFilter === 'reviewed') return c.metadata?.reviewed;
    if (typeFilter === 'not_reviewed') return !c.metadata?.reviewed;
    return true;
  });

  return (
    <div className="w-56 flex-shrink-0 flex flex-col border-r border-slate-800/60 bg-[#080c12]">
      <div className="px-3 py-3 border-b border-slate-800/60">
        <div className="text-[9px] text-slate-700 uppercase tracking-widest mb-0.5">Traide Markets</div>
        <div className="text-sm font-bold text-white">Coach OS</div>
      </div>

      <div className="p-2.5 border-b border-slate-800/60">
        <button onClick={onCreate}
          className="w-full flex items-center justify-center gap-1.5 py-2 bg-blue-600/20 border border-blue-700/40 rounded-sm text-blue-400 hover:bg-blue-600/30 text-[10px] font-medium transition-all">
          <Plus className="w-3 h-3" /> New Session
        </button>
      </div>

      <div className="px-2.5 py-2 border-b border-slate-800/60 space-y-1.5">
        <div className="flex gap-1">
          {FILTERS.map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={`flex-1 py-0.5 text-[8px] border rounded-sm transition-all ${filter === f ? 'border-slate-600 text-slate-300' : 'border-slate-800 text-slate-700'}`}>
              {f}
            </button>
          ))}
        </div>
        <div className="flex gap-1">
          {[['all', 'All'], ['reviewed', '✓ Done'], ['not_reviewed', '⏳ New']].map(([v, l]) => (
            <button key={v} onClick={() => setTypeFilter(v)}
              className={`flex-1 py-0.5 text-[8px] border rounded-sm transition-all ${typeFilter === v ? 'border-slate-600 text-slate-300' : 'border-slate-800 text-slate-700'}`}>
              {l}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden py-1.5 space-y-0.5 px-1.5">
        {loading ? (
          <div className="text-[9px] text-slate-700 text-center py-4">Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="text-[9px] text-slate-700 text-center py-4">No sessions</div>
        ) : filtered.map(c => {
          const isActive = selected === c.id;
          const meta = c.metadata || {};
          const pnl = meta.session_pnl;
          const reviewed = meta.reviewed;
          const tilt = meta.tilt_risk;
          const ruleBreaks = meta.rule_breaks;
          return (
            <button key={c.id} onClick={() => onSelect(c.id)}
              className={`w-full text-left px-2.5 py-2.5 rounded-sm border transition-all ${isActive ? 'bg-blue-600/10 border-blue-600/30 text-white' : 'border-transparent hover:bg-slate-800/40 text-slate-400'}`}>
              <div className="text-[10px] font-medium truncate mb-1">{meta.name || 'Session'}</div>
              <div className="text-[8px] text-slate-700 mb-1.5">
                {meta.created_at ? format(new Date(meta.created_at), 'MMM d, yyyy') : ''}
              </div>
              <div className="flex flex-wrap gap-1">
                {pnl !== undefined && (
                  <SessionBadge
                    label={`${pnl >= 0 ? '+' : ''}$${Number(pnl).toFixed(0)}`}
                    color={pnl >= 0 ? 'bg-emerald-950/50 text-emerald-500' : 'bg-rose-950/50 text-rose-500'}
                  />
                )}
                {ruleBreaks > 0 && <SessionBadge label={`${ruleBreaks} breaks`} color="bg-amber-950/50 text-amber-500" />}
                {tilt && tilt !== 'Low' && <SessionBadge label={`${tilt} tilt`} color={tilt === 'High' ? 'bg-rose-950/50 text-rose-400' : 'bg-amber-950/50 text-amber-400'} />}
                {reviewed && <SessionBadge label="✓ Reviewed" color="bg-slate-800/60 text-slate-500" />}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
