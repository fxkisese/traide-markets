// ── Institutional Analytics Engine ────────────────────────────────────────
// Single source of truth for all computed metrics. Never stores duplicates.
// All values derived dynamically from raw trade records.

export function filterByRange(trades, range) {
  if (!range || range === 'all') return trades;
  const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
  const cutoff = new Date(Date.now() - days * 86400000);
  return trades.filter(t => t.entry_date && new Date(t.entry_date) >= cutoff);
}

export function computePerformance(closedTrades) {
  const trades = closedTrades.filter(t => t.status === 'closed');
  if (trades.length === 0) return {
    totalTrades: 0, wins: 0, losses: 0, winRate: 0,
    totalPnL: 0, avgWin: 0, avgLoss: 0, profitFactor: 0,
    expectancy: 0, avgRR: 0, largestWin: 0, largestLoss: 0,
    avgDurationMin: 0, grossWin: 0, grossLoss: 0
  };

  const wins = trades.filter(t => (t.pnl || 0) > 0);
  const losses = trades.filter(t => (t.pnl || 0) < 0);
  const totalPnL = trades.reduce((s, t) => s + (t.pnl || 0), 0);
  const grossWin = wins.reduce((s, t) => s + (t.pnl || 0), 0);
  const grossLoss = Math.abs(losses.reduce((s, t) => s + (t.pnl || 0), 0));
  const avgWin = wins.length > 0 ? grossWin / wins.length : 0;
  const avgLoss = losses.length > 0 ? grossLoss / losses.length : 0;
  const winRate = (wins.length / trades.length) * 100;
  const profitFactor = grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? Infinity : 0;
  const expectancy = ((winRate / 100) * avgWin) - ((1 - winRate / 100) * avgLoss);
  const avgRR = trades.filter(t => t.rr_ratio).reduce((s, t) => s + t.rr_ratio, 0) / (trades.filter(t => t.rr_ratio).length || 1);
  const largestWin = wins.length > 0 ? Math.max(...wins.map(t => t.pnl || 0)) : 0;
  const largestLoss = losses.length > 0 ? Math.abs(Math.min(...losses.map(t => t.pnl || 0))) : 0;

  const durations = trades.filter(t => t.entry_date && t.exit_date)
    .map(t => (new Date(t.exit_date) - new Date(t.entry_date)) / 60000);
  const avgDurationMin = durations.length > 0 ? durations.reduce((s, d) => s + d, 0) / durations.length : 0;

  return {
    totalTrades: trades.length, wins: wins.length, losses: losses.length,
    winRate, totalPnL, grossWin, grossLoss, avgWin, avgLoss,
    profitFactor, expectancy, avgRR, largestWin, largestLoss, avgDurationMin
  };
}

export function computeMaxDrawdown(closedTrades) {
  const sorted = [...closedTrades].filter(t => t.status === 'closed' && t.entry_date)
    .sort((a, b) => new Date(a.entry_date) - new Date(b.entry_date));
  let peak = 0, cum = 0, maxDD = 0;
  for (const t of sorted) {
    cum += t.pnl || 0;
    if (cum > peak) peak = cum;
    const dd = peak - cum;
    if (dd > maxDD) maxDD = dd;
  }
  return maxDD;
}

export function computeDailyPnL(closedTrades) {
  const today = new Date().toDateString();
  return closedTrades.filter(t =>
    t.status === 'closed' && t.entry_date && new Date(t.entry_date).toDateString() === today
  ).reduce((s, t) => s + (t.pnl || 0), 0);
}

export function computeEquityCurve(closedTrades) {
  const sorted = [...closedTrades].filter(t => t.status === 'closed' && t.entry_date)
    .sort((a, b) => new Date(a.entry_date) - new Date(b.entry_date));
  let cum = 0;
  return sorted.map(t => {
    cum += t.pnl || 0;
    return { date: t.entry_date, cumulative: +cum.toFixed(2) };
  });
}

// Behavioral analytics — detects patterns from trade data
export function computeBehavioral(allTrades) {
  const closed = allTrades.filter(t => t.status === 'closed');

  // Session performance
  const bySesssion = {};
  for (const t of closed) {
    const s = t.session || 'Unknown';
    if (!bySesssion[s]) bySesssion[s] = { pnl: 0, count: 0, wins: 0 };
    bySesssion[s].pnl += t.pnl || 0;
    bySesssion[s].count++;
    if ((t.pnl || 0) > 0) bySesssion[s].wins++;
  }

  // By setup
  const bySetup = {};
  for (const t of closed) {
    const s = t.setup_type || 'Unknown';
    if (!bySetup[s]) bySetup[s] = { pnl: 0, count: 0, wins: 0 };
    bySetup[s].pnl += t.pnl || 0;
    bySetup[s].count++;
    if ((t.pnl || 0) > 0) bySetup[s].wins++;
  }

  // Mistake frequency
  const mistakes = closed.flatMap(t => t.mistakes ? [t.mistakes] : []);
  const mistakeCount = mistakes.length;

  // Revenge trading: 2+ trades same session within 30min of a loss
  let revengeCount = 0;
  const sorted = [...closed].sort((a, b) => new Date(a.entry_date) - new Date(b.entry_date));
  for (let i = 0; i < sorted.length - 1; i++) {
    if ((sorted[i].pnl || 0) < 0 && sorted[i + 1]) {
      const gap = (new Date(sorted[i + 1].entry_date) - new Date(sorted[i].exit_date || sorted[i].entry_date)) / 60000;
      if (gap < 30) revengeCount++;
    }
  }

  // Most traded symbols
  const symbolFreq = {};
  for (const t of closed) {
    symbolFreq[t.symbol] = (symbolFreq[t.symbol] || 0) + 1;
  }
  const topSymbols = Object.entries(symbolFreq).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([sym]) => sym);

  return { bySesssion, bySetup, mistakeCount, revengeCount, topSymbols };
}

export function formatDuration(minutes) {
  if (minutes < 60) return `${Math.round(minutes)}m`;
  if (minutes < 1440) return `${Math.round(minutes / 60)}h ${Math.round(minutes % 60)}m`;
  return `${Math.round(minutes / 1440)}d`;
}

export function formatPnL(v, decimals = 2) {
  const abs = Math.abs(v).toFixed(decimals);
  return v >= 0 ? `+$${abs}` : `-$${abs}`;
}