export function checkAccountBreach(account, trades) {
  if (!account || account.type === 'Live') {
    return { isBreached: false };
  }

  // Check for manual breach first
  if (account.manual_breach) {
    return {
      isBreached: true,
      breachType: 'manual',
      message: account.breach_reason || 'Account manually marked as breached',
      recommendations: [
        'Review the breach reason',
        'Contact support if needed',
        'Consider starting a new challenge'
      ]
    };
  }

  const accountTrades = trades.filter(t => t.account_id === account.id);
  
  // Calculate current balance and drawdown
  const totalPnL = accountTrades.reduce((sum, t) => sum + (t.pnl || 0), 0);
  const currentBalance = account.size + totalPnL;
  const highestBalance = account.highest_balance || account.size;
  
  // Max Drawdown Check
  if (account.max_drawdown_percent) {
    const maxDrawdownAmount = account.size * (account.max_drawdown_percent / 100);
    const currentDrawdown = account.size - currentBalance;
    const drawdownPercent = (currentDrawdown / account.size) * 100;
    
    if (currentBalance < (account.size - maxDrawdownAmount)) {
      return {
        isBreached: true,
        breachType: 'max_drawdown',
        currentDrawdown: drawdownPercent,
        limit: account.max_drawdown_percent,
        message: `Account balance has dropped below the maximum drawdown threshold of ${account.max_drawdown_percent}%.`,
        recommendations: [
          'Review your recent trades to identify mistakes',
          'Consider taking a break before starting a new challenge',
          'Focus on risk management in your next attempt'
        ]
      };
    }
  }

  // Daily Drawdown Check
  if (account.daily_drawdown_percent) {
    const today = new Date().toISOString().split('T')[0];
    const todayTrades = accountTrades.filter(t => {
      const tradeDate = t.entry_date ? new Date(t.entry_date).toISOString().split('T')[0] : null;
      return tradeDate === today;
    });
    
    const todayPnL = todayTrades.reduce((sum, t) => sum + (t.pnl || 0), 0);
    const dailyDrawdownAmount = account.size * (account.daily_drawdown_percent / 100);
    const dailyDrawdownPercent = Math.abs(todayPnL / account.size) * 100;
    
    if (todayPnL < -dailyDrawdownAmount) {
      return {
        isBreached: true,
        breachType: 'daily_drawdown',
        currentDrawdown: dailyDrawdownPercent,
        limit: account.daily_drawdown_percent,
        message: `Daily loss has exceeded the ${account.daily_drawdown_percent}% daily drawdown limit.`,
        recommendations: [
          'Stop trading for today',
          'Review what went wrong in today\'s trades',
          'Come back tomorrow with a clear mind'
        ]
      };
    }
  }

  // Trailing Drawdown Check
  if (account.trailing_drawdown && account.max_drawdown_percent) {
    const trailingDrawdownAmount = highestBalance * (account.max_drawdown_percent / 100);
    const currentDrawdown = highestBalance - currentBalance;
    const drawdownPercent = (currentDrawdown / highestBalance) * 100;
    
    if (currentBalance < (highestBalance - trailingDrawdownAmount)) {
      return {
        isBreached: true,
        breachType: 'trailing_drawdown',
        currentDrawdown: drawdownPercent,
        limit: account.max_drawdown_percent,
        message: `Account has breached the trailing drawdown limit of ${account.max_drawdown_percent}% from the highest balance.`,
        recommendations: [
          'Analyze your peak performance vs current state',
          'Identify where your edge was lost',
          'Reset and apply your lessons to the next challenge'
        ]
      };
    }
  }

  return { isBreached: false };
}

export function getAccountHealth(account, trades) {
  const breachDetails = checkAccountBreach(account, trades);
  
  if (breachDetails.isBreached) {
    return { status: 'breached', color: 'rose', ...breachDetails };
  }

  if (!account || account.type === 'Live') {
    return { status: 'active', color: 'blue' };
  }

  const accountTrades = trades.filter(t => t.account_id === account.id);
  const totalPnL = accountTrades.reduce((sum, t) => sum + (t.pnl || 0), 0);
  const currentBalance = account.size + totalPnL;
  
  // Check proximity to breach (warning zone)
  if (account.max_drawdown_percent) {
    const maxDrawdownAmount = account.size * (account.max_drawdown_percent / 100);
    const warningThreshold = maxDrawdownAmount * 0.75; // 75% of max DD
    const currentDrawdown = account.size - currentBalance;
    
    if (currentDrawdown > warningThreshold) {
      return { 
        status: 'warning', 
        color: 'amber',
        warningMessage: 'Approaching maximum drawdown limit'
      };
    }
  }

  return { status: 'active', color: 'emerald' };
}