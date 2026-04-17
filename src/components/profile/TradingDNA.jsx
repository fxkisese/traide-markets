import React from 'react';
import { TrendingUp, Target, Award, AlertTriangle, DollarSign, Clock } from 'lucide-react';

function DnaCell({ icon: Icon, label, value, sub, color = 'text-white' }) {
  return (
    <div className="p-4 bg-[#080c12] border border-slate-800/60 rounded-sm hover:border-slate-700/60 transition-all">
      <div className="flex items-center gap-1.5 mb-2">
        <Icon className="w-3 h-3 text-slate-700" />
        <span className="text-[8px] text-slate-700 uppercase tracking-widest">{label}</span>
      </div>
      <div className={`text-base font-bold font-mono ${color}`}>{value || '—'}</div>
      {sub && <div className="text-[9px] text-slate-600 mt-1">{sub}</div>}
    </div>
  );
}

export default function TradingDNA({ trades }) {
  const closed = (trades || []).filter(t => t.status === 'closed');
  if (closed.length === 0) return (
    <div className="p-6 bg-[#080c12] border border-slate-800/60 rounded-sm text-center">
      <div className="text-[10px] text-slate-700">Log trades to generate your Trading DNA</div>
    </div>
  );

  const wins = closed.filter(t => (t.pnl || 0) > 0);
  const winRate = Math.round((wins.length / closed.length) * 100);
  const winColor = winRate >= 55 ? 'text-emerald-400' : winRate >= 40 ? 'text-amber-400' : 'text-rose-400';

  // Avg RR
  const rrs = closed.filter(t => t.rr_ratio > 0).map(t => t.rr_ratio);
  const avgRR = rrs.length > 0 ? (rrs.reduce((a, b) => a + b, 0) / rrs.length).toFixed(1) : null;

  // Best setup
  const setupMap = {};
  closed.forEach(t => {
    if (!t.setup_type) return;
    if (!setupMap[t.setup_type]) setupMap[t.setup_type] = { wins: 0, total: 0 };
    setupMap[t.setup_type].total++;
    if ((t.pnl || 0) > 0) setupMap[t.setup_type].wins++;
  });
  const setups = Object.entries(setupMap).sort((a, b) => (b[1].wins / b[1].total) - (a[1].wins / a[1].total));
  const bestSetup = setups[0]?.[0];

  // Worst habit (most mentioned mistake)
  const mistakeWords = closed.flatMap(t => (t.mistakes || '').toLowerCase().split(/\W+/).filter(w => w.length > 4));
  const mistakeFreq = {};
  mistakeWords.forEach(w => mistakeFreq[w] = (mistakeFreq[w] || 0) + 1);
  const worstHabit = Object.entries(mistakeFreq).sort((a, b) => b[1] - a[1])[0]?.[0];

  // Best market by PnL
  const marketPnl = {};
  closed.forEach(t => {
    if (!t.symbol) return;
    marketPnl[t.symbol] = (marketPnl[t.symbol] || 0) + (t.pnl || 0);
  });
  const bestMarket = Object.entries(marketPnl).sort((a, b) => b[1] - a[1])[0]?.[0];

  // Best session by win rate
  const sessionMap = {};
  closed.forEach(t => {
    if (!t.session) return;
    if (!sessionMap[t.session]) sessionMap[t.session] = { wins: 0, total: 0 };
    sessionMap[t.session].total++;
    if ((t.pnl || 0) > 0) sessionMap[t.session].wins++;
  });
  const bestSession = Object.entries(sessionMap).sort((a, b) => (b[1].wins / b[1].total) - (a[1].wins / a[1].total))[0]?.[0];

  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <div className="w-1 h-4 bg-blue-500 rounded-full" />
        <h2 className="text-xs text-slate-300 font-semibold uppercase tracking-widest">Trading DNA</h2>
        <span className="text-[9px] text-slate-700 ml-1">Auto-computed from {closed.length} trades</span>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
        <DnaCell icon={TrendingUp} label="Win Rate" value={`${winRate}%`} sub={`${wins.length}W / ${closed.length - wins.length}L`} color={winColor} />
        <DnaCell icon={Target} label="Average R:R" value={avgRR ? `${avgRR}:1` : null} sub="Across valid trades" color="text-blue-400" />
        <DnaCell icon={Award} label="Best Setup" value={bestSetup} sub={setups[0] ? `${Math.round((setups[0][1].wins / setups[0][1].total) * 100)}% win rate` : null} color="text-emerald-400" />
        <DnaCell icon={AlertTriangle} label="Worst Habit" value={worstHabit ? `"${worstHabit}"` : null} sub="Recurring mistake" color="text-rose-400" />
        <DnaCell icon={DollarSign} label="Best Market" value={bestMarket} sub={bestMarket ? `$${(marketPnl[bestMarket] || 0).toFixed(0)} PnL` : null} color="text-amber-400" />
        <DnaCell icon={Clock} label="Best Session" value={bestSession} sub={bestSession ? `${Math.round((sessionMap[bestSession].wins / sessionMap[bestSession].total) * 100)}% WR` : null} color="text-purple-400" />
      </div>
    </div>
  );
}