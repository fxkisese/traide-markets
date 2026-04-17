import React from 'react';
import { computeESI, computeDisciplineScore, computeTiltRisk, detectRevengeTrades, detectRapidFire } from './psychologyEngine';

function MetricCard({ label, value, sub, color, badge }) {
  return (
    <div className="p-4 bg-[#080c12] border border-slate-800/60 rounded-sm hover:border-slate-700/50 transition-all">
      <div className="text-[8px] text-slate-700 uppercase tracking-widest mb-2">{label}</div>
      <div className={`text-2xl font-bold font-mono ${color}`}>{value ?? '—'}</div>
      {sub && <div className="text-[9px] text-slate-600 mt-1">{sub}</div>}
      {badge && (
        <div className={`mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[8px] font-semibold uppercase tracking-widest ${badge.style}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${badge.dot} animate-pulse`} />
          {badge.label}
        </div>
      )}
    </div>
  );
}

const TILT_STYLES = {
  Low:    { style: 'bg-emerald-950/30 text-emerald-400 border border-emerald-900/40', dot: 'bg-emerald-500' },
  Medium: { style: 'bg-amber-950/30 text-amber-400 border border-amber-900/40', dot: 'bg-amber-500' },
  High:   { style: 'bg-rose-950/30 text-rose-400 border border-rose-900/40', dot: 'bg-rose-500' },
};

export default function BehaviorMetrics({ trades, logs }) {
  const revenge = detectRevengeTrades(trades);
  const rapid = detectRapidFire(trades);
  const esi = computeESI(logs);
  const ds = computeDisciplineScore(trades, revenge, rapid);
  const tilt = computeTiltRisk(trades, logs);

  const esiColor = esi === null ? 'text-slate-600' : esi >= 70 ? 'text-emerald-400' : esi >= 45 ? 'text-amber-400' : 'text-rose-400';
  const dsColor = ds === null ? 'text-slate-600' : ds >= 70 ? 'text-emerald-400' : ds >= 45 ? 'text-amber-400' : 'text-rose-400';

  // Consistency streak
  const closed = [...trades].filter(t => t.status === 'closed').sort((a, b) => new Date(b.exit_date || b.created_date) - new Date(a.exit_date || a.created_date));
  let streak = 0;
  for (const t of closed) {
    if (revenge.includes(t.id)) break;
    streak++;
    if (streak >= 10) break;
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
      <MetricCard label="Emotional Stability" value={esi !== null ? esi : null} sub="ESI score" color={esiColor} />
      <MetricCard label="Discipline Score" value={ds !== null ? ds : null} sub="Checklist + rules" color={dsColor} />
      <MetricCard label="Tilt Risk" value={tilt}
        color={tilt === 'High' ? 'text-rose-400' : tilt === 'Medium' ? 'text-amber-400' : 'text-emerald-400'}
        badge={TILT_STYLES[tilt] ? { ...TILT_STYLES[tilt], label: `${tilt} Tilt` } : null}
        sub="Last 3 trades" />
      <MetricCard label="Clean Trade Streak" value={streak} sub="No rule breaks" color="text-blue-400" />
    </div>
  );
}