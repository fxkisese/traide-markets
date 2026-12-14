import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, CornerDownLeft, TrendingUp, ArrowRight } from 'lucide-react';
import { ALL_ROUTES } from '../nav';
import { NSE_STOCKS } from './nse/nseData';
import { useLivePrices } from './market/useLivePrice';
import { cn, fmtPct } from '../lib/utils';
import { useAuth } from '../lib/AuthContext';

export default function CommandPalette({ open, onClose }) {
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);
  const nav = useNavigate();
  const inputRef = useRef(null);
  const quotes = useLivePrices();
  const { isAdmin } = useAuth();

  useEffect(() => { if (open) { setQ(''); setI(0); setTimeout(() => inputRef.current?.focus(), 10); } }, [open]);

  const results = useMemo(() => {
    const s = q.toLowerCase().trim();
    const pages = ALL_ROUTES.filter((r) => (isAdmin || !r.admin) && (!s || r.label.toLowerCase().includes(s) || r.desc.toLowerCase().includes(s)))
      .map((r) => ({ type: 'page', key: r.path, label: r.label, sub: r.desc, icon: r.icon, go: r.path }));
    const stocks = NSE_STOCKS.filter((st) => s && (st.ticker.toLowerCase().includes(s) || st.name.toLowerCase().includes(s)))
      .slice(0, 6).map((st) => ({ type: 'stock', key: st.ticker, label: st.ticker, sub: st.name, go: `/StockAnalyzer?t=${st.ticker}` }));
    const actions = [
      { type: 'action', key: 'new-trade', label: 'Log a new trade', sub: 'Journal', go: '/Journal?new=1' },
      { type: 'action', key: 'new-nse', label: 'Log an NSE trade', sub: 'NSE Hub → Journal', go: '/NSEHub?tab=journal&new=1' },
      { type: 'action', key: 'ask', label: 'Ask the coach', sub: 'Coach AI', go: '/Coach' },
    ].filter((a) => !s || a.label.toLowerCase().includes(s));
    return [...stocks, ...actions, ...pages].slice(0, 12);
  }, [q, isAdmin]);

  useEffect(() => setI(0), [q]);

  if (!open) return null;
  const go = (r) => { nav(r.go); onClose(); };
  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(results.length - 1, x + 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(0, x - 1)); }
    if (e.key === 'Enter' && results[i]) go(results[i]);
    if (e.key === 'Escape') onClose();
  };

  return (
    <div className="fixed inset-0 z-[95] flex items-start justify-center px-4 pt-[12vh]">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="card relative w-full max-w-xl animate-fadeUp overflow-hidden bg-surface shadow-pop">
        <div className="flex items-center gap-3 border-b border-slate-800 px-4">
          <Search className="h-4 w-4 text-slate-500" />
          <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} placeholder="Search pages, NSE tickers, actions…" className="h-12 flex-1 bg-transparent text-sm text-slate-50 outline-none placeholder:text-slate-600" />
          <span className="kbd">ESC</span>
        </div>
        <div className="max-h-[52vh] overflow-y-auto p-1.5">
          {results.length === 0 && <p className="px-3 py-8 text-center text-xs text-slate-500">No results for “{q}”</p>}
          {results.map((r, idx) => {
            const qt = r.type === 'stock' ? quotes[r.key] : null;
            const Icon = r.icon || (r.type === 'stock' ? TrendingUp : ArrowRight);
            return (
              <button key={r.type + r.key} onMouseEnter={() => setI(idx)} onClick={() => go(r)}
                className={cn('flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition', idx === i ? 'bg-blue-500/10' : 'hover:bg-slate-800/40')}>
                <span className={cn('grid h-7 w-7 place-items-center rounded-md border', idx === i ? 'border-blue-500/30 bg-blue-500/10 text-blue-300' : 'border-slate-800 bg-slate-900 text-slate-500')}>
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium text-slate-100">{r.label}</p>
                  <p className="truncate text-2xs text-slate-500">{r.sub}</p>
                </div>
                {qt && (
                  <span className="text-right">
                    <span className="num block text-xs text-slate-200">{qt.price.toFixed(2)}</span>
                    <span className={cn('num text-2xs', qt.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{fmtPct(qt.changePct)}</span>
                  </span>
                )}
                <span className="label !text-xxs">{r.type}</span>
                {idx === i && <CornerDownLeft className="h-3.5 w-3.5 text-slate-500" />}
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-4 border-t border-slate-800 px-4 py-2 text-2xs text-slate-500">
          <span><span className="kbd">↑↓</span> navigate</span><span><span className="kbd">↵</span> open</span><span className="ml-auto">TRAIDE command</span>
        </div>
      </div>
    </div>
  );
}
