import React from 'react';

function ScoreBar({ label, score, color = 'bg-blue-500' }) {
  const pct = Math.min(100, Math.max(0, score));
  const textColor = pct >= 70 ? 'text-emerald-400' : pct >= 45 ? 'text-amber-400' : 'text-rose-400';
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[10px] text-slate-400">{label}</span>
        <span className={`text-[10px] font-mono font-bold ${textColor}`}>{pct}%</span>
      </div>
      <div className="h-1 bg-slate-800 rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-700 ${pct >= 70 ? 'bg-emerald-500' : pct >= 45 ? 'bg-amber-500' : 'bg-rose-500'}`}
          style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default function PsychologyProfile({ trades }) {
  const closed = (trades || []).filter(t => t.status === 'closed');
  if (closed.length < 5) return (
    <div className="p-6 bg-[#080c12] border border-slate-800/60 rounded-sm text-center">
      <div className="text-[10px] text-slate-700">Log 5+ trades to generate your Psychological Profile</div>
    </div>
  );

  const wins = closed.filter(t => (t.pnl || 0) > 0);
  const winRate = wins.length / closed.length;
  const losses = closed.filter(t => (t.pnl || 0) < 0);

  // Discipline: % of trades with checklist completed
  const withChecklist = closed.filter(t => t.checklist_completed?.length > 0).length;
  const discipline = Math.round((withChecklist / closed.length) * 100);

  // Patience: % of trades that hit TP (pnl > 0 and rr_ratio >= target)
  const tpHits = closed.filter(t => (t.pnl || 0) > 0 && (t.rr_ratio || 0) >= 2).length;
  const patience = Math.round(Math.min(100, (tpHits / Math.max(closed.length, 1)) * 100 * 2));

  // Emotional stability: inverse of % trades with "fear/fomo/revenge" keywords
  const emotional = closed.filter(t => {
    const text = ((t.notes || '') + (t.mistakes || '') + (t.emotions || []).join(' ')).toLowerCase();
    return /fear|fomo|revenge|panic|angry|frustrated/.test(text);
  }).length;
  const stability = Math.round(100 - (emotional / closed.length) * 100);

  // Overtrading: if > 3 trades/day on average
  const days = new Set(closed.map(t => t.entry_date?.slice(0, 10)).filter(Boolean)).size || 1;
  const avgPerDay = closed.length / days;
  const overtrading = Math.round(Math.min(100, avgPerDay * 25));

  // Revenge: consecutive losses from mistakes
  const revengeKeywords = closed.filter(t => /revenge|FOMO|emotional|impulsive/i.test((t.mistakes || '') + (t.notes || ''))).length;
  const revengePct = Math.round((revengeKeywords / closed.length) * 100);

  const riskBehavior = revengePct > 40 ? 'High Risk' : revengePct > 20 ? 'Moderate' : 'Disciplined';
  const riskColor = revengePct > 40 ? 'text-rose-400' : revengePct > 20 ? 'text-amber-400' : 'text-emerald-400';

  return (
    <div>
      <div className="mb-3 flex items-center gap-2">
        <div className="w-1 h-4 bg-purple-500 rounded-full" />
        <h2 className="text-xs text-slate-300 font-semibold uppercase tracking-widest">Psychological Profile</h2>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 bg-[#080c12] border border-slate-800/60 rounded-sm space-y-3">
          <ScoreBar label="Discipline" score={discipline} />
          <ScoreBar label="Patience (TP hits)" score={patience} />
          <ScoreBar label="Emotional Stability" score={stability} />
        </div>
        <div className="p-4 bg-[#080c12] border border-slate-800/60 rounded-sm space-y-3">
          <ScoreBar label="Overtrading Risk" score={overtrading} />
          <ScoreBar label="Revenge Trading Risk" score={revengePct} />
          <div className="pt-2 border-t border-slate-800/40">
            <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-1">Risk Behavior</div>
            <div className={`text-sm font-bold font-mono ${riskColor}`}>{riskBehavior}</div>
          </div>
        </div>
      </div>
    </div>
  );
}