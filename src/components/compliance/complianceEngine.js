import { groupBy, sum, localDateISO } from '../../lib/utils';

const isoWeek = (d) => {
  const date = new Date(d);
  const day = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - day + 3);
  const first = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  return `${date.getUTCFullYear()}-W${String(1 + Math.round(((date - first) / 864e5 - 3 + ((first.getUTCDay() + 6) % 7)) / 7)).padStart(2, '0')}`;
};

/**
 * Evaluates a trader's history against their own rules (from the User profile).
 * Returns per-rule adherence, a violation log, and a 0–100 health score.
 */
export function computeCompliance({ trades = [], nseTrades = [], user = {}, accounts = [] }) {
  const maxRisk = user.max_risk_per_trade ?? 2;
  const maxDaily = user.max_daily_loss ?? 5000;
  const maxWeekly = user.max_weekly_loss ?? 15000;
  const targetRR = user.target_rr ?? 2;
  const balance = user.account_balance_kes ?? 250000;
  const accSize = Object.fromEntries(accounts.map((a) => [a.id, a.size]));

  const closed = trades.filter((t) => t.status === 'closed' && t.pnl != null);
  const rules = [];
  const add = (r) => rules.push({ ...r, adherence: r.total ? (r.total - r.violations.length) / r.total : 1 });

  // 1. risk per trade
  add({
    id: 'risk', label: `Max ${maxRisk}% risk per trade`, weight: 3, category: 'Risk',
    total: closed.length,
    violations: closed.filter((t) => t.pnl < 0 && Math.abs(t.pnl) > ((accSize[t.account_id] ?? 100000) * maxRisk) / 100)
      .map((t) => ({ date: t.exit_date || t.entry_date, detail: `${t.symbol} loss $${Math.abs(t.pnl).toLocaleString()} exceeded ${maxRisk}% risk`, severity: 'high' })),
  });

  // 2. daily loss
  const byDay = groupBy(closed, (t) => localDateISO(t.exit_date || t.entry_date));
  const days = Object.entries(byDay);
  add({
    id: 'daily', label: `Daily loss ≤ $${maxDaily.toLocaleString()}`, weight: 3, category: 'Risk',
    total: days.length,
    violations: days.filter(([, v]) => sum(v, (t) => t.pnl) < -maxDaily).map(([d, v]) => ({ date: d, detail: `Day closed at $${sum(v, (t) => t.pnl).toLocaleString()}`, severity: 'high' })),
  });

  // 3. weekly loss
  const weeks = Object.entries(groupBy(closed, (t) => isoWeek(t.exit_date || t.entry_date)));
  add({
    id: 'weekly', label: `Weekly loss ≤ $${maxWeekly.toLocaleString()}`, weight: 2, category: 'Risk',
    total: weeks.length,
    violations: weeks.filter(([, v]) => sum(v, (t) => t.pnl) < -maxWeekly).map(([w, v]) => ({ date: w, detail: `Week ${w} net $${sum(v, (t) => t.pnl).toLocaleString()}`, severity: 'high' })),
  });

  // 4. planned RR
  const planned = trades.filter((t) => t.stop_loss && t.take_profit && t.entry_price);
  add({
    id: 'rr', label: `Planned R:R ≥ ${targetRR}:1`, weight: 2, category: 'Process',
    total: planned.length,
    violations: planned.filter((t) => Math.abs(t.take_profit - t.entry_price) / Math.abs(t.entry_price - t.stop_loss || 1) < targetRR)
      .map((t) => ({ date: t.entry_date, detail: `${t.symbol} planned at ${(Math.abs(t.take_profit - t.entry_price) / Math.abs(t.entry_price - t.stop_loss || 1)).toFixed(2)}R`, severity: 'medium' })),
  });

  // 5. checklist
  add({
    id: 'checklist', label: 'Checklist completed before entry', weight: 2, category: 'Process',
    total: trades.length,
    violations: trades.filter((t) => !t.checklist_completed).map((t) => ({ date: t.entry_date, detail: `${t.symbol} entered without checklist`, severity: 'medium' })),
  });

  // 6. overtrading
  const entriesByDay = Object.entries(groupBy(trades, (t) => (t.entry_date && localDateISO(t.entry_date))));
  add({
    id: 'overtrade', label: 'Max 3 trades per day', weight: 1.5, category: 'Discipline',
    total: entriesByDay.length,
    violations: entriesByDay.filter(([, v]) => v.length > 3).map(([d, v]) => ({ date: d, detail: `${v.length} trades taken`, severity: 'medium' })),
  });

  // 7. emotional trading
  const emoTagged = [...trades.map((t) => ({ d: t.entry_date, e: t.emotions, s: t.symbol })), ...nseTrades.map((t) => ({ d: t.trade_date, e: t.emotion_tag, s: t.ticker }))];
  add({
    id: 'emotion', label: 'No FOMO / revenge entries', weight: 2, category: 'Discipline',
    total: emoTagged.length,
    violations: emoTagged.filter((x) => ['fomo', 'revenge'].includes(x.e)).map((x) => ({ date: x.d, detail: `${x.s} entered on ${x.e}`, severity: 'medium' })),
  });

  // 8. NSE concentration
  const open = nseTrades.filter((t) => t.status !== 'closed');
  add({
    id: 'concentration', label: 'NSE position ≤ 25% of capital', weight: 1.5, category: 'Risk',
    total: nseTrades.length,
    violations: nseTrades.filter((t) => (t.total_value_kes ?? t.quantity * t.price_kes) > balance * 0.25).map((t) => ({ date: t.trade_date, detail: `${t.ticker} position KES ${Math.round(t.total_value_kes).toLocaleString()}`, severity: 'medium' })),
  });

  // 9. journaling
  add({
    id: 'journal', label: 'Every NSE trade has a written thesis', weight: 1, category: 'Process',
    total: nseTrades.length,
    violations: nseTrades.filter((t) => (t.reasoning || '').trim().length < 20).map((t) => ({ date: t.trade_date, detail: `${t.ticker} logged without reasoning`, severity: 'low' })),
  });

  const wsum = sum(rules, (r) => r.weight);
  const score = Math.round((sum(rules, (r) => r.adherence * r.weight) / wsum) * 100);
  const status = score >= 80 ? 'Disciplined' : score >= 62 ? 'Caution' : 'At risk';
  for (const r of rules) r.status = r.adherence >= 0.95 ? 'pass' : r.adherence >= 0.8 ? 'warn' : 'fail';
  const violations = rules.flatMap((r) => r.violations.map((v) => ({ ...v, rule: r.label, ruleId: r.id }))).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  return { score, status, rules, violations, openNse: open.length };
}
