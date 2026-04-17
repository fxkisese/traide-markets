import React, { useState, useRef } from 'react';
import { Search, X } from 'lucide-react';
import { createPageUrl } from '../../utils';
import { useNavigate } from 'react-router-dom';

const SEARCH_INDEX = [
  { label: 'Dashboard', type: 'page', path: 'Home' },
  { label: 'Journal', type: 'page', path: 'Journal' },
  { label: 'Analytics', type: 'page', path: 'Analytics' },
  { label: 'Compliance', type: 'page', path: 'Compliance' },
  { label: 'Knowledge Base', type: 'page', path: 'KnowledgeBase' },
  { label: 'Checklist', type: 'page', path: 'Checklist' },
  { label: 'Psychology', type: 'page', path: 'Psychology' },
  { label: 'Coach AI', type: 'page', path: 'Coach' },
  { label: 'Stock Analyzer', type: 'page', path: 'StockAnalyzer' },
  { label: 'Intelligence Lab', type: 'page', path: 'IntelligenceLab' },
  { label: 'Trading OS', type: 'page', path: 'TradingOS' },
  { label: 'Supply & Demand zones', type: 'concept', path: 'KnowledgeBase' },
  { label: 'Liquidity sweeps', type: 'concept', path: 'KnowledgeBase' },
  { label: 'Drawdown rules', type: 'concept', path: 'Compliance' },
  { label: 'Risk management', type: 'concept', path: 'KnowledgeBase' },
  { label: 'Market Scanner', type: 'tool', path: 'TradingOS' },
  { label: 'Strategy detector', type: 'tool', path: 'TradingOS' },
  { label: 'Weekly report', type: 'tool', path: 'TradingOS' },
];

const typeColors = {
  page: 'text-blue-400',
  concept: 'text-amber-400',
  tool: 'text-emerald-400',
};

export default function SidebarSearch({ onClose }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const inputRef = useRef(null);
  const navigate = useNavigate();

  const results = query.length > 1
    ? SEARCH_INDEX.filter(i => i.label.toLowerCase().includes(query.toLowerCase())).slice(0, 6)
    : [];

  const go = (path) => {
    navigate(createPageUrl(path));
    setQuery('');
    setOpen(false);
    onClose?.();
  };

  return (
    <div className="relative px-3 pb-2">
      <div className="flex items-center gap-2 px-2.5 py-2 bg-slate-800/60 border border-slate-700/50 rounded-sm">
        <Search className="w-3 h-3 text-slate-600 flex-shrink-0" />
        <input
          ref={inputRef}
          value={query}
          onChange={e => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder="Search Traide..."
          className="flex-1 bg-transparent text-[11px] text-slate-300 placeholder-slate-700 focus:outline-none"
        />
        {query && (
          <button onClick={() => { setQuery(''); setOpen(false); }}>
            <X className="w-3 h-3 text-slate-600 hover:text-slate-400" />
          </button>
        )}
      </div>

      {open && results.length > 0 && (
        <div className="absolute left-3 right-3 top-full mt-1 bg-slate-900 border border-slate-700/60 rounded-sm shadow-xl z-50">
          {results.map((r, i) => (
            <button key={i} onClick={() => go(r.path)}
              className="w-full flex items-center justify-between px-3 py-2 hover:bg-slate-800 transition-colors text-left">
              <span className="text-[11px] text-slate-300">{r.label}</span>
              <span className={`text-[9px] uppercase tracking-widest ${typeColors[r.type]}`}>{r.type}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}