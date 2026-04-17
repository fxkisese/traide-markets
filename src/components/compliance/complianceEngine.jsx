// ── Prop Firm Compliance Engine ────────────────────────────────────────────
// Derives ALL compliance metrics dynamically from raw trade data.

export const PROP_FIRM_TEMPLATES = {
  ftmo: {
    name: 'FTMO',
    profit_target_phase1: 10,
    profit_target_phase2: 5,
    max_drawdown_percent: 10,
    daily_drawdown_percent: 5,
    min_trading_days: 4,
    trailing_drawdown: false,
  },
  myforexfunds: {
    name: 'MyForexFunds',
    profit_target_phase1: 8,
    profit_target_phase2: 5,
    max_drawdown_percent: 12,
    daily_drawdown_percent: 5,
    min_trading_days: 5,
    trailing_drawdown: false,
  },
  fivepercenters: {
    name: '5%ers',
    profit_target_phase1: 6,
    profit_target_phase2: 6,
    max_drawdown_percent: 6,
    daily_drawdown_percent: 4,
    min_trading_days: 3,
    trailing_drawdown: false,
  },
  alphacapital: {
    name: 'Alpha Capital',
    profit_target_phase1: 10,
    profit_target_phase2: 5,
    max_drawdown_percent: 8,
    daily_drawdown_percent: 4,
    min_trading_days: 5,
    trailing_drawdown: false,
  },
};

/** Compute all prop firm compliance metrics from account + trades */
export function computeCompliance(account, trades) {
  const startBalance = account.size || 10000;
  const closedTrades = trades.filter(t => t.status === 'closed');

  // Equity curve sorted by date
  const sorted = [...closedTrades].filter(t => t.entry_date)
    .sort((a, b) => new Date(a.entry_date) - new Date(b.entry_date));

  const totalPnL = sorted.reduce((s, t) => s + (t.pnl || 0), 0);
  const currentBalance = startBalance + totalPnL;

  // ── Highest equity (for trailing drawdown) ──
  let runningEquity = startBalance;
  let highestEquity = startBalance;
  const equityHistory = sorted.map(t => {
    runningEquity += t.pnl || 0;
    if (runningEquity > highestEquity) highestEquity = runningEquity;
    return { date: t.entry_date, equity: runningEquity, peak: highestEquity };
  });

  // ── Max Drawdown ──
  const ddBase = account.trailing_drawdown ? highestEquity : startBalance;
  const maxDDAllowed = startBalance * ((account.max_drawdown_percent || 10) / 100);
  const currentDD = Math.max(0, ddBase - currentBalance);
  const ddRemaining = Math.max(0, maxDDAllowed - currentDD);
  const ddUsagePct = maxDDAllowed > 0 ? Math.min((currentDD / maxDDAllowed) * 100, 100) : 0;
  const minAllowedBalance = ddBase - maxDDAllowed;

  // ── Daily Drawdown ──
  const dailyDDAllowed = startBalance * ((account.daily_drawdown_percent || 5) / 100);
  const today = new Date().toDateString();
  const todayTrades = sorted.filter(t => t.entry_date && new Date(t.entry_date).toDateString() === today);
  const todayLoss = Math.abs(Math.min(0, todayTrades.reduce((s, t) => s + (t.pnl || 0), 0)));
  const dailyRemaining = Math.max(0, dailyDDAllowed - todayLoss);
  const dailyUsagePct = dailyDDAllowed > 0 ? Math.min((todayLoss / dailyDDAllowed) * 100, 100) : 0;

  // ── Profit Targets ──
  const p1Target = startBalance * ((account.profit_target_phase1 || 10) / 100);
  const p2Target = startBalance * ((account.profit_target_phase2 || 5) / 100);
  const p1Progress = p1Target > 0 ? Math.min((totalPnL / p1Target) * 100, 100) : 0;
  const p2Progress = p2Target > 0 ? Math.min((totalPnL / p2Target) * 100, 100) : 0;
  const p1Remaining = Math.max(0, p1Target - totalPnL);
  const p2Remaining = Math.max(0, p2Target - totalPnL);

  // ── Trading Days ──
  const tradingDays = new Set(sorted.filter(t => t.entry_date).map(t =>
    new Date(t.entry_date).toDateString()
  ));
  const tradingDayCount = tradingDays.size;
  const minDays = account.min_trading_days || 4;
  const daysRemaining = Math.max(0, minDays - tradingDayCount);

  // ── Status ──
  const isViolated = currentBalance <= minAllowedBalance || account.manual_breach;
  const isPassed = (
    !isViolated &&
    totalPnL >= (account.demo_type === '2phase' ? p2Target : p1Target) &&
    tradingDayCount >= minDays
  );
  const is2PhaseP1Done = account.demo_type === '2phase' && totalPnL >= p1Target && !isViolated;

  let accountStatus = 'ACTIVE';
  if (isViolated) accountStatus = 'VIOLATED';
  else if (isPassed) accountStatus = 'PASSED';
  else if (ddUsagePct >= 90 || dailyUsagePct >= 90) accountStatus = 'AT RISK';
  else if (ddUsagePct >= 70 || dailyUsagePct >= 70) accountStatus = 'WARNING';

  // ── Health Score ──
  const ddScore = Math.max(0, 100 - ddUsagePct);
  const dailyScore = Math.max(0, 100 - dailyUsagePct);
  const progressScore = Math.min(100, Math.max(0, p1Progress));
  const daysScore = minDays > 0 ? Math.min(100, (tradingDayCount / minDays) * 100) : 100;
  const revengeScore = (() => {
    let rc = 0;
    for (let i = 0; i < sorted.length - 1; i++) {
      if ((sorted[i].pnl || 0) < 0) {
        const gap = (new Date(sorted[i + 1]?.entry_date) - new Date(sorted[i]?.entry_date)) / 60000;
        if (gap < 30) rc++;
      }
    }
    return Math.max(0, 100 - rc * 20);
  })();
  const healthScore = Math.round(
    ddScore * 0.30 + dailyScore * 0.25 + progressScore * 0.20 + daysScore * 0.15 + revengeScore * 0.10
  );

  // ── Pass Probability ──
  const daysLeft = Math.max(1, 30 - tradingDayCount); // assume 30-day window
  const dailyPnLNeeded = p1Remaining / daysLeft;
  const avgDailyPnL = tradingDayCount > 0 ? totalPnL / tradingDayCount : 0;
  const passProbability = (() => {
    if (isViolated) return 0;
    if (isPassed) return 100;
    if (avgDailyPnL <= 0 && totalPnL < 0) return Math.max(5, 30 - ddUsagePct);
    const projectedPnL = totalPnL + (avgDailyPnL * daysLeft);
    const targetRatio = projectedPnL / p1Target;
    const ddSafety = (100 - ddUsagePct) / 100;
    return Math.round(Math.min(95, Math.max(5, targetRatio * 60 * ddSafety)));
  })();

  // ── Suggested Max Position Risk ──
  const suggestedRisk = Math.min(dailyRemaining * 0.10, ddRemaining * 0.05);

  // ── Violation Log ──
  const violations = [];
  let runEq = startBalance;
  let runDailyBase = startBalance;
  let runDailyDate = null;
  for (const t of sorted) {
    const tDate = new Date(t.entry_date).toDateString();
    if (tDate !== runDailyDate) {
      runDailyBase = runEq;
      runDailyDate = tDate;
    }
    runEq += t.pnl || 0;
    const dailyLoss = runDailyBase - runEq;
    const totalDD = ddBase - runEq;
    if (dailyLoss >= dailyDDAllowed * 0.8) {
      violations.push({
        date: t.entry_date,
        rule: 'Daily Drawdown',
        value: dailyLoss,
        limit: dailyDDAllowed,
        pct: (dailyLoss / dailyDDAllowed) * 100,
        status: dailyLoss >= dailyDDAllowed ? 'VIOLATED' : 'WARNING',
      });
    }
    if (totalDD >= maxDDAllowed * 0.8) {
      violations.push({
        date: t.entry_date,
        rule: 'Max Drawdown',
        value: totalDD,
        limit: maxDDAllowed,
        pct: (totalDD / maxDDAllowed) * 100,
        status: totalDD >= maxDDAllowed ? 'VIOLATED' : 'WARNING',
      });
    }
  }
  // Deduplicate by day+rule
  const dedupedViolations = violations.reduce((acc, v) => {
    const key = `${new Date(v.date).toDateString()}-${v.rule}-${v.status}`;
    if (!acc.find(x => `${new Date(x.date).toDateString()}-${x.rule}-${x.status}` === key)) acc.push(v);
    return acc;
  }, []).slice(-15).reverse();

  return {
    startBalance, currentBalance, totalPnL, highestEquity, equityHistory,
    // drawdown
    maxDDAllowed, currentDD, ddRemaining, ddUsagePct, minAllowedBalance, ddBase,
    // daily
    dailyDDAllowed, todayLoss, dailyRemaining, dailyUsagePct,
    // profit targets
    p1Target, p2Target, p1Progress, p2Progress, p1Remaining, p2Remaining,
    // days
    tradingDayCount, minDays, daysRemaining,
    // status
    accountStatus, isViolated, isPassed, is2PhaseP1Done,
    // health + probability
    healthScore, passProbability,
    // risk
    suggestedRisk,
    // log
    violations: dedupedViolations,
  };
}