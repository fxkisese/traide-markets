/**
 * Local inference engine — a deterministic, context-aware stand-in for
 * Base44 `Core.InvokeLLM`. Every task reads real app state (trades, quotes,
 * fundamentals) so answers are grounded in the user's data. Swap `runAI`
 * for a real LLM call without changing callers: each task returns the same
 * JSON shape an LLM would be asked for via response_json_schema.
 */
import { priceStore, generateHistory, hasRealHistory } from '../components/market/priceEngine';
import { NSE_STOCKS, STOCK_MAP, SECTORS, DEFAULT_FEE_RATE } from '../components/nse/nseData';
import {
  electionCycle, dividendProfile, passiveOptions, nsePrice, isSuspended, changeOver, kesMoveVsUsd, compound, tradeCost,
  FOREIGN_SHARE, BROKERAGE_BAND, BOARD_LOT, RECAP_2024,
} from '../components/nse/nseKnowledge';
import { INSTRUMENTS, OVERVIEW_SYMBOLS } from '../lib/instruments';
import { normalizeTrades, summarize } from '../lib/journalStats';
import { rsi, sma, atr } from '../lib/indicators';
import { fmtKES, fmtPct, avg, sum, groupBy, clamp, usd } from '../lib/utils';
import { normalizeLesson, ensureVideos, youtubeLinks } from '../lib/lessonSchema';

const pick = (arr, seed = Math.random()) => arr[Math.floor(seed * arr.length) % arr.length];
/** First sentence with a lower-cased first letter; splits on ". " so decimals like 1.8% survive. */
export const firstSentence = (s = '') => { const f = s.split(/\.\s/)[0].replace(/\.$/, ''); return f.charAt(0).toLowerCase() + f.slice(1); };

// ---------- technicals ------------------------------------------------------
export function technicals(ticker) {
  const hist = generateHistory(ticker);
  const q = priceStore.getQuote(ticker);
  const closes = [...hist.slice(0, -1).map((c) => c.close), q?.price ?? hist.at(-1).close];
  const r = rsi(closes, 14).at(-1);
  const s20 = sma(closes, 20).at(-1);
  const s50 = sma(closes, 50).at(-1);
  const s200 = sma(closes, 200).at(-1);
  const a = atr(hist, 14).at(-1);
  const price = closes.at(-1);
  const mom = ((price - closes.at(-11)) / closes.at(-11)) * 100;
  const hi52 = Math.max(...hist.map((c) => c.high));
  const lo52 = Math.min(...hist.map((c) => c.low));
  const trend = price > s50 && s50 > (s200 ?? s50) ? 'uptrend' : price < s50 && s50 < (s200 ?? s50) ? 'downtrend' : 'range';
  return { price, rsi: r, sma20: s20, sma50: s50, sma200: s200, atr: a, momentum: mom, hi52, lo52, trend, quote: q };
}

// ---------- fundamental scoring --------------------------------------------
export function scoreStock(ticker) {
  const s = STOCK_MAP[ticker];
  if (!s) return null;
  const peers = NSE_STOCKS.filter((p) => p.sector === s.sector && p.pe);
  const sectorPE = avg(peers, (p) => p.pe) || 8;
  const t = technicals(ticker);
  const valuation = s.pe ? clamp(100 - (s.pe / sectorPE) * 50, 5, 98) : 10;
  const income = clamp(s.dy * 9, 0, 98);
  const quality = clamp(s.roe * 2.6, 0, 98);
  const safety = clamp(100 - s.de * 22, 4, 96);
  const growth = clamp(50 + s.growth * 3.5, 2, 96);
  const momentum = clamp(50 + t.momentum * 4 + (t.trend === 'uptrend' ? 15 : t.trend === 'downtrend' ? -15 : 0), 3, 97);
  const pillars = { valuation, income, quality, safety, growth, momentum };
  const overall = Math.round(valuation * 0.2 + income * 0.18 + quality * 0.2 + safety * 0.14 + growth * 0.14 + momentum * 0.14);
  const verdict = overall >= 72 ? 'Strong' : overall >= 58 ? 'Favourable' : overall >= 45 ? 'Neutral' : 'Weak';
  const notes = [];
  if (valuation > 65) notes.push(`Trades at ${s.pe}× earnings vs a ${sectorPE.toFixed(1)}× sector average, a discount to peers.`);
  if (valuation < 35) notes.push(`Priced at a premium to ${s.sector.toLowerCase()} peers (${s.pe ?? 'n/a'}× vs ${sectorPE.toFixed(1)}×).`);
  if (s.dy >= 7) notes.push(`${s.dy}% dividend yield, top tier for income investors.`);
  if (s.roe >= 25) notes.push(`High return on equity (${s.roe}%) shows efficient use of capital.`);
  if (s.de > 1.2) notes.push(`High leverage (D/E ${s.de}). Watch interest-rate sensitivity.`);
  if (s.eps < 0) notes.push('Loss-making on a trailing basis, so this is a speculative position.');
  if (t.trend === 'uptrend') notes.push('Price is above its 50- and 200-day averages, so the trend is supportive.');
  if (t.trend === 'downtrend') notes.push('Price is below key moving averages, so the trend is against new longs.');
  return { ticker, name: s.name, sector: s.sector, overall, verdict, pillars, notes, sectorPE, technicals: t, fundamentals: s };
}

// ---------- signals ---------------------------------------------------------
export function generateSignals() {
  return NSE_STOCKS.map((s) => {
    const t = technicals(s.ticker);
    let score = 0;
    const reasons = [];
    if (t.rsi < 35) { score += 2; reasons.push(`RSI ${t.rsi.toFixed(0)}: oversold`); }
    if (t.rsi > 68) { score -= 2; reasons.push(`RSI ${t.rsi.toFixed(0)}: overbought`); }
    if (t.price > t.sma20 && t.sma20 > t.sma50) { score += 1.5; reasons.push('Price > 20D > 50D: bullish stack'); }
    if (t.price < t.sma20 && t.sma20 < t.sma50) { score -= 1.5; reasons.push('Price < 20D < 50D: bearish stack'); }
    if (t.momentum > 4) { score += 1; reasons.push(`10-day momentum ${fmtPct(t.momentum, 1)}`); }
    if (t.momentum < -4) { score -= 1; reasons.push(`10-day momentum ${fmtPct(t.momentum, 1)}`); }
    if (s.dy > 7 && t.rsi < 50) { score += 0.75; reasons.push(`${s.dy}% yield cushion`); }
    const direction = score >= 1.5 ? 'buy' : score <= -1.5 ? 'sell' : 'hold';
    const a = t.atr || t.price * 0.02;
    return {
      ticker: s.ticker, company_name: s.name, sector: s.sector, direction,
      confidence: Math.round(clamp(52 + Math.abs(score) * 8, 50, 91)),
      entry_kes: t.price,
      stop_kes: direction === 'sell' ? t.price + 1.5 * a : t.price - 1.5 * a,
      target_kes: direction === 'sell' ? t.price - 3 * a : t.price + 3 * a,
      timeframe: Math.abs(score) > 3 ? 'Swing (1–3 wks)' : 'Position (1–3 mo)',
      rationale: reasons.length ? reasons : ['No strong technical edge, so stand aside'],
      score,
      rsi: t.rsi, trend: t.trend,
    };
  }).sort((a, b) => Math.abs(b.score) - Math.abs(a.score));
}

/**
 * The same technical rules across the global instruments (indices, stocks, FX, commodities, crypto).
 * Outside demo mode only instruments with a real price and real daily candles are scored, so a
 * signal is never computed from simulated history.
 */
export function globalSignals() {
  const quotes = priceStore.getQuotes();
  const sim = priceStore.isSimulated;
  const out = [];
  for (const i of INSTRUMENTS) {
    const q = quotes[i.symbol];
    if (!q || (!sim && (!q.real || !hasRealHistory(i.symbol)))) continue;
    const t = technicals(i.symbol);
    if (![t.price, t.rsi, t.sma20, t.sma50, t.momentum].every(Number.isFinite)) continue;
    let score = 0;
    const reasons = [];
    if (t.rsi < 35) { score += 2; reasons.push(`RSI ${t.rsi.toFixed(0)}: oversold`); }
    if (t.rsi > 68) { score -= 2; reasons.push(`RSI ${t.rsi.toFixed(0)}: overbought`); }
    if (t.price > t.sma20 && t.sma20 > t.sma50) { score += 1.5; reasons.push('Price > 20D > 50D: bullish stack'); }
    if (t.price < t.sma20 && t.sma20 < t.sma50) { score -= 1.5; reasons.push('Price < 20D < 50D: bearish stack'); }
    if (t.momentum > 4) { score += 1; reasons.push(`10-day momentum ${fmtPct(t.momentum, 1)}`); }
    if (t.momentum < -4) { score -= 1; reasons.push(`10-day momentum ${fmtPct(t.momentum, 1)}`); }
    const direction = score >= 1.5 ? 'buy' : score <= -1.5 ? 'sell' : 'hold';
    const a = Number.isFinite(t.atr) && t.atr > 0 ? t.atr : t.price * 0.02;
    out.push({
      ticker: i.symbol, label: i.label, name: i.name, cls: i.cls, dp: q.dp ?? i.dp, status: q.status, direction,
      confidence: Math.round(clamp(52 + Math.abs(score) * 8, 50, 91)),
      entry: t.price,
      stop: direction === 'sell' ? t.price + 1.5 * a : t.price - 1.5 * a,
      target: direction === 'sell' ? t.price - 3 * a : t.price + 3 * a,
      rationale: reasons.length ? reasons : ['No strong technical edge, so stand aside'],
      score, rsi: t.rsi, trend: t.trend,
    });
  }
  return out.sort((x, y) => Math.abs(y.score) - Math.abs(x.score));
}

/** A short global market read from live quotes (the coach's "what's happening today"). */
export function globalMarketBrief() {
  const quotes = priceStore.getQuotes();
  const sim = priceStore.isSimulated;
  const ok = (q) => q && (sim || q.real) && Number.isFinite(q.changePct);
  const fmt = (q) => `${q.label || q.ticker} ${q.price.toLocaleString('en-US', { maximumFractionDigits: q.dp ?? 2 })} (${fmtPct(q.changePct)})${!sim && q.status && q.status !== 'live' ? ' · delayed' : ''}`;
  const overview = OVERVIEW_SYMBOLS.map((s) => quotes[s]).filter(ok);
  const all = Object.values(quotes).filter(ok).sort((a, b) => b.changePct - a.changePct);
  const up = overview.filter((q) => q.changePct > 0).length;
  const tone = !overview.length ? null : up > overview.length * 0.6 ? 'Risk-on' : up < overview.length * 0.4 ? 'Risk-off' : 'Mixed';
  return { overview, gainers: all.slice(0, 3), losers: all.slice(-3).reverse(), tone, fmt };
}

// ---------- market intelligence --------------------------------------------
export function marketIntel() {
  const quotes = priceStore.getQuotes();
  const idx = priceStore.getIndices();
  const sim = priceStore.isSimulated;
  const usable = (q) => q && Number.isFinite(q.changePct) && (sim || (q.real && !q.unavailable));
  // Only stocks with a real price (or demo data); a stock the feed has no price for is left out, not guessed.
  const nse = NSE_STOCKS.map((s) => quotes[s.ticker]).filter(usable);
  const adv = nse.filter((q) => q.changePct > 0.01).length;
  const dec = nse.filter((q) => q.changePct < -0.01).length;
  const breadth = nse.length ? (adv - dec) / nse.length : 0;
  const sectors = SECTORS.map((sec) => {
    const qs = nse.filter((q) => q.sector === sec);
    return { sector: sec, change: avg(qs, (q) => q.changePct), count: qs.length };
  }).filter((s) => s.count).sort((a, b) => b.change - a.change);
  const usdkes = usable(quotes.USDKES) ? quotes.USDKES : null;
  const sentimentScore = Math.round(clamp(50 + breadth * 40 + (idx.NASI?.changePct ?? 0) * 12, 5, 95));
  const sentiment = sentimentScore >= 62 ? 'Bullish' : sentimentScore <= 38 ? 'Bearish' : 'Neutral';
  const leaders = [...nse].sort((a, b) => b.changePct - a.changePct);
  const election = electionCycle();
  const fx = usdkes ? `The shilling is trading at ${usdkes.price.toFixed(2)} per USD.` : '';
  return {
    sentiment, sentimentScore, advancers: adv, decliners: dec, unchanged: nse.length - adv - dec,
    sectors, leaders: leaders.slice(0, 5), laggards: leaders.length > 5 ? leaders.slice(-5).reverse() : [],
    summary: nse.length
      ? `${sentiment} tone on the NSE: ${adv} advancers vs ${dec} decliners among the ${nse.length} tracked stocks. ${sectors[0].sector} leads (${fmtPct(sectors[0].change)}), ${sectors.at(-1).sector} lags (${fmtPct(sectors.at(-1).change)}). ${fx}`.trim()
      : `NSE prices have not loaded yet, so there is no session read to give. ${fx}`.trim(),
    macro: [
      { factor: 'CBK monetary policy', impact: 'high', bias: 'watch', note: 'Rate moves feed straight into bank margins (EQTY, KCB, COOP) and T-bill yields, which compete with equities for capital.' },
      { factor: 'USD/KES stability', impact: 'high', bias: !usdkes ? 'watch' : usdkes.changePct > 0.15 ? 'negative' : 'positive', note: `${usdkes ? `USD/KES ${usdkes.price.toFixed(2)} (${fmtPct(usdkes.changePct)} today). ` : 'USD/KES is not available right now. '}A stable shilling supports foreign inflows and adds to returns counted in dollars. Depreciation hurts importers and KPLC's FX-denominated debt.` },
      { factor: 'Election cycle', impact: election.phase.level === 'high' ? 'high' : 'medium', bias: election.phase.level === 'normal' ? 'positive' : election.phase.level === 'high' ? 'negative' : 'watch', note: `${election.phase.label}: the general election is ${election.daysTo} days away. ${election.phase.note}` },
      { factor: 'Government T-bill yields', impact: 'medium', bias: 'watch', note: 'High risk-free yields raise the bar for equity returns, especially for dividend stocks.' },
      { factor: 'Foreign investor flows', impact: 'high', bias: breadth > 0 ? 'positive' : 'negative', note: `Foreign investors are about ${Math.round(FOREIGN_SHARE * 100)}% of the market (reported) and drive large-cap liquidity (SCOM, EQTY, EABL). Net flows often lead NASI direction.` },
      { factor: 'Global oil prices', impact: 'medium', bias: (quotes.BRENT?.changePct ?? 0) > 0 ? 'negative' : 'positive', note: 'Higher crude raises the import bill and inflation. It matters for TOTL, KQ and pass-through energy costs.' },
      { factor: 'Dividend season', impact: 'medium', bias: 'positive', note: 'Book-closure dates create predictable demand in high-yield names (SCBK, BAT, ABSA, SBIC).' },
    ],
  };
}

// ---------- journal analysis -----------------------------------------------
export function journalAnalysis({ trade, user, history = [] }) {
  const value = trade.total_value_kes ?? trade.quantity * trade.price_kes;
  const balance = user?.account_balance_kes ?? 250000;
  const sizePct = (value / balance) * 100;
  let score = 70;
  const strengths = [], risks = [];
  const reasoning = (trade.reasoning || '').trim();
  if (reasoning.length > 80) { score += 10; strengths.push('Detailed written thesis: you can audit this decision later.'); }
  else if (reasoning.length > 20) { score += 4; strengths.push('A thesis is recorded.'); }
  else { score -= 12; risks.push('No clear reasoning recorded. Trades without a thesis are hard to learn from.'); }
  if (['fomo', 'fearful'].includes(trade.emotion_tag)) { score -= 14; risks.push(`Logged as "${trade.emotion_tag}". Emotional entries historically underperform calm ones.`); }
  if (['calm', 'confident'].includes(trade.emotion_tag)) { score += 6; strengths.push(`Entered in a ${trade.emotion_tag} state.`); }
  if (sizePct > 25) { score -= 12; risks.push(`Position is ${sizePct.toFixed(0)}% of your account. Concentration risk is high.`); }
  else if (sizePct < 12) { score += 4; strengths.push(`Measured position size (${sizePct.toFixed(1)}% of account).`); }
  const fees = trade.brokerage_fee_kes ?? value * DEFAULT_FEE_RATE;
  if (value < 5000) risks.push(`Small ticket: fees (~KES ${fmtKES(fees, { dp: 0 })}) eat about ${((fees / value) * 100).toFixed(1)}% of the trade. You need a larger move to break even.`);
  if (trade.lesson_learned) { score += 5; strengths.push('Lesson captured for future review.'); }
  if (trade.status === 'closed' && trade.pnl_kes != null) {
    if (trade.pnl_kes > 0) strengths.push(`Closed in profit (KES ${fmtKES(trade.pnl_kes, { sign: true })}).`);
    else risks.push(`Closed at a loss of KES ${fmtKES(trade.pnl_kes)}. Check whether the exit followed your plan.`);
  }
  const sameTicker = history.filter((h) => h.ticker === trade.ticker && h.id !== trade.id);
  if (sameTicker.length >= 3) risks.push(`This is your ${sameTicker.length + 1}th ${trade.ticker} trade. Make sure you are not over-trading one name.`);
  const t = STOCK_MAP[trade.ticker] ? technicals(trade.ticker) : null;
  if (t && trade.action === 'buy' && t.rsi > 70) risks.push(`Bought while RSI was ${t.rsi.toFixed(0)} (overbought). Chasing strength raises pullback risk.`);
  if (t && trade.action === 'buy' && t.trend === 'uptrend') strengths.push('Aligned with the prevailing uptrend.');
  score = Math.round(clamp(score, 5, 99));
  const grade = score >= 88 ? 'A+' : score >= 78 ? 'A' : score >= 66 ? 'B' : score >= 52 ? 'C' : 'D';
  const suggestion = risks.length
    ? `Focus area: ${firstSentence(risks[0])}. Before your next ${trade.ticker} entry, write the exit price you would be wrong at.`
    : 'A disciplined entry. Keep journaling with this level of detail and set a time-based review for this position.';
  return {
    score, grade, strengths, risks, suggestion,
    verdict: score >= 75 ? 'Disciplined execution' : score >= 55 ? 'Acceptable with gaps' : 'Process needs work',
    coach_feedback: `${grade} (${score}/100). ${strengths[0] ?? ''} ${risks[0] ?? ''}`.trim(),
  };
}

// ---------- performance analysis (generic trades) ---------------------------
export function tradeStats(trades) {
  const closed = trades.filter((t) => t.status === 'closed' && t.pnl != null);
  const wins = closed.filter((t) => t.pnl > 0);
  const losses = closed.filter((t) => t.pnl <= 0);
  const grossW = sum(wins, (t) => t.pnl);
  const grossL = Math.abs(sum(losses, (t) => t.pnl));
  return {
    total: trades.length, closed: closed.length, wins: wins.length, losses: losses.length,
    winRate: closed.length ? (wins.length / closed.length) * 100 : 0,
    net: grossW - grossL, avgWin: wins.length ? grossW / wins.length : 0, avgLoss: losses.length ? grossL / losses.length : 0,
    profitFactor: grossL ? grossW / grossL : grossW ? Infinity : 0,
    expectancy: closed.length ? (grossW - grossL) / closed.length : 0,
    best: closed.reduce((m, t) => (t.pnl > (m?.pnl ?? -Infinity) ? t : m), null),
    worst: closed.reduce((m, t) => (t.pnl < (m?.pnl ?? Infinity) ? t : m), null),
  };
}

export function tradeAnalysis({ trades = [] }) {
  const st = tradeStats(trades);
  const closed = trades.filter((t) => t.status === 'closed' && t.pnl != null);
  const bySetup = Object.entries(groupBy(closed, (t) => t.setup_type || 'Unlabelled'))
    .map(([k, v]) => ({ k, n: v.length, net: sum(v, (t) => t.pnl), wr: (v.filter((t) => t.pnl > 0).length / v.length) * 100 }))
    .sort((a, b) => b.net - a.net);
  const bySession = Object.entries(groupBy(closed, (t) => t.session || 'Unknown'))
    .map(([k, v]) => ({ k, net: sum(v, (t) => t.pnl), n: v.length })).sort((a, b) => b.net - a.net);
  const emo = Object.entries(groupBy(closed, (t) => t.emotions || 'neutral'))
    .map(([k, v]) => ({ k, net: sum(v, (t) => t.pnl), n: v.length })).sort((a, b) => a.net - b.net);
  const insights = [];
  if (bySetup[0]) insights.push({ type: 'edge', title: `Your edge: ${bySetup[0].k}`, body: `${bySetup[0].n} trades, ${bySetup[0].wr.toFixed(0)}% win rate, net ${fmtKES(bySetup[0].net, { sign: true, dp: 0 })}. Allocate more of your risk budget here.` });
  if (bySetup.length > 1 && bySetup.at(-1).net < 0) insights.push({ type: 'leak', title: `Leak: ${bySetup.at(-1).k}`, body: `Net ${fmtKES(bySetup.at(-1).net, { dp: 0 })} across ${bySetup.at(-1).n} trades. Pause this setup or paper-trade it until it proves itself.` });
  if (bySession[0]) insights.push({ type: 'timing', title: `Best session: ${bySession[0].k}`, body: `Net ${fmtKES(bySession[0].net, { sign: true, dp: 0 })}. Consider restricting new entries to this window.` });
  if (emo[0] && emo[0].net < 0) insights.push({ type: 'psych', title: `Costliest emotion: ${emo[0].k}`, body: `${emo[0].n} trades tagged "${emo[0].k}" lost ${fmtKES(Math.abs(emo[0].net), { dp: 0 })}. Add a 10-minute cooldown rule when you notice it.` });
  if (st.avgLoss > st.avgWin && st.winRate < 60) insights.push({ type: 'risk', title: 'Losses outsize wins', body: `Average loss ${fmtKES(st.avgLoss, { dp: 0 })} vs average win ${fmtKES(st.avgWin, { dp: 0 })}. Tighten stops or let winners run to at least 1.5R.` });
  return { stats: st, insights, bySetup, bySession, emotions: emo };
}

export function predictive({ trades = [] }) {
  const st = tradeStats(trades);
  const perWeek = Math.max(1, Math.round(st.closed / 12));
  const ev = st.expectancy * perWeek;
  const sd = Math.sqrt(perWeek) * (st.avgWin + st.avgLoss) / 2;
  return {
    tradesPerWeek: perWeek,
    expectedWeekly: ev,
    range: [ev - 1.28 * sd, ev + 1.28 * sd],
    probProfitableWeek: clamp(50 + (ev / (sd || 1)) * 35, 3, 97),
    riskOfRuin: clamp(st.profitFactor > 1.5 ? 2 : st.profitFactor > 1 ? 9 : 35, 1, 90),
  };
}

// ---------- coach -----------------------------------------------------------
function nseTradeStats(trades) {
  const closed = trades.filter((t) => t.status === 'closed' && t.pnl_kes != null);
  const wins = closed.filter((t) => t.pnl_kes > 0);
  const byEmo = groupBy(closed, (t) => t.emotion_tag || 'untagged');
  const emo = Object.entries(byEmo).map(([k, v]) => ({ k, n: v.length, net: sum(v, (t) => t.pnl_kes), wr: (v.filter((t) => t.pnl_kes > 0).length / v.length) * 100 }));
  return { closed, wins, net: sum(closed, (t) => t.pnl_kes), wr: closed.length ? (wins.length / closed.length) * 100 : 0, emo, open: trades.filter((t) => t.status !== 'closed') };
}

/**
 * Company names the coach recognises besides the ticker. Whole phrases only: a first word such as
 * "Kenya", "Equity", "Total", "East" or "Nation" alone would catch ordinary questions ("total return").
 */
const NAME_ALIASES = {
  SCOM: ['safaricom'], EQTY: ['equity bank', 'equity group'], KCB: ['kcb group'], EABL: ['east african breweries', 'breweries'],
  ABSA: ['absa bank'], COOP: ['co-op bank', 'coop bank', 'co-operative bank', 'cooperative bank'], NCBA: ['ncba group'],
  SCBK: ['standard chartered', 'stanchart'], SBIC: ['stanbic'], DTK: ['diamond trust', 'dtb'], BAT: ['british american tobacco', 'bat kenya'],
  KEGN: ['kengen'], KPLC: ['kenya power'], TOTL: ['totalenergies', 'total kenya'], BAMB: ['bamburi'], JUB: ['jubilee'],
  BRIT: ['britam'], CTUM: ['centum'], KQ: ['kenya airways'], NMG: ['nation media'], KNRE: ['kenya re', 'kenyare', 'kenya reinsurance'], CRWN: ['crown paints'],
};
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const findStock = (m) => NSE_STOCKS.find((s) => [s.ticker.toLowerCase(), ...(NAME_ALIASES[s.ticker] || [])].some((a) => new RegExp(`\\b${esc(a)}\\b`).test(m)));

/** Dividend profiles of the tracked, listed stocks at today's prices (feed, else the exchange's snapshot). */
function liveDividendProfiles() {
  return NSE_STOCKS.filter((s) => !isSuspended(s.ticker))
    .map((s) => dividendProfile(s, nsePrice(s.ticker, priceStore.getQuote(s.ticker), priceStore.isSimulated)?.price));
}

function coach({ prompt = '', trades = [], genericTrades = [], user = {} }) {
  const m = prompt.toLowerCase();
  const tickerHit = findStock(m);
  const st = nseTradeStats(trades);
  const balance = user.account_balance_kes ?? 250000;
  const riskPct = user.max_risk_per_trade ?? 2;
  const mode = user.coach_mode || 'balanced';
  const tone = mode === 'tough' ? 'Straight talk: ' : mode === 'supportive' ? 'You are doing the work, which matters. ' : '';

  if (tickerHit) {
    const sc = scoreStock(tickerHit.ticker);
    const t = sc.technicals;
    const riskKes = (balance * riskPct) / 100;
    const stop = t.price - 1.5 * t.atr;
    const qty = Math.floor(riskKes / (t.price - stop));
    const dv = dividendProfile(tickerHit, t.price);
    const dvLine = dv.dps
      ? `${dv.yield.toFixed(1)}% yield at today's price. ${dv.reasons.join(' ')}${dv.trap ? ' Possible yield trap.' : ''}`
      : dv.reasons[0];
    return {
      response: `**${tickerHit.name} (${tickerHit.ticker})**, trading at KES ${t.price.toFixed(2)} (${fmtPct(t.quote.changePct)} today).\n\n**Technical picture**\n- Trend: ${t.trend}. Price vs 50-day average KES ${t.sma50.toFixed(2)}\n- RSI(14): ${t.rsi.toFixed(0)}, ${t.rsi > 70 ? 'overbought, so avoid chasing' : t.rsi < 30 ? 'oversold, so watch for a base' : 'neutral'}\n- 52-week range: KES ${t.lo52.toFixed(2)} – ${t.hi52.toFixed(2)}\n\n**Fundamentals**\n- P/E ${tickerHit.pe ?? 'n/a'}× (sector ${sc.sectorPE.toFixed(1)}×) · ROE ${tickerHit.roe}%\n- Dividend: ${dvLine}\n- Composite score: **${sc.overall}/100 (${sc.verdict})**\n\n**If you take a position** (risking ${riskPct}% = KES ${fmtKES(riskKes, { dp: 0 })}):\n- Stop near KES ${stop.toFixed(2)} (1.5× ATR) → about **${qty.toLocaleString()} shares**\n- Est. round-trip costs ≈ KES ${fmtKES(qty * t.price * DEFAULT_FEE_RATE * 2, { dp: 0 })}\n\n${tone}This is education, not investment advice. Confirm the plan against your own checklist.`,
      suggestions: [`Compare ${tickerHit.ticker} with its sector peers`, `What could go wrong with ${tickerHit.ticker}?`, 'Size a position for me'],
    };
  }
  if (/fee|cost|charge|commission|levy/.test(m)) {
    const rate = Number(user.fee_rate) > 0 ? Number(user.fee_rate) : DEFAULT_FEE_RATE;
    const rt = tradeCost({ price: 100, shares: 100, rate }).roundTrip;
    const [lo, hi] = BROKERAGE_BAND;
    return {
      response: `**NSE trading costs (estimate)**\n\nEvery buy and every sell carries brokerage commission plus statutory levies (NSE, CMA, CDSC and the investor compensation fund). Typical charges run about **${(lo * 100).toFixed(2)}% to ${(hi * 100).toFixed(0)}%** of a trade's value. TRAIDE uses **${(rate * 100).toFixed(2)}% per side**${user.fee_rate ? ' (your Profile setting)' : ''}. Check your broker's exact schedule and set it in Profile.\n\n**What that means**\n- Round trip ≈ ${rt.toFixed(1)}%, so a stock must rise about that much before you break even\n- On a KES 10,000 buy: ~KES ${fmtKES(10000 * rate, { dp: 0 })} in, ~KES ${fmtKES(10000 * rate, { dp: 0 })} out\n- ${BOARD_LOT} shares at KES 18 = KES 1,800, plus ~KES ${fmtKES(1800 * rate, { dp: 0 })} in charges\n- Small, frequent trades are the fastest way to bleed an account on the NSE: selling and buying back every month costs about ${(rt * 12).toFixed(0)}% a year\n\n**Rule of thumb:** only take swing trades where your target is at least 3× the round-trip cost. NSE Hub → Intelligence → Costs works this out for any stock.`,
      suggestions: ['How do I choose a broker?', 'Best dividend stocks right now', 'How much should I invest per trade?'],
    };
  }
  if (/\b2024\b|how did the nse do/.test(m)) {
    const r = RECAP_2024;
    return {
      response: `**The NSE's 2024 rebound** (reported figures)\n\nAfter a difficult 2023, the NSE returned about **${r.usdTotalReturn}% in US-dollar terms** in 2024, among the strongest in sub-Saharan Africa.\n\n- **Share prices:** NASI rose about ${r.nasi}% in shillings\n- **The shilling:** gained about ${r.kesVsUsd}% against the dollar, which added to every dollar-based return. ${r.nasi}% and ${r.kesVsUsd}% compound to about ${compound(r.nasi, r.kesVsUsd).toFixed(0)}% (the inputs are rounded)\n- **Leaders:** ${r.leaders.map(([t, n]) => `${n} (${t})`).join(', ')}\n- **Dividends:** ${r.special.name} paid a special dividend of KES ${r.special.dps} a share, a one-off\n\n**Lessons**\n- Separate the share-price gain from the currency gain: the currency part can reverse on its own.\n- One strong year does not make a trend. NSE prices move in cycles, so keep checking what you own.\n- Never count a special dividend as yearly income.`,
      suggestions: ['How does USD/KES affect stocks?', 'Best dividend stocks?', 'How do elections affect the NSE?'],
    };
  }
  if (/\betfs?\b|index fund|passive invest|passive option|diversif|offshore|overseas|how many (stocks|shares|companies|names)/.test(m)) {
    const p = passiveOptions();
    return {
      response: `**Passive investing and diversification on the NSE**\n\nBig markets offer many index funds and ETFs; Kenya has few local ones. The exchange lists ${p.etfs.length} ETF${p.etfs.length === 1 ? '' : 's'}:\n\n${p.etfs.map((r) => `- **${r.ticker}** (${r.name}): ${r.exposure}`).join('\n')}\n\n${p.broadLocal.length ? '' : 'None of them tracks the whole Kenyan market (NASI, NSE 20 or NSE 25), so owning "the market" means building it yourself. A rule of thumb: 8 or more stocks across at least 4 sectors, none above 25% of the total.\n\n'}There ${p.reits.length === 1 ? 'is' : 'are'} also ${p.reits.length} REIT${p.reits.length === 1 ? '' : 's'} for property exposure.\n\n**Going offshore:** overseas stocks and ETFs are a separate route to diversification. Understand the product, the currency you will hold and every charge before you buy.\n\nNSE Hub → Intelligence → Passive & diversify checks how spread out your own holdings are.`,
      suggestions: ['Best dividend stocks?', 'How do elections affect the NSE?', 'What are the fees?'],
    };
  }
  if (/election|politic|\bvot(e|es|ing)\b|foreign (investor|flow|money)/.test(m)) {
    const e = electionCycle();
    const date = e.next.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
    return {
      response: `**Elections and the NSE**\n\nKenya's next general election is on **${date}**, ${e.daysTo} days away. Phase: **${e.phase.label}**.\n\nForeign investors are about ${Math.round(FOREIGN_SHARE * 100)}% of the market (reported). Election uncertainty can make them delay buying or sell, so it changes more than the mood: it changes demand for shares and how easily you can trade.\n\n**Right now:** ${e.phase.note}\n\n**A process for this phase**\n- Size each position so you could still sell it if trading dries up\n- Use limit orders; thin order books fill market orders at poor prices\n- Write down which outcome would change your view of each holding, before the news arrives\n- Watch the shilling and foreign buying and selling each week\n\nThe date is fixed by the Constitution (the second Tuesday of August every fifth year), but a court petition or a repeat poll can stretch the uncertainty, as in 2017.`,
      suggestions: ['How does USD/KES affect stocks?', 'Is there an NSE index fund?', 'Best dividend stocks?'],
    };
  }
  if (/usd\/?kes|kes\/?usd|shilling|(dollar|usd|currency|exchange rate).*(nse|nairobi|kenya)|(nse|nairobi|kenya).*(dollar|usd|currency|exchange rate)/.test(m)) {
    const sim = priceStore.isSimulated;
    const fxq = priceStore.getQuote('USDKES');
    const rate = fxq && (sim || (fxq.real && !fxq.unavailable)) ? fxq.price : null;
    const y = changeOver(sim || hasRealHistory('USDKES') ? generateHistory('USDKES', 400) : null, 365, rate);
    const move = y ? kesMoveVsUsd(y.from, y.to) : null;
    const r = RECAP_2024;
    return {
      response: `**How the shilling affects NSE returns**\n\nIf you count your money in dollars, an NSE return has three parts: the share price, dividends and the shilling. They compound:\n\n**Return in USD = (1 + return in KES) × (1 + the shilling's move against the dollar) − 1**\n\n**2024 (reported):** NASI rose about ${r.nasi}% in shillings and the shilling gained about ${r.kesVsUsd}% against the dollar. Compounded that is about ${compound(r.nasi, r.kesVsUsd).toFixed(0)}%, close to the reported ${r.usdTotalReturn}% total return in dollar terms.\n\n**Now:** ${rate ? `USD/KES ${rate.toFixed(2)}` : 'USD/KES is not available right now'}${move != null ? `. Over the past year the shilling has ${move >= 0 ? 'gained' : 'lost'} ${Math.abs(move).toFixed(1)}% against the dollar, which ${move >= 0 ? 'adds to' : 'takes off'} returns counted in dollars.` : '.'}\n\n**Why it matters:** foreign investors (about ${Math.round(FOREIGN_SHARE * 100)}% of the market, reported) watch the shilling closely. A steady or stronger shilling supports their buying; a weaker one cuts their returns. Judge a company on its shilling return first, then treat the currency as a separate bet that can reverse.\n\nNSE Hub → Intelligence → Returns & FX splits each stock's return by source.`,
      suggestions: ['How do elections affect the NSE?', 'Best dividend stocks?', "What's happening on the NSE?"],
    };
  }
  if (/dividend|yield|income/.test(m)) {
    const profs = liveDividendProfiles();
    const covered = profs.filter((p) => p.verdict === 'sustainable').sort((a, b) => b.yield - a.yield).slice(0, 6);
    const traps = profs.filter((p) => p.trap);
    const { special } = RECAP_2024;
    return {
      response: `**Covered dividend payers in the TRAIDE universe** (yield at today's price on reference payouts; verify against the latest company announcements):\n\n${covered.map((p) => `- **${p.ticker}** (${p.name}): ${p.yield.toFixed(1)}% yield, covered ${p.cover.toFixed(1)}× by earnings, P/E ${p.pe ? `${p.pe.toFixed(1)}×` : 'n/a'}`).join('\n')}\n\n${traps.length ? `**Possible yield traps:** ${traps.map((p) => `${p.ticker} (${p.yield.toFixed(1)}%, cover ${p.cover ? `${p.cover.toFixed(1)}×` : 'none'})`).join(', ')}. A high yield on thin or shrinking earnings is often a cut waiting to happen.\n\n` : ''}**How to play dividends on the NSE**\n- Dividends are never guaranteed. Each company sets its own policy, and some keep profits to reinvest. Check that earnings **cover** the payout.\n- Know the **book-closure date**. You must be on the register before it to qualify.\n- Prices often drift up ahead of book closure and gap down after. Buying late can mean paying for the dividend you receive.\n- Special dividends are one-offs (e.g. ${special.name}'s KES ${special.dps} special in 2024, reported). Never count them as a yearly yield.\n- Kenyan residents pay 5% withholding tax on listed dividends, so use the net yield in your maths.`,
      suggestions: ['Explain book closure', 'Is SCBK a good dividend stock?', 'How does USD/KES affect stocks?'],
    };
  }
  if (/size|position|how much|risk per|allocate/.test(m)) {
    const riskKes = (balance * riskPct) / 100;
    return {
      response: `**Position sizing for your account**\n\n- Account balance: KES ${fmtKES(balance, { dp: 0 })}\n- Max risk per trade (your rule): **${riskPct}% = KES ${fmtKES(riskKes, { dp: 0 })}**\n\n**Formula:** Shares = Risk KES ÷ (Entry − Stop)\n\nExample: buying at KES 50 with a stop at KES 46 → ${fmtKES(riskKes, { dp: 0 })} ÷ 4 = **${Math.floor(riskKes / 4).toLocaleString()} shares** (KES ${fmtKES(Math.floor(riskKes / 4) * 50, { dp: 0 })} position).\n\nAlso cap any single NSE name at about 20–25% of the portfolio. Liquidity on mid-caps can make exits slow.`,
      suggestions: ['Where should I put my stop?', 'Review my open positions', 'What is ATR?'],
    };
  }
  if (/start|beginner|begin|cds|open an account|new to|how do i buy/.test(m)) {
    return {
      response: `**Getting started on the NSE**\n\nYou buy shares through a stockbroker, never directly from the company. Four bodies make the market work: the **NSE** (the marketplace), your **stockbroker** (executes your orders), the **CDSC** (records who owns which shares) and the **CMA** (the regulator).\n\n1. **Choose a CMA-licensed stockbroker** and **open a CDS account**, usually in the broker's app or online portal. You'll need your ID/passport and KRA PIN.\n2. **Fund your account** (M-Pesa or bank transfer, depending on the broker).\n3. **Place orders** during market hours (Mon–Fri, 09:00–15:00 EAT). The traditional minimum was ${BOARD_LOT} shares; smaller odd-lot orders are now possible. ${BOARD_LOT} shares at KES 18 is KES 1,800 before charges of roughly ${(BROKERAGE_BAND[0] * 100).toFixed(2)}–${(BROKERAGE_BAND[1] * 100).toFixed(0)}%. Use limit orders. Mid-cap liquidity can be thin.\n4. **Settlement** of equity trades is T+3. Shares and cash move three business days after the trade.\n5. **Journal every trade here** with your reasoning, so the coach can spot patterns.\n\n**Two ways to earn:** a rising share price (capital appreciation) and dividends, which depend on each company's profit and policy. NSE prices move in cycles, so keep reading the results of what you own rather than buying and forgetting.\n\n**First 90 days plan:** start with 2–3 large, liquid names (e.g. SCOM, EQTY, KCB), keep each position small, and focus on process over profit.`,
      suggestions: ['What are the trading costs?', 'Explain limit vs market orders', 'Teach me to read a stock'],
    };
  }
  if (/fomo|fear|tilt|emotion|revenge|anxious|scared|greed|psych/.test(m)) {
    const worst = [...st.emo].sort((a, b) => a.net - b.net)[0];
    return {
      response: `${tone}**Let's talk about the mental game.**\n\n${worst && worst.n > 0 ? `From your journal: trades tagged **"${worst.k}"** have a ${worst.wr.toFixed(0)}% win rate and net **KES ${fmtKES(worst.net, { sign: true, dp: 0 })}** across ${worst.n} trades.` : 'Tag emotions on every trade and I will show you exactly what each feeling costs you.'}\n\n**Protocol when you feel FOMO or fear**\n- **Name it.** Write the emotion before clicking buy.\n- **10-minute rule.** No entry until 10 minutes after the urge. The NSE is not fast enough to punish patience.\n- **Pre-commit.** Entry, stop, target and size written *before* the trade.\n- **After two losses in a day, stop.** Review tomorrow.\n\nThe Psychology page shows your tilt curve and emotion-vs-P&L heatmap.`,
      suggestions: ['Show my emotional patterns', 'Build me a pre-trade routine', 'How do I stop revenge trading?'],
    };
  }
  if (/review|performance|my trades|how am i|stats|journal|doing/.test(m)) {
    // Both journals together, in USD (NSE trades converted at the live USD/KES rate when there is one).
    const fx = priceStore.getQuote('USDKES');
    const usdKes = fx && (fx.real || priceStore.isSimulated) ? fx.price : null;
    const all = summarize(normalizeTrades(genericTrades, trades, { usdKes }));
    const pf = all.profitFactor == null ? '—' : Number.isFinite(all.profitFactor) ? all.profitFactor.toFixed(2) : '∞ (no losing trades)';
    return {
      response: `${tone}**Your performance snapshot** (all markets)\n\n- ${genericTrades.length + trades.length} trades logged · ${all.closed} closed · ${all.open} open\n- Net realised **${usd(all.net, { sign: true, dp: 0 })}** · win rate **${all.winRate == null ? '—' : `${all.winRate.toFixed(0)}%`}** · profit factor **${pf}**${all.excluded ? `\n- ${all.excluded} NSE trade${all.excluded === 1 ? '' : 's'} not counted (no USD/KES rate right now)` : ''}\n${st.emo.some((e) => e.k !== 'untagged') ? `- NSE emotions: best **${[...st.emo].sort((a, b) => b.net - a.net)[0].k}** · worst **${[...st.emo].sort((a, b) => a.net - b.net)[0].k}**\n` : ''}\n**Focus for this week:** ${all.closed === 0 ? 'log your trades with entry, exit and reasoning so there is something to review.' : (all.winRate ?? 0) < 50 ? 'be more selective. Only take A-grade setups that pass every checklist item.' : 'protect your edge. Keep size constant and do not increase risk after a winning streak.'}`,
      suggestions: ['What is my biggest leak?', 'Which emotion costs me most?', 'Set a goal for next week'],
    };
  }
  // Setups before market context: "any buy signals today?" is about setups, not the day's moves.
  if (/signal|buy|sell|opportunit|setup|idea/.test(m)) {
    const nseAsked = /\b(nse|nairobi)\b/.test(m);
    const sig = (nseAsked ? generateSignals().map((s) => ({ ...s, label: s.ticker, entry: s.entry_kes, stop: s.stop_kes, target: s.target_kes, dp: 2 })) : globalSignals())
      .filter((s) => s.direction !== 'hold').slice(0, 4);
    if (!sig.length) return { response: 'No instrument passes the setup rules right now (or price history is still loading). Standing aside is a position too.', suggestions: ["What's happening in the market today?", 'Any NSE signals?'] };
    const f = (v, dp) => v.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
    return {
      response: `**Current technical setups${nseAsked ? ' on the NSE' : ''}** (rule-based, not advice):\n\n${sig.map((s) => `- **${s.label}**: ${s.direction.toUpperCase()} · ${s.confidence}% confidence · entry ~${f(s.entry, s.dp)}, stop ${f(s.stop, s.dp)}, target ${f(s.target, s.dp)}\n  ${s.rationale.join('; ')}`).join('\n')}\n\nAlways run a setup through your checklist and size it with your risk rule before acting.`,
      suggestions: ['How reliable are these signals?', 'Size a position for me', nseAsked ? 'Any global signals?' : 'Any NSE signals?'],
    };
  }
  if (/\b(nse|nasi|nairobi)\b/.test(m) && /market|today|movers|happening|sentiment/.test(m)) {
    const mi = marketIntel();
    return {
      response: `**NSE market brief**\n\n${mi.summary}\n\n**Leaders:** ${mi.leaders.slice(0, 3).map((q) => `${q.ticker} ${fmtPct(q.changePct)}`).join(' · ')}\n**Laggards:** ${mi.laggards.slice(0, 3).map((q) => `${q.ticker} ${fmtPct(q.changePct)}`).join(' · ')}\n\n**Macro to watch:** ${mi.macro.slice(0, 3).map((x) => x.factor).join(', ')}.`,
      suggestions: ['Which sector is strongest?', 'Any buy signals today?', 'How does USD/KES affect stocks?'],
    };
  }
  if (/market|today|movers|what.*happening|sentiment/.test(m)) {
    const b = globalMarketBrief();
    if (!b.overview.length) return { response: 'Live prices are not loaded yet, so I can\'t describe the market without guessing. Try again in a moment.', suggestions: ['How am I doing?'] };
    return {
      response: `**Global market brief**${b.tone ? ` · ${b.tone}` : ''}\n\n${b.overview.map((q) => `- ${b.fmt(q)}`).join('\n')}\n\n**Biggest gainers:** ${b.gainers.map(b.fmt).join(' · ')}\n**Biggest losers:** ${b.losers.map(b.fmt).join(' · ')}\n\nPrices are from the app's live feed; anything marked delayed is not real-time.`,
      suggestions: ['Any buy signals today?', 'How am I doing?', "What's happening on the NSE?"],
    };
  }
  return {
    response: `${tone}I'm your trading coach. I can help you with:\n\n- **Market context**: "What's happening in the market today?"\n- **Setups**: "Any buy signals today?" across indices, stocks, FX, commodities and crypto\n- **Review your trading**: "How am I doing?"\n- **Risk & sizing**: "How much should I risk?"\n- **Psychology**: "I keep FOMO-buying"\n- **Nairobi stocks**: "Analyse SCOM", "What are the NSE fees?", "How do elections affect the NSE?", "Is there an NSE index fund?"\n\nI answer from your journal and the app's live market feed.`,
    suggestions: ['How am I doing?', "What's happening in the market today?", 'Any buy signals today?', 'I keep FOMO buying'],
  };
}

// ---------- narratives ------------------------------------------------------
function narratives() {
  const q = priceStore.getQuotes();
  const riskOn = (q.US500.changePct + q.NAS100.changePct) / 2 - q.VIX.changePct / 10;
  const dollar = -q.EURUSD.changePct;
  return [
    { title: riskOn > 0 ? 'Global risk appetite firm' : 'Risk-off undertone', strength: Math.round(clamp(55 + Math.abs(riskOn) * 30, 40, 95)), bias: riskOn > 0 ? 'bullish' : 'bearish', assets: ['US500', 'NAS100', 'VIX'], body: `US equities ${fmtPct(q.US500.changePct)} with the VIX at ${q.VIX.price.toFixed(1)}. ${riskOn > 0 ? 'Supportive for frontier-market inflows, including Kenyan large caps.' : 'Frontier markets typically see outflows when global volatility rises.'}` },
    { title: dollar > 0 ? 'Dollar strength building' : 'Dollar on the back foot', strength: Math.round(clamp(50 + Math.abs(dollar) * 40, 35, 90)), bias: dollar > 0 ? 'bearish' : 'bullish', assets: ['EURUSD', 'USDKES', 'XAUUSD'], body: `EUR/USD ${fmtPct(q.EURUSD.changePct)}. A firmer dollar raises the cost of servicing FX debt for emerging markets and pressures the shilling (USD/KES ${q.USDKES.price.toFixed(2)}).` },
    { title: q.BRENT.changePct > 0 ? 'Oil pushing higher' : 'Oil easing', strength: Math.round(clamp(50 + Math.abs(q.BRENT.changePct) * 15, 35, 90)), bias: q.BRENT.changePct > 0 ? 'bearish' : 'bullish', assets: ['BRENT', 'TOTL', 'KQ'], body: `Brent ${fmtPct(q.BRENT.changePct)} at $${q.BRENT.price.toFixed(2)}. Kenya is a net fuel importer, so higher crude feeds inflation and squeezes airline and transport margins.` },
    { title: 'Gold as the hedge of choice', strength: Math.round(clamp(55 + q.XAUUSD.changePct * 15, 35, 90)), bias: q.XAUUSD.changePct > 0 ? 'bullish' : 'neutral', assets: ['XAUUSD'], body: `Gold ${fmtPct(q.XAUUSD.changePct)} at ${usd(q.XAUUSD.price)}. Central-bank buying and geopolitical risk keep the bid structurally supported.` },
    { title: 'Crypto momentum', strength: Math.round(clamp(50 + Math.abs(q.BTCUSD.changePct) * 8, 30, 90)), bias: q.BTCUSD.changePct > 0 ? 'bullish' : 'bearish', assets: ['BTCUSD', 'ETHUSD'], body: `BTC ${fmtPct(q.BTCUSD.changePct)}, ETH ${fmtPct(q.ETHUSD.changePct)}. Crypto often trades as a high-beta read on global liquidity.` },
  ];
}

// ---------- personal insight -----------------------------------------------
function personalInsight({ trades = [], genericTrades = [], emotions = [], user = {} }) {
  const st = nseTradeStats(trades);
  const gst = tradeStats(genericTrades);
  const topTicker = Object.entries(groupBy(trades, 'ticker')).sort((a, b) => b[1].length - a[1].length)[0];
  const intens = avg(emotions, (e) => e.intensity);
  const archetype = gst.winRate > 55 && gst.profitFactor > 1.5 ? 'The Sniper' : st.closed.length > 20 ? 'The Grinder' : intens > 6 ? 'The Feeler' : 'The Builder';
  return {
    archetype,
    summary: `${user.full_name?.split(' ')[0] ?? 'You'} trade like **${archetype}**. ${topTicker ? `Your most-traded NSE name is ${topTicker[0]} (${topTicker[1].length} trades). ` : ''}Across ${gst.closed + st.closed.length} closed trades, your combined win rate is ${(((gst.wins + st.wins.length) / Math.max(1, gst.closed + st.closed.length)) * 100).toFixed(0)}%. ${intens > 6 ? 'Emotional intensity runs high. Your biggest edge right now is calm, not analysis.' : 'Your emotional baseline is steady, which is a real asset.'}`,
    strengths: [gst.profitFactor > 1.2 ? 'Positive expectancy across your global book' : 'Consistent journaling habit', st.wr >= 50 ? 'NSE stock selection beats a coin flip' : 'Willingness to take and record losses'],
    growth: [gst.avgLoss > gst.avgWin ? 'Let winners run: average win trails average loss' : 'Scale position size gradually as the edge proves out', 'Tag every trade with an emotion for sharper insights'],
  };
}

// ---------- lesson draft (no model) -------------------------------------------
/**
 * "Draft from my notes" without a language model (demo mode, or no model configured on the server):
 * splits the notes into sections at "# Heading" lines, keeps the text as written, turns each YouTube
 * link into a video block and lists it as a source. No quiz: the admin writes it in the editor.
 */
function lessonSkeleton({ notes = '', track = '' }) {
  const text = String(notes).trim();
  if (text.length < 20) throw new Error('Paste a few lines of notes or links first.');
  const sections = [];
  let cur = null;
  const open = (h) => { cur = { h, blocks: [] }; sections.push(cur); };
  for (const para of text.split(/\n{2,}/)) {
    const lines = para.split('\n');
    if (/^#{1,3}\s+/.test(lines[0])) { open(lines.shift().replace(/^#{1,3}\s+/, '').trim()); }
    if (!cur) open('Overview');
    const body = [];
    for (const line of lines) {
      const yt = youtubeLinks(line);
      if (yt.length && line.trim() === yt.map((l) => l.url).join(' ').trim()) {
        cur.blocks.push(...yt.map((l) => ({ type: 'video', url: l.url })));
      } else body.push(line);
    }
    if (body.join('').trim()) cur.blocks.push({ type: 'text', text: body.join('\n').trim() });
  }
  const firstText = sections.flatMap((s) => s.blocks).find((b) => b.type === 'text')?.text || '';
  const { lesson } = normalizeLesson({
    title: (sections[0]?.h !== 'Overview' && sections[0]?.h) || firstText.split(/[.\n]/)[0].slice(0, 80) || 'New lesson',
    summary: firstText.split(/(?<=\.)\s/)[0].slice(0, 160),
    track, status: 'draft', sections, quiz: [],
  });
  ensureVideos(lesson, text);
  return {
    lesson,
    warnings: ['AI drafting is not set up, so this is a plain skeleton of your notes: rewrite the text in your own words and add 3 to 5 quiz questions.'],
    model: null,
  };
}

// ---------- dispatcher ------------------------------------------------------
export async function runAI(task, ctx = {}) {
  switch (task) {
    case 'coach': return coach(ctx);
    case 'signals': return { signals: generateSignals() };
    case 'global_signals': return { signals: globalSignals() };
    case 'market_intel': return marketIntel();
    case 'journal_analysis': return journalAnalysis(ctx);
    case 'trade_analysis': return tradeAnalysis(ctx);
    case 'predictive': return predictive(ctx);
    case 'stock_score': return scoreStock(ctx.ticker);
    case 'narratives': return { narratives: narratives() };
    case 'personal_insight': return personalInsight(ctx);
    case 'lesson_draft': return lessonSkeleton(ctx);
    case 'quiz_explain':
      return { explanation: ctx.correct ? `Correct. ${ctx.explanation}` : `Not quite. The answer is "${ctx.answer}". ${ctx.explanation}` };
    default:
      return coach(ctx);
  }
}

export { pick };
