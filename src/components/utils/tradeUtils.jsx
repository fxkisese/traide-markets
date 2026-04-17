/**
 * ANALYTICS ENGINE - Single source of truth
 * All metrics are computed dynamically from raw trade data.
 * Nothing is read from stored/cached aggregate fields.
 */

/**
 * Normalize a trade so derived fields are computed, not read from storage.
 * - win: derived from pnl > 0 (never trust stored boolean)
 * - checklist_score: computed from checklist_completed.length
 */
export function normalizeTrade(trade) {
  return {
    ...trade,
    win: trade.status === 'closed' ? (trade.pnl ?? 0) > 0 : null,
  };
}

export function normalizeTrades(trades) {
  return trades.map(normalizeTrade);
}

/**
 * Compute aggregate stats from a list of trades.
 * Only closed trades count toward win rate and P&L.
 */
export function computeStats(trades) {
  const closed = trades.filter(t => t.status === 'closed');
  const total = closed.length;
  const wins = closed.filter(t => (t.pnl ?? 0) > 0).length;
  const losses = total - wins;
  const winRate = total > 0 ? (wins / total) * 100 : 0;
  const totalPnL = closed.reduce((sum, t) => sum + (t.pnl ?? 0), 0);

  const winAmounts = closed.filter(t => (t.pnl ?? 0) > 0).map(t => t.pnl);
  const lossAmounts = closed.filter(t => (t.pnl ?? 0) <= 0).map(t => Math.abs(t.pnl ?? 0));

  const avgWin = winAmounts.length > 0 ? winAmounts.reduce((a, b) => a + b, 0) / winAmounts.length : 0;
  const avgLoss = lossAmounts.length > 0 ? lossAmounts.reduce((a, b) => a + b, 0) / lossAmounts.length : 0;
  const profitFactor = avgLoss > 0 ? avgWin / avgLoss : 0;

  const largestWin = winAmounts.length > 0 ? Math.max(...winAmounts) : 0;
  const largestLoss = lossAmounts.length > 0 ? Math.max(...lossAmounts) : 0;

  const byQuality = ['A+', 'A', 'B', 'C', 'D'].reduce((acc, q) => {
    acc[q] = closed.filter(t => t.trade_quality === q).length;
    return acc;
  }, {});

  return { total, wins, losses, winRate, totalPnL, avgWin, avgLoss, profitFactor, largestWin, largestLoss, byQuality };
}

/**
 * Group closed trades by a field and compute aggregated metrics.
 */
export function groupByField(trades, field) {
  const closed = trades.filter(t => t.status === 'closed');
  const groups = {};
  closed.forEach(t => {
    const key = t[field] || 'Unknown';
    if (!groups[key]) groups[key] = [];
    groups[key].push(t);
  });
  return Object.entries(groups).map(([key, gt]) => {
    const wins = gt.filter(t => (t.pnl ?? 0) > 0).length;
    const pnl = gt.reduce((s, t) => s + (t.pnl ?? 0), 0);
    return {
      name: key,
      trades: gt.length,
      wins,
      losses: gt.length - wins,
      winRate: gt.length > 0 ? (wins / gt.length) * 100 : 0,
      pnl,
    };
  }).sort((a, b) => b.pnl - a.pnl);
}

/**
 * Build equity curve from sorted closed trades.
 */
export function computeEquityCurve(trades, accountSize = 1) {
  return trades
    .filter(t => t.status === 'closed' && t.entry_date)
    .sort((a, b) => new Date(a.entry_date) - new Date(b.entry_date))
    .reduce((acc, trade, idx) => {
      const prev = idx > 0 ? acc[idx - 1].cumulative : 0;
      const cumulative = prev + (trade.pnl ?? 0);
      acc.push({
        date: trade.entry_date,
        pnl: trade.pnl ?? 0,
        cumulative,
        cumulativePercent: accountSize > 0 ? (cumulative / accountSize) * 100 : 0,
        tradeNumber: idx + 1,
      });
      return acc;
    }, []);
}

/**
 * Compute drawdown series from equity curve data.
 */
export function computeDrawdown(equityCurve) {
  let highWaterMark = 0;
  return equityCurve.map(point => {
    highWaterMark = Math.max(highWaterMark, point.cumulative);
    return {
      date: point.date,
      cumulative: point.cumulative,
      drawdown: point.cumulative - highWaterMark,
    };
  });
}

/**
 * Compute checklist score dynamically. Never stored on the trade.
 */
export function computeChecklistScore(completedIds = [], totalActiveItems = 0) {
  if (totalActiveItems === 0) return 0;
  return Math.round((completedIds.length / totalActiveItems) * 100);
}

/**
 * Detect potential duplicate trades (same symbol + account + entry_price + direction within 1 minute).
 */
export function detectDuplicates(trades) {
  const dupes = [];
  for (let i = 0; i < trades.length; i++) {
    for (let j = i + 1; j < trades.length; j++) {
      const a = trades[i], b = trades[j];
      if (
        a.symbol === b.symbol &&
        a.account_id === b.account_id &&
        a.entry_price === b.entry_price &&
        a.direction === b.direction &&
        a.entry_date && b.entry_date &&
        Math.abs(new Date(a.entry_date) - new Date(b.entry_date)) < 60000
      ) {
        dupes.push([a.id, b.id]);
      }
    }
  }
  return dupes;
}