/**
 * NSE investor knowledge behind the NSE Hub's Intelligence tab and the coach's Kenya answers:
 * how the market is organised, where returns come from (price, dividends and, for anyone who
 * counts in dollars, the shilling), what trading costs, and the risks particular to Nairobi.
 *
 * RECAP_2024, BROKERAGE_BAND and FOREIGN_SHARE are reported figures (rounded), not computed here.
 * Everything else is computed from what the caller passes in: the price feed, the reference
 * fundamentals in nseData.js and the exchange's listings snapshot in listingsSnapshot.js.
 * No React and no price store here, so the coach and the UI share the same rules.
 */
import { NSE_LISTINGS, SNAPSHOT_DATE } from './listingsSnapshot.js';

const DAY = 864e5;
export const LISTING_MAP = Object.fromEntries(NSE_LISTINGS.map((r) => [r.ticker, r]));
export const isSuspended = (ticker) => !!LISTING_MAP[ticker]?.suspended;

// ---- reported facts ------------------------------------------------------------------

/** The 2024 rebound after a difficult 2023 (reported, rounded). */
export const RECAP_2024 = {
  usdTotalReturn: 65.4, // NSE total return in US-dollar terms
  nasi: 34, // NASI gain in shillings
  kesVsUsd: 25, // the shilling's gain against the dollar
  leaders: [['KPLC', 'Kenya Power'], ['PORT', 'EA Portland Cement'], ['KQ', 'Kenya Airways']],
  special: { ticker: 'BAMB', name: 'Bamburi Cement', dps: 18 }, // a one-off special dividend
};

/** Typical charges per transaction (each buy and each sell), as a share of its value (reported). */
export const BROKERAGE_BAND = [0.0135, 0.02];

/** Foreign investors' reported share of the market. */
export const FOREIGN_SHARE = 0.5;

/** The traditional minimum order (a board lot). Smaller odd-lot orders are now possible. */
export const BOARD_LOT = 100;

export const MARKET_PLAYERS = [
  { key: 'NSE', name: 'Nairobi Securities Exchange', role: 'Runs the marketplace where shares in listed companies are bought and sold.' },
  { key: 'Broker', name: 'Stockbroker', role: 'Your way in: opens your account and executes your orders. You cannot buy shares from a listed company directly.' },
  { key: 'CDSC', name: 'Central Depository & Settlement Corporation', role: 'Keeps the record of who owns which shares (your CDS account) and settles each trade.' },
  { key: 'CMA', name: 'Capital Markets Authority', role: 'The regulator: licenses brokers and oversees the market.' },
];

export const GETTING_STARTED = [
  { title: 'Choose a stockbroker', body: 'Pick a CMA-licensed broker. Compare charges, the app and the research on offer.' },
  { title: 'Open a CDS account', body: 'Usually done in the broker’s app or online portal. It is where your shares are recorded.' },
  { title: 'Deposit funds', body: 'Fund your broker account before you place an order.' },
  { title: 'Place orders', body: `The traditional minimum was a ${BOARD_LOT}-share board lot; smaller odd-lot orders are now possible. ${BOARD_LOT} shares at KES 18 is KES 1,800 before charges.` },
  { title: 'Keep watching', body: 'Read results, dividend announcements and book-closure dates for everything you own. Prices here move in cycles; they do not rise steadily on their own.' },
];

/** The three statements to read before buying, and what each one answers. */
export const STATEMENTS = [
  { name: 'Balance sheet', asks: 'Is the company financially sound?', check: 'Debt against equity, cash on hand, and whether equity grows year on year.' },
  { name: 'Income statement', asks: 'Is it profitable, and growing?', check: 'The revenue and profit trend, margins and earnings per share.' },
  { name: 'Cash-flow statement', asks: 'Is the profit real cash?', check: 'Operating cash flow against profit, and whether cash covers the dividend.' },
];

/** Match the method to where the return is meant to come from. */
export const RETURN_STYLES = [
  {
    value: 'income', label: 'Income',
    blurb: 'Return from dividends. Look for payouts the business can keep paying, bought at a sensible yield.',
    watch: ['Dividend cover (earnings ÷ dividend) at every results release', 'Book-closure and payment dates', 'Falling profit: dividend cuts usually follow it'],
  },
  {
    value: 'growth', label: 'Growth',
    blurb: 'Return from a rising share price. Look for growing earnings, a high return on equity and a price trend that agrees.',
    watch: ['Earnings growth each results season', 'Valuation (P/E) against the rest of the market', 'Price against its 200-day average'],
  },
  {
    value: 'balanced', label: 'Balanced',
    blurb: 'Some of both: a covered dividend from a business that is still growing.',
    watch: ['Dividend cover and earnings growth together', 'Whether the yield is rising because the price is falling', 'Sector weight across your holdings'],
  },
];

// ---- prices --------------------------------------------------------------------------

/**
 * The price to use for an NSE ticker: the feed when it has a real price (or in demo mode),
 * otherwise the exchange's snapshot close. Never the illustrative reference price in nseData.js.
 */
export function nsePrice(ticker, quote, simulated = false) {
  if (quote && Number.isFinite(quote.price) && (simulated || (quote.real && !quote.unavailable))) {
    return { price: quote.price, source: simulated ? 'demo' : 'feed' };
  }
  const snap = LISTING_MAP[ticker];
  return snap ? { price: snap.price, source: 'snapshot' } : null;
}

// ---- returns: price, dividends and the shilling ----------------------------------------

/** Chain percentage returns: compound(34, 25) = 67.5. */
export const compound = (...pcts) => (pcts.reduce((a, p) => a * (1 + (p || 0) / 100), 1) - 1) * 100;

/** The shilling's move against the dollar from two USD/KES rates (fewer shillings per dollar = a stronger shilling). */
export const kesMoveVsUsd = (rateThen, rateNow) => (rateThen / rateNow - 1) * 100;

/** Change from the last close on or before `days` ago to `last` (default: the latest close). Null without enough history. */
export function changeOver(candles, days, last) {
  if (!candles?.length) return null;
  const end = Number.isFinite(last) ? last : candles.at(-1).close;
  const cutoff = new Date(Date.parse(candles.at(-1).date) - days * DAY).toISOString().slice(0, 10);
  let start = null;
  for (let i = candles.length - 1; i >= 0; i--) if (candles[i].date <= cutoff) { start = candles[i]; break; }
  if (!start || !(start.close > 0)) return null;
  return { from: start.close, to: end, fromDate: start.date, pct: (end / start.close - 1) * 100 };
}

/**
 * One stock's return split into its sources over `days`: price (KES), dividends (the reference
 * dividend pro-rated over the period, so approximate) and the shilling's move for a dollar-based holder.
 */
export function returnSources({ stock, candles, price, fxCandles, fxRate, days }) {
  const px = changeOver(candles, days, price);
  const fx = changeOver(fxCandles, days, fxRate);
  if (!px) return null;
  const dps = dividendPerShare(stock);
  const dividend = dps ? (dps / px.from) * 100 * (days / 365) : 0;
  const kes = px.pct + dividend;
  const fxPct = fx ? kesMoveVsUsd(fx.from, fx.to) : null;
  const usdTotal = fxPct == null ? null : compound(kes, fxPct);
  return { price: px.pct, dividend, kes, fx: fxPct, usd: usdTotal, currencyEffect: usdTotal == null ? null : usdTotal - kes, from: px.fromDate };
}

// ---- dividends -------------------------------------------------------------------------

/** Dividend per share implied by the reference yield and reference price (the latest full-year payout in the app's data). */
export const dividendPerShare = (s) => (s?.dy > 0 ? Math.round(s.dy * s.price) / 100 : 0);

export const DIVIDEND_VERDICT = {
  sustainable: { label: 'Covered', tone: 'emerald' },
  watch: { label: 'Watch', tone: 'amber' },
  'at-risk': { label: 'At risk', tone: 'rose' },
  none: { label: 'No dividend', tone: 'slate' },
};

/**
 * Can the company keep paying? Yield and P/E at `price`; cover = earnings ÷ dividend.
 * A dividend is never guaranteed: each company sets its own policy, and some keep profits to reinvest.
 */
export function dividendProfile(s, price) {
  const px = Number.isFinite(price) && price > 0 ? price : s.price;
  const dps = dividendPerShare(s);
  const eps = s.eps;
  const base = { ticker: s.ticker, name: s.name, sector: s.sector, price: px, dps, eps, pe: eps > 0 ? px / eps : null, growth: s.growth };
  if (!dps) {
    return { ...base, yield: 0, cover: null, verdict: 'none', trap: false, reasons: [eps < 0 ? 'Loss-making, so there is no profit to distribute.' : 'Pays no dividend: profits are kept to reinvest.'] };
  }
  const cover = eps > 0 ? eps / dps : null;
  const reasons = [];
  let level;
  if (cover == null) { level = 2; reasons.push('Paying a dividend while loss-making.'); }
  else if (cover < 1) { level = 2; reasons.push(`Pays out more than it earns (cover ${cover.toFixed(1)}×).`); }
  else if (cover < 1.25) { level = 1; reasons.push(`Thin cover (${cover.toFixed(1)}×): little room if profit dips.`); }
  else { level = 0; reasons.push(`Covered ${cover.toFixed(1)}× by earnings.`); }
  if (s.growth < 0) { level = Math.min(2, level + 1); reasons.push(`Earnings shrinking (${s.growth}% a year).`); }
  if (s.de > 1.5) { level = Math.max(level, 1); reasons.push(`High debt (D/E ${s.de}) competes for the same cash.`); }
  const yld = (dps / px) * 100;
  return { ...base, yield: yld, cover, verdict: ['sustainable', 'watch', 'at-risk'][level], trap: yld >= 8 && level > 0, reasons };
}

// ---- matching the method to the source of return -------------------------------------

/** Price against its 200-day average from real candles; null when there are fewer than 200. */
export function trendOf(candles, price) {
  if (!candles || candles.length < 200) return null;
  const last = candles.slice(-200);
  const sma = last.reduce((a, c) => a + c.close, 0) / 200;
  const px = Number.isFinite(price) ? price : candles.at(-1).close;
  return { sma200: sma, above: px > sma, gap: (px / sma - 1) * 100 };
}

const median = (xs) => {
  const v = xs.filter(Number.isFinite).sort((a, b) => a - b);
  return v.length ? (v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2) : null;
};

/**
 * Rank the tracked stocks for a return style. `rows`: [{ stock, price, candles? }].
 * Income ranks covered yield; growth ranks earnings growth, return on equity, debt, valuation and
 * trend; balanced averages the two ranks and drops dividends at risk. Suspended listings are left out.
 */
export function rankForStyle(style, rows) {
  const live = rows.filter((r) => !isSuspended(r.stock.ticker));
  const profiled = live.map((r) => ({ ...r, div: dividendProfile(r.stock, r.price), trend: trendOf(r.candles, r.price) }));
  const marketPE = median(profiled.map((r) => r.div.pe));
  const WEIGHT = { sustainable: 1, watch: 0.55, 'at-risk': 0.2, none: 0 };

  const income = (r) => ({ score: Math.min(r.div.yield, 14) * WEIGHT[r.div.verdict], reasons: r.div.reasons });
  const growth = (r) => {
    const s = r.stock;
    const reasons = [`Earnings growth ${s.growth > 0 ? '+' : ''}${s.growth}% a year, ROE ${s.roe}%.`];
    let score = s.growth * 4 + Math.min(Math.max(s.roe, -20), 40);
    if (s.eps < 0) { score -= 25; reasons.push('Loss-making, so any gain is speculative.'); }
    if (s.de > 1) { score -= (s.de - 1) * 10; reasons.push(`Debt is high (D/E ${s.de}).`); }
    if (r.div.pe && marketPE) {
      if (r.div.pe > marketPE * 1.6) { score -= 10; reasons.push(`P/E ${r.div.pe.toFixed(1)}× is well above the market median (${marketPE.toFixed(1)}×).`); }
      else if (r.div.pe < marketPE) reasons.push(`P/E ${r.div.pe.toFixed(1)}× is below the market median (${marketPE.toFixed(1)}×).`);
    }
    if (r.trend) { score += r.trend.above ? 8 : -8; reasons.push(`Price is ${r.trend.above ? 'above' : 'below'} its 200-day average (${r.trend.gap > 0 ? '+' : ''}${r.trend.gap.toFixed(1)}%).`); }
    return { score, reasons };
  };

  const scored = profiled.map((r) => ({ ...r, income: income(r), growth: growth(r) }));
  let ranked;
  if (style === 'income') ranked = scored.filter((r) => r.income.score > 0).map((r) => ({ ...r, score: r.income.score, reasons: r.income.reasons }));
  else if (style === 'growth') ranked = scored.map((r) => ({ ...r, score: r.growth.score, reasons: r.growth.reasons }));
  else {
    const pct = (key) => {
      const order = [...scored].sort((a, b) => a[key].score - b[key].score).map((r) => r.stock.ticker);
      return (t) => order.indexOf(t) / Math.max(1, order.length - 1);
    };
    const pi = pct('income'), pg = pct('growth');
    ranked = scored.filter((r) => r.div.verdict === 'sustainable' || r.div.verdict === 'watch')
      .map((r) => ({ ...r, score: (pi(r.stock.ticker) + pg(r.stock.ticker)) * 50, reasons: [...r.div.reasons, r.growth.reasons[0]] }));
  }
  return { marketPE, ranked: ranked.sort((a, b) => b.score - a.score) };
}

// ---- costs -----------------------------------------------------------------------------

/** One purchase and what it takes to get the money back. `rate` is the all-in charge per side. */
export function tradeCost({ price, shares, rate }) {
  const value = price * shares;
  const fee = value * rate;
  const breakEven = (price * (1 + rate)) / (1 - rate); // sell price that returns the full cost after selling charges
  return { value, fee, total: value + fee, roundTrip: (breakEven / price - 1) * 100, breakEven, oddLot: shares % BOARD_LOT !== 0 };
}

/** Yearly charges (as % of the position) if it is bought and sold again every `days`. */
export const turnoverDrag = (roundTripPct, days) => roundTripPct * (365 / days);

export const HOLDING_PERIODS = [
  { days: 30, label: '1 month' }, { days: 91, label: '3 months' }, { days: 182, label: '6 months' },
  { days: 365, label: '1 year' }, { days: 1095, label: '3 years' },
];

// ---- political cycle and liquidity -------------------------------------------------

const secondTuesdayOfAugust = (y) => {
  const firstDay = new Date(Date.UTC(y, 7, 1)).getUTCDay();
  return new Date(Date.UTC(y, 7, 1 + ((2 - firstDay + 7) % 7) + 7));
};

/**
 * Kenya's general election falls on the second Tuesday of August every fifth year (2022, 2027, …).
 * A court petition or a repeat presidential poll can stretch the uncertainty, as in 2017.
 */
export function electionCycle(now = new Date()) {
  let y = now.getUTCFullYear();
  y += (((2022 - y) % 5) + 5) % 5;
  let next = secondTuesdayOfAugust(y);
  if (now - next > DAY) next = secondTuesdayOfAugust(y + 5); // the vote day itself still counts as next
  const last = secondTuesdayOfAugust(next.getUTCFullYear() - 5);
  const daysTo = Math.max(0, Math.ceil((next - now) / DAY));
  const daysSince = Math.floor((now - last) / DAY);
  let phase;
  if (daysTo <= 90) phase = { key: 'run-in', label: 'Election run-in', level: 'high', tone: 'rose', note: 'Foreign investors often hold back or sell until the result is clear. Expect thinner trading and sharper swings in the big names.' };
  else if (daysSince <= 120) phase = { key: 'post', label: 'After the election', level: 'elevated', tone: 'amber', note: 'Uncertainty fades as results and any court petitions settle, and money that waited can return.' };
  else if (daysTo <= 365) phase = { key: 'campaign', label: 'Campaign year', level: 'elevated', tone: 'amber', note: 'Political noise rises. Watch foreign flows and the shilling, and keep position sizes honest.' };
  else phase = { key: 'mid', label: 'Mid-cycle', level: 'normal', tone: 'emerald', note: 'Election risk sits in the background; company results and interest rates drive prices.' };
  return { next, last, daysTo, daysSince, phase };
}

/** Where today's trading is concentrated, from board rows ({ ticker, price, volume, suspended }). */
export function liquidityProfile(rows) {
  const listed = rows.filter((r) => !r.suspended);
  const traded = listed.map((r) => ({ ticker: r.ticker, name: r.name, value: (r.volume || 0) * r.price }))
    .filter((r) => r.value > 0).sort((a, b) => b.value - a.value);
  const total = traded.reduce((a, r) => a + r.value, 0);
  const share = (n) => (total ? traded.slice(0, n).reduce((a, r) => a + r.value, 0) / total : 0);
  return { total, listed: listed.length, traded: traded.length, idle: listed.length - traded.length, top: traded.slice(0, 5).map((r) => ({ ...r, share: total ? r.value / total : 0 })), top1: share(1), top5: share(5) };
}

// ---- passive options and diversification -------------------------------------------

const exposureOf = (r) => {
  if (r.type === 'reit') return /usd/i.test(r.name) ? 'Property, priced in US dollars' : 'Property (real-estate trust)';
  if (/gold/i.test(r.name)) return 'Gold';
  if (/msci world/i.test(r.name)) return 'Shares across developed markets worldwide';
  if (/bank/i.test(r.name)) return 'A banking-sector index';
  return 'Index fund';
};

/** The exchange-traded funds and REITs on the listings snapshot, and whether any tracks the whole Kenyan market. */
export function passiveOptions(listings = NSE_LISTINGS) {
  const funds = listings.filter((r) => (r.type === 'etf' || r.type === 'reit') && !r.suspended).map((r) => ({ ...r, exposure: exposureOf(r) }));
  const etfs = funds.filter((r) => r.type === 'etf');
  const reits = funds.filter((r) => r.type === 'reit');
  const broadLocal = etfs.filter((r) => /\b(NASI|all.?share|NSE ?2[05])\b/i.test(r.name));
  return { etfs, reits, broadLocal, asOf: SNAPSHOT_DATE };
}

/**
 * A rule-of-thumb check on open NSE holdings ([{ ticker, sector, value }]): without a broad local
 * index fund, spreading the risk is up to you.
 */
export function diversification(holdings) {
  const total = holdings.reduce((a, h) => a + h.value, 0);
  const sectors = new Set(holdings.map((h) => h.sector || 'Other'));
  const top = [...holdings].sort((a, b) => b.value - a.value)[0];
  const topWeight = total && top ? top.value / total : 0;
  const names = holdings.length;
  const level = !names ? 'empty'
    : names >= 8 && sectors.size >= 4 && topWeight <= 0.25 ? 'spread'
    : names >= 4 && sectors.size >= 2 && topWeight <= 0.4 ? 'partial'
    : 'concentrated';
  return { names, sectors: sectors.size, top: top?.ticker ?? null, topWeight, level };
}
