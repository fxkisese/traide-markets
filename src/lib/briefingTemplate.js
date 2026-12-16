/**
 * The dashboard briefing, built from facts only (live quotes + the user's journal). Used when no
 * language model is configured or it fails, and in demo mode. The server's Claude briefing gets
 * the same facts.
 */

const pct = (v) => (v == null || !Number.isFinite(v) ? '—' : `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(2)}%`);
const money = (v) => (v == null || !Number.isFinite(v) ? '—' : `${v >= 0 ? '+' : '−'}$${Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: 0 })}`);
const price = (q) => (q.price == null ? '—' : q.price.toLocaleString('en-US', { maximumFractionDigits: q.price >= 1000 ? 0 : q.price >= 10 ? 2 : 4 }));

/** Instruments in a list with a known move, biggest first. */
export const byMove = (list) => list.filter((q) => q && Number.isFinite(q.changePct)).sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct));

/**
 * facts: {
 *   focus: [{ symbol, label, price, changePct, status }],    watchlist / most-traded instruments
 *   overview: [{ ... }],                                     major indices, FX, gold, oil, BTC
 *   personalized: boolean,
 *   perf: { days, closed, net, winRate, profitFactor, best, worst, bestSymbol, worstSymbol } | null,
 * }
 */
export function briefingFromFacts(facts) {
  const lines = [];
  const overview = facts.overview.filter((q) => Number.isFinite(q.changePct));
  if (overview.length) {
    const parts = overview.slice(0, 6).map((q) => `${q.label} ${pct(q.changePct)}`);
    const risk = overview.filter((q) => ['US500', 'NAS100', 'BTCUSD'].includes(q.symbol));
    const tone = risk.length ? (risk.reduce((a, q) => a + q.changePct, 0) / risk.length > 0.3 ? 'Risk-on tone' : risk.reduce((a, q) => a + q.changePct, 0) / risk.length < -0.3 ? 'Risk-off tone' : 'Mixed tone') : 'Markets';
    lines.push(`**Market summary.** ${tone}: ${parts.join(', ')}.`);
  } else {
    lines.push('**Market summary.** Live prices are not available right now.');
  }

  const movers = byMove(facts.focus).slice(0, 3);
  if (movers.length) {
    const head = facts.personalized ? 'Your instruments' : 'Key movers';
    lines.push(`**${head}.** ${movers.map((q) => `${q.label} ${pct(q.changePct)} at ${price(q)}${q.status && q.status !== 'live' ? ' (delayed)' : ''}`).join('; ')}.`);
  }

  const p = facts.perf;
  if (!p || (!p.closed && !p.open)) {
    lines.push('**Your trading.** No trades logged yet. Log your first trade to get feedback on your performance here.');
  } else if (!p.closed) {
    lines.push(`**Your trading.** No closed trades in the last ${p.days} days${p.open ? `; ${p.open} position${p.open === 1 ? '' : 's'} still open` : ''}.`);
  } else {
    const first = `${p.closed} closed trade${p.closed === 1 ? '' : 's'} in ${p.days} days, net ${money(p.net)}, win rate ${Math.round(p.winRate ?? 0)}%`;
    let second = '';
    if (p.profitFactor != null && Number.isFinite(p.profitFactor) && p.profitFactor < 1) second = ' Losses are outweighing wins: review your stop placement before adding size.';
    else if (p.worst != null && p.worst < 0 && p.best != null && Math.abs(p.worst) > p.best * 1.5) second = ` Your largest loss${p.worstSymbol ? ` (${p.worstSymbol})` : ''} is well above your largest win; cut losers sooner.`;
    else if (p.winRate != null && p.winRate >= 55) second = ' Consistent execution; keep risk per trade unchanged.';
    lines.push(`**Your trading.** ${first}.${second}`);
  }
  return lines.join('\n\n');
}
