/**
 * Statistics over the user's whole journal, shared by the dashboard and the server's briefing.
 *
 * Two journals feed it:
 *   Trade    : the global journal. `pnl` is the realised P&L in USD the user entered; any `fees` or
 *              `commission` recorded on the trade is taken off it.
 *   NSETrade : Nairobi stocks. `pnl_kes` is already net of fees (brokerage on entry plus estimated
 *              costs on exit), converted to USD at the live USD/KES rate when one is available.
 *
 * Every number is finite: an empty journal gives zeros and nulls, never NaN.
 */

const num = (v) => (v === null || v === undefined || v === '' ? null : Number.isFinite(Number(v)) ? Number(v) : null);
const iso = (v) => { const t = Date.parse(v); return Number.isFinite(t) ? new Date(t).toISOString() : null; };

// Units per lot in the global journal (its size field is in lots).
function contractSize(symbol = '', assetType = '') {
  const s = String(symbol).toUpperCase();
  if (s === 'XAUUSD') return 100;
  if (s === 'XAGUSD') return 5000;
  if (s === 'BRENT' || s === 'WTI') return 1000;
  if (s === 'NATGAS') return 10000;
  if (assetType === 'forex' || /^[A-Z]{6}$/.test(s)) return 100_000;
  return 1;
}

/** One row per trade, in USD where possible. */
export function normalizeTrades(trades = [], nseTrades = [], { usdKes = null } = {}) {
  const rate = num(usdKes) && usdKes > 0 ? usdKes : null;
  const rows = [];
  for (const t of trades) {
    const closed = t.status === 'closed';
    const fees = (num(t.fees) ?? 0) + (num(t.commission) ?? 0);
    const pnl = closed && num(t.pnl) != null ? num(t.pnl) - fees : null;
    rows.push({
      id: t.id, journal: 'global', symbol: t.symbol || '—', assetType: t.asset_type || null, direction: String(t.direction || 'long').toLowerCase(),
      status: closed ? 'closed' : t.status === 'open' ? 'open' : t.status || 'open',
      openedAt: iso(t.entry_date) || iso(t.created_date), closedAt: closed ? iso(t.exit_date) || iso(t.updated_date) || iso(t.entry_date) : null,
      entry: num(t.entry_price), exit: num(t.exit_price), quantity: num(t.quantity) ?? 0,
      pnl, currency: 'USD', emotion: t.emotions || null, unit: contractSize(t.symbol, t.asset_type),
    });
  }
  for (const t of nseTrades) {
    const closed = t.status === 'closed';
    const pnlKes = closed ? num(t.pnl_kes) : null;
    rows.push({
      id: t.id, journal: 'nse', symbol: t.ticker || '—', assetType: 'stocks', direction: 'long',
      status: closed ? 'closed' : 'open',
      openedAt: iso(t.trade_date) || iso(t.created_date), closedAt: closed ? iso(t.closed_at) || iso(t.exit_date) || iso(t.updated_date) || iso(t.trade_date) : null,
      entry: num(t.price_kes), exit: num(t.exit_price_kes), quantity: num(t.quantity) ?? 0,
      pnl: pnlKes != null && rate ? pnlKes / rate : null, pnlKes, currency: 'KES', emotion: t.emotion_tag || null, unit: 1,
      costKes: num(t.total_value_kes) ?? (num(t.price_kes) ?? 0) * (num(t.quantity) ?? 0),
    });
  }
  return rows;
}

/** Headline numbers for a set of normalised rows. */
export function summarize(rows) {
  const closed = rows.filter((r) => r.status === 'closed' && r.pnl != null);
  const wins = closed.filter((r) => r.pnl > 0);
  const losses = closed.filter((r) => r.pnl < 0);
  const grossProfit = wins.reduce((a, r) => a + r.pnl, 0);
  const grossLoss = Math.abs(losses.reduce((a, r) => a + r.pnl, 0));
  const net = grossProfit - grossLoss;
  return {
    closed: closed.length,
    open: rows.filter((r) => r.status === 'open').length,
    wins: wins.length,
    losses: losses.length,
    breakeven: closed.length - wins.length - losses.length,
    net,
    grossProfit,
    grossLoss,
    winRate: closed.length ? (wins.length / closed.length) * 100 : null,
    // No losing trades: infinite if there were winners, undefined (null) if there were none.
    profitFactor: grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? Infinity : null,
    expectancy: closed.length ? net / closed.length : null,
    best: closed.length ? Math.max(...closed.map((r) => r.pnl)) : null,
    worst: closed.length ? Math.min(...closed.map((r) => r.pnl)) : null,
    excluded: rows.filter((r) => r.status === 'closed' && r.pnl == null).length, // e.g. NSE trades with no USD/KES rate
  };
}

/** Cumulative realised P&L by close date: [{ t, date, pnl, equity, symbol }]. */
export function equitySeries(rows) {
  let equity = 0;
  return rows
    .filter((r) => r.status === 'closed' && r.pnl != null && r.closedAt)
    .sort((a, b) => a.closedAt.localeCompare(b.closedAt))
    .map((r) => ({ t: Date.parse(r.closedAt), date: r.closedAt, pnl: r.pnl, equity: (equity += r.pnl), symbol: r.symbol }));
}

export const RANGES = [
  { id: '1W', label: '1W' },
  { id: '1M', label: '1M' },
  { id: '3M', label: '3M' },
  { id: 'YTD', label: 'YTD' },
  { id: 'ALL', label: 'All' },
];

export function rangeStart(id, now = new Date()) {
  const d = new Date(now);
  if (id === '1W') return d.getTime() - 7 * 864e5;
  if (id === '1M') { d.setMonth(d.getMonth() - 1); return d.getTime(); }
  if (id === '3M') { d.setMonth(d.getMonth() - 3); return d.getTime(); }
  if (id === 'YTD') return new Date(now.getFullYear(), 0, 1).getTime();
  return -Infinity;
}

/** The equity series cut to a range, starting from the equity level at the range start. */
export function equityInRange(series, id, now = new Date()) {
  const start = rangeStart(id, now);
  if (start === -Infinity) return { points: series, change: series.at(-1)?.equity ?? 0, trades: series.length };
  const before = series.filter((p) => p.t < start).at(-1)?.equity ?? 0;
  const inside = series.filter((p) => p.t >= start);
  const points = [{ t: start, date: new Date(start).toISOString(), pnl: 0, equity: before, symbol: null, anchor: true }, ...inside];
  if (inside.length) points.push({ t: now.getTime(), date: now.toISOString(), pnl: 0, equity: inside.at(-1).equity, symbol: null, anchor: true });
  else points.push({ t: now.getTime(), date: now.toISOString(), pnl: 0, equity: before, symbol: null, anchor: true });
  return { points, change: (inside.at(-1)?.equity ?? before) - before, trades: inside.length };
}

/**
 * Open positions across both journals, valued at live prices where available.
 * quotes: { [symbol]: { price } }. Returns USD figures (NSE converted at usdKes; left out if no rate).
 */
export function portfolio(rows, quotes = {}, { usdKes = null } = {}) {
  const rate = num(usdKes) && usdKes > 0 ? usdKes : null;
  let exposure = 0;
  let cost = 0;
  let unrealized = 0;
  let priced = 0;
  let count = 0;
  let unconverted = 0;
  for (const r of rows) {
    if (r.status !== 'open') continue;
    count++;
    const px = num(quotes[r.symbol]?.price);
    if (r.journal === 'nse') {
      if (!rate) { unconverted++; continue; }
      const last = px ?? r.entry ?? 0;
      exposure += (last * r.quantity) / rate;
      cost += (r.costKes ?? 0) / rate;
      unrealized += (last * r.quantity - (r.costKes ?? 0)) / rate;
      if (px != null) priced++;
      continue;
    }
    if (r.entry == null) continue;
    const last = px ?? r.entry;
    const units = r.quantity * r.unit;
    const sym = String(r.symbol).toUpperCase();
    // USD/XXX pairs are quoted in the other currency: convert back to USD at the current price.
    const toUsd = /^USD[A-Z]{3}$/.test(sym) ? 1 / last : 1;
    const notionalUsd = /^USD[A-Z]{3}$/.test(sym) ? units : units * last;
    const sign = r.direction === 'short' ? -1 : 1;
    exposure += Math.abs(notionalUsd);
    cost += /^USD[A-Z]{3}$/.test(sym) ? units : units * r.entry;
    unrealized += sign * (last - r.entry) * units * toUsd;
    if (px != null) priced++;
  }
  return { count, exposure, cost, unrealized, unrealizedPct: cost ? (unrealized / cost) * 100 : null, priced, unconverted };
}

/** Symbols the user trades most, most frequent first. */
export function mostTraded(rows, limit = 5) {
  const counts = new Map();
  for (const r of rows) if (r.symbol && r.symbol !== '—') counts.set(r.symbol, (counts.get(r.symbol) || 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([symbol, n]) => ({ symbol, n }));
}
