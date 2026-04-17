// ── Psychology Analytics Engine ──────────────────────────────────────────────

/**
 * Detect revenge trades: trade entered within 20 min of a losing trade close
 */
export function detectRevengeTrades(trades) {
  const closed = [...trades].filter(t => t.status === 'closed' && t.exit_date).sort(
    (a, b) => new Date(a.exit_date) - new Date(b.exit_date)
  );
  const revenge = [];
  for (let i = 1; i < closed.length; i++) {
    const prev = closed[i - 1];
    const curr = closed[i];
    if ((prev.pnl || 0) < 0 && curr.entry_date) {
      const gap = (new Date(curr.entry_date) - new Date(prev.exit_date)) / 60000;
      if (gap >= 0 && gap <= 20) revenge.push(curr.id);
    }
  }
  return revenge;
}

/**
 * Detect rapid-fire trades: 3+ trades within 10 minutes
 */
export function detectRapidFire(trades) {
  const sorted = [...trades].filter(t => t.entry_date).sort(
    (a, b) => new Date(a.entry_date) - new Date(b.entry_date)
  );
  const rapid = new Set();
  for (let i = 0; i < sorted.length - 2; i++) {
    const gap = (new Date(sorted[i + 2].entry_date) - new Date(sorted[i].entry_date)) / 60000;
    if (gap <= 10) [sorted[i].id, sorted[i+1].id, sorted[i+2].id].forEach(id => rapid.add(id));
  }
  return [...rapid];
}

/**
 * Compute Emotional Stability Index (0–100)
 * Based on variance of intensity + impulse over time
 */
export function computeESI(logs) {
  if (logs.length < 3) return null;
  const intensities = logs.map(l => l.intensity || 5);
  const mean = intensities.reduce((s, v) => s + v, 0) / intensities.length;
  const variance = intensities.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / intensities.length;
  const esi = Math.round(Math.max(0, Math.min(100, 100 - variance * 5)));
  return esi;
}

/**
 * Compute Discipline Score (0–100)
 * Based on checklist completion + lack of rule breaks
 */
export function computeDisciplineScore(trades, revengeTrades, rapidFireTrades) {
  const closed = trades.filter(t => t.status === 'closed');
  if (closed.length === 0) return null;
  const withChecklist = closed.filter(t => t.checklist_completed?.length > 0).length;
  const checklistPct = withChecklist / closed.length;
  const ruleBreakRate = (revengeTrades.length + rapidFireTrades.length) / Math.max(closed.length, 1);
  const score = Math.round(Math.min(100, (checklistPct * 60) + (Math.max(0, 1 - ruleBreakRate * 3) * 40)));
  return score;
}

/**
 * Compute Tilt Risk: Low / Medium / High
 * Based on last 3 trades + recent logs
 */
export function computeTiltRisk(trades, logs) {
  const recentTrades = [...trades].filter(t => t.status === 'closed')
    .sort((a, b) => new Date(b.exit_date || b.created_date) - new Date(a.exit_date || a.created_date))
    .slice(0, 3);
  const recentLogs = [...logs].sort((a, b) => new Date(b.date || b.created_date) - new Date(a.date || a.created_date)).slice(0, 3);

  const consecutiveLosses = (() => {
    let count = 0;
    for (const t of recentTrades) { if ((t.pnl || 0) < 0) count++; else break; }
    return count;
  })();

  const recentLossCount = recentTrades.filter(t => (t.pnl || 0) < 0).length;
  const avgRecentIntensity = recentLogs.length > 0
    ? recentLogs.reduce((s, l) => s + (l.intensity || 5), 0) / recentLogs.length : 5;

  const revenge = detectRevengeTrades(trades);
  const hasRecentRevenge = recentTrades.some(t => revenge.includes(t.id));

  if (consecutiveLosses >= 3 || hasRecentRevenge || avgRecentIntensity >= 7.5) return 'High';
  if (consecutiveLosses >= 2 || recentLossCount >= 2 || avgRecentIntensity >= 6) return 'Medium';
  return 'Low';
}

/**
 * Emotion → PnL heatmap data
 */
export function computeEmotionHeatmap(trades, logs) {
  const EMOTIONS = ['calm', 'confident', 'focused', 'anxious', 'frustrated', 'fearful', 'excited', 'unlogged'];
  const data = {};
  EMOTIONS.forEach(e => { data[e] = { wins: 0, total: 0, pnl: 0, rrs: [] }; });

  logs.forEach(log => {
    const emotion = log.pre_trade_emotion || 'unlogged';
    if (!data[emotion]) data[emotion] = { wins: 0, total: 0, pnl: 0, rrs: [] };
    if (log.trade_id) {
      const trade = trades.find(t => t.id === log.trade_id);
      if (trade && trade.status === 'closed') {
        data[emotion].total++;
        data[emotion].pnl += (trade.pnl || 0);
        if ((trade.pnl || 0) > 0) data[emotion].wins++;
        if (trade.rr_ratio) data[emotion].rrs.push(trade.rr_ratio);
      }
    }
  });

  return EMOTIONS.map(e => ({
    emotion: e,
    winRate: data[e].total > 0 ? Math.round((data[e].wins / data[e].total) * 100) : null,
    avgPnl: data[e].total > 0 ? data[e].pnl / data[e].total : null,
    avgRR: data[e].rrs.length > 0 ? (data[e].rrs.reduce((s, v) => s + v, 0) / data[e].rrs.length).toFixed(1) : null,
    trades: data[e].total,
  })).filter(e => e.trades > 0);
}

/**
 * Rule breaks analysis
 */
export function computeRuleBreaks(trades, logs) {
  const closed = trades.filter(t => t.status === 'closed');
  const revenge = detectRevengeTrades(trades);
  const rapid = detectRapidFire(trades);

  const noChecklist = closed.filter(t => !t.checklist_completed?.length);
  const highRiskTrades = closed.filter(t => {
    // We detect high risk by large losses relative to avg
    const pnls = closed.map(x => x.pnl || 0).filter(p => p < 0);
    const avgLoss = pnls.length ? pnls.reduce((s, v) => s + Math.abs(v), 0) / pnls.length : 0;
    return (t.pnl || 0) < 0 && Math.abs(t.pnl || 0) > avgLoss * 2;
  });

  const breaks = [
    { id: 'revenge', label: 'Revenge Trading', count: revenge.length, lostR: revenge.length * -0.8, icon: '🔄', color: 'text-rose-400', border: 'border-rose-900/30' },
    { id: 'rapid', label: 'Rapid-Fire Entries', count: rapid.length, lostR: rapid.length * -0.5, icon: '⚡', color: 'text-amber-400', border: 'border-amber-900/30' },
    { id: 'no_checklist', label: 'Skipped Checklist', count: noChecklist.length, lostR: null, icon: '📋', color: 'text-blue-400', border: 'border-blue-900/30' },
    { id: 'oversize', label: 'Outsized Loss', count: highRiskTrades.length, lostR: highRiskTrades.reduce((s, t) => s + (t.pnl || 0), 0), icon: '💸', color: 'text-purple-400', border: 'border-purple-900/30' },
  ];

  return breaks.filter(b => b.count > 0);
}