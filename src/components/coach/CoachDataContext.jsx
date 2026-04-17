// Utility: build a rich context string from user data to inject into coach prompts
import { detectRevengeTrades, detectRapidFire, computeESI, computeDisciplineScore, computeTiltRisk } from '../psychology/psychologyEngine';

export function buildCoachContext({ trades, emotionLogs, accounts }) {
  const closed = trades.filter(t => t.status === 'closed');
  if (closed.length === 0) return '';

  const pnls = closed.map(t => t.pnl || 0);
  const wins = closed.filter(t => (t.pnl || 0) > 0);
  const losses = closed.filter(t => (t.pnl || 0) < 0);
  const winRate = closed.length ? Math.round((wins.length / closed.length) * 100) : 0;
  const totalPnl = pnls.reduce((s, v) => s + v, 0);
  const avgRR = closed.filter(t => t.rr_ratio).length
    ? (closed.filter(t => t.rr_ratio).reduce((s, t) => s + t.rr_ratio, 0) / closed.filter(t => t.rr_ratio).length).toFixed(1)
    : 'N/A';

  const revenge = detectRevengeTrades(trades);
  const rapid = detectRapidFire(trades);
  const esi = computeESI(emotionLogs);
  const ds = computeDisciplineScore(trades, revenge, rapid);
  const tilt = computeTiltRisk(trades, emotionLogs);

  const bySetup = {};
  closed.forEach(t => {
    const s = t.setup_type || 'Unknown';
    if (!bySetup[s]) bySetup[s] = { wins: 0, total: 0, pnl: 0 };
    bySetup[s].total++;
    bySetup[s].pnl += (t.pnl || 0);
    if ((t.pnl || 0) > 0) bySetup[s].wins++;
  });

  const setupSummary = Object.entries(bySetup)
    .map(([k, v]) => `${k}: ${v.total} trades, ${Math.round(v.wins/v.total*100)}% WR, $${v.pnl.toFixed(0)} PnL`)
    .join(' | ');

  const recentEmotions = emotionLogs.slice(0, 5).map(l => `${l.pre_trade_emotion || 'unlogged'} (intensity ${l.intensity})`).join(', ');

  return `\n\n[TRADER DATA CONTEXT — use this for all analysis]
Accounts: ${accounts.map(a => `${a.name} (${a.type}, $${a.size})`).join(', ')}
Total closed trades: ${closed.length}
Win rate: ${winRate}%
Total P&L: $${totalPnl.toFixed(2)}
Average RR: ${avgRR}
Revenge trades detected: ${revenge.length}
Rapid-fire trades detected: ${rapid.length}
Emotional Stability Index: ${esi ?? 'insufficient data'}
Discipline Score: ${ds ?? 'insufficient data'}
Current Tilt Risk: ${tilt}
Recent emotions: ${recentEmotions || 'none logged'}
Setup breakdown: ${setupSummary || 'no setup tags'}
[END CONTEXT]`;
}

export function buildSessionContext(sessionTrades, allContext) {
  const closed = sessionTrades.filter(t => t.status === 'closed');
  const pnl = closed.reduce((s, t) => s + (t.pnl || 0), 0);
  const wins = closed.filter(t => (t.pnl || 0) > 0).length;
  const wr = closed.length ? Math.round(wins / closed.length * 100) : 0;
  const symbols = [...new Set(closed.map(t => t.symbol))].join(', ');
  return `\n[SESSION DATA: ${closed.length} trades, P&L $${pnl.toFixed(2)}, WR ${wr}%, Symbols: ${symbols}]${allContext}`;
}