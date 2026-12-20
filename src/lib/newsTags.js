/**
 * Tags market headlines with the instruments, currencies and asset classes they are about, and
 * ranks them for one user (their watchlist and most-traded instruments first, general news too).
 * Shared by the server (tagging when headlines arrive; the AI briefing) and the browser (ranking).
 */
import { INSTRUMENTS, INSTRUMENT_MAP, NSE_EODHD, isPythKey, pythClass } from './instruments.js';
import { NSE_STOCKS } from '../components/nse/nseData.js';

const ccy = (...c) => ({ currencies: c, classes: ['forex'] });
const RULES = [
  [/\bgold\b|\bxau\b|bullion/i, { symbols: ['XAUUSD'], classes: ['commodities'] }],
  [/\bsilver\b|\bxag\b/i, { symbols: ['XAGUSD'], classes: ['commodities'] }],
  [/\bbrent\b/i, { symbols: ['BRENT'], classes: ['commodities'] }],
  [/\bwti\b|\bcrude\b|\bopec\+?|\boil (price|prices|market|futures)\b|\boil\b/i, { symbols: ['WTI', 'BRENT'], classes: ['commodities'] }],
  [/natural gas|\bnat ?gas\b|\blng\b/i, { symbols: ['NATGAS'], classes: ['commodities'] }],
  [/\bcopper\b|\bwheat\b|\bcorn\b|\bcommodit/i, { classes: ['commodities'] }],
  [/\bbitcoin\b|\bbtc\b/i, { symbols: ['BTCUSD'], classes: ['crypto'] }],
  [/\bether(eum)?\b|\beth\b/i, { symbols: ['ETHUSD'], classes: ['crypto'] }],
  [/\bsolana\b/i, { symbols: ['SOLUSD'], classes: ['crypto'] }],
  [/\bxrp\b|\bripple\b/i, { symbols: ['XRPUSD'], classes: ['crypto'] }],
  [/\bcrypto|stablecoin|\bdefi\b|blockchain|\btoken\b|altcoin/i, { classes: ['crypto'] }],
  [/s&p ?500|\bspx\b|wall street|\bu\.?s\.? stocks\b|\bstock market\b/i, { symbols: ['US500'], classes: ['indices'] }],
  [/\bnasdaq\b/i, { symbols: ['NAS100'], classes: ['indices'] }],
  [/\bdow\b/i, { symbols: ['US30'], classes: ['indices'] }],
  [/\bftse\b/i, { symbols: ['UK100'], classes: ['indices'] }],
  [/\bdax\b/i, { symbols: ['DE40'], classes: ['indices'] }],
  [/\bnikkei\b/i, { symbols: ['JP225'], classes: ['indices'] }],
  [/\bvix\b|volatility index/i, { symbols: ['VIX'], classes: ['indices'] }],
  [/\bstocks?\b|\bshares\b|\bequit(y|ies)\b|\bearnings\b|\bipo\b/i, { classes: ['stocks'] }],
  [/\bfed\b|\bfomc\b|powell|federal reserve|\btreasur(y|ies)\b|non-?farm|\bnfp\b|\bpayrolls\b|\bdollar\b|\busd\b|\bdxy\b|\bu\.?s\.? (cpi|inflation|jobs|gdp|economy|retail sales|pce)\b/i, ccy('USD')],
  [/\becb\b|lagarde|euro ?zone|euro area|\beuro\b|\beur\b/i, ccy('EUR')],
  [/\bboe\b|bank of england|sterling|\bpound\b|\bgbp\b|\buk (cpi|inflation|gdp|jobs|economy|wages)\b|\bbritain\b|\bbritish\b/i, ccy('GBP')],
  [/\bboj\b|bank of japan|\byen\b|\bjpy\b|\bjapan(ese)?\b/i, ccy('JPY')],
  [/\brba\b|\baussie\b|\baud\b|\baustralia(n)?\b/i, ccy('AUD')],
  [/\brbnz\b|\bkiwi\b|\bnzd\b|new zealand/i, ccy('NZD')],
  [/bank of canada|\bloonie\b|\bcad\b|\bcanad(a|ian)\b/i, ccy('CAD')],
  [/\bsnb\b|swiss franc|\bchf\b|\bswitzerland\b|\bswiss\b/i, ccy('CHF')],
  [/\bpboc\b|\byuan\b|\brenminbi\b|\bcny\b|\bchina\b|\bchinese\b/i, ccy('CNY')],
  [/\bkenya(n)?\b|\bnairobi\b|\bcbk\b|\bshilling\b|nairobi securities|\bnse\b/i, { currencies: ['KES'], classes: ['stocks'] }],
];

const MAJORS = 'EUR|GBP|USD|JPY|AUD|NZD|CAD|CHF|KES|CNY';
const PAIR = new RegExp(`\\b(${MAJORS})\\s?\\/?\\s?(${MAJORS})\\b`, 'g');

// Company names and tickers of the built-in stocks, plus Nairobi listings.
const COMPANIES = [
  ...INSTRUMENTS.filter((i) => i.cls === 'stocks').map((i) => {
    const names = [i.name.split(' ')[0], ...(i.symbol === 'GOOGL' ? ['Google'] : []), ...(i.symbol === 'META' ? ['Facebook', 'Instagram'] : [])];
    return { symbol: i.symbol, re: new RegExp(`\\b(${names.join('|')})\\b`, 'i'), ticker: new RegExp(`\\b${i.symbol}\\b`) };
  }),
  // Nairobi listings: a distinctive first word of the name (Safaricom, KenGen, Britam...) or the ticker.
  // Generic words (Equity, Diamond, Crown...) and globally shared names (TotalEnergies, BAT) are left out.
  ...NSE_STOCKS.filter((s) => NSE_EODHD[s.ticker]).map((s) => {
    const first = s.name.split(' ')[0];
    const distinctive = first.length > 4 && !/^(kenya|east|standard|british|national|totalenergies|equity|diamond|crown|nation|co-operative)$/i.test(first);
    return {
      symbol: s.ticker,
      re: distinctive ? new RegExp(`\\b${first.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i') : null,
      ticker: s.ticker.length >= 3 && !['BAT', 'BRIT'].includes(s.ticker) ? new RegExp(`\\b${s.ticker}\\b`) : null,
      nse: true,
    };
  }),
];

const add = (set, list = []) => list.forEach((x) => set.add(x));

/**
 * Tags for a headline: { symbols, currencies, classes }.
 * hint: the feed's own topic ('forex' | 'crypto' | 'stocks' | ...) used when nothing else matches.
 * related: symbols the provider says the story is about (e.g. Finnhub company news).
 */
export function tagHeadline(title = '', { hint = null, related = [] } = {}) {
  const symbols = new Set();
  const currencies = new Set();
  const classes = new Set();
  for (const [re, t] of RULES) {
    if (!re.test(title)) continue;
    add(symbols, t.symbols); add(currencies, t.currencies); add(classes, t.classes);
  }
  for (const m of title.toUpperCase().matchAll(PAIR)) {
    if (m[1] === m[2]) continue;
    currencies.add(m[1]); currencies.add(m[2]); classes.add('forex');
    if (INSTRUMENT_MAP[m[1] + m[2]]) symbols.add(m[1] + m[2]);
  }
  for (const c of COMPANIES) {
    if ((c.re && c.re.test(title)) || (c.ticker && c.ticker.test(title))) {
      symbols.add(c.symbol); classes.add('stocks');
      if (c.nse) currencies.add('KES');
    }
  }
  for (const r of related) if (INSTRUMENT_MAP[r] || NSE_EODHD[r]) { symbols.add(r); classes.add(INSTRUMENT_MAP[r]?.cls || 'stocks'); }
  if (!classes.size && hint) classes.add(hint);
  return { symbols: [...symbols], currencies: [...currencies], classes: [...classes] };
}

/** Short labels to show on a headline, most specific first. */
export function tagLabels(tags, max = 3) {
  const classLabel = { forex: 'FX', crypto: 'Crypto', commodities: 'Commodities', stocks: 'Stocks', indices: 'Indices' };
  const out = [
    ...(tags?.symbols || []).map((s) => INSTRUMENT_MAP[s]?.label || s),
    ...(tags?.currencies || []).filter((c) => !(tags.symbols || []).some((s) => s.includes(c))),
    ...(tags?.symbols?.length || tags?.currencies?.length ? [] : (tags?.classes || []).map((c) => classLabel[c] || c)),
  ];
  return [...new Set(out)].slice(0, max);
}

/** What one user follows: from their watchlist and the symbols in their journal. */
export function userInterests(symbolsList = []) {
  const symbols = new Set();
  const currencies = new Set();
  const classes = new Set();
  for (const raw of symbolsList) {
    const s = String(raw || '').toUpperCase().trim();
    if (!s || s === '—') continue;
    symbols.add(s);
    const i = INSTRUMENT_MAP[s];
    if (i) {
      classes.add(i.cls);
      if (i.cls === 'forex') { currencies.add(s.slice(0, 3)); currencies.add(s.slice(3, 6)); }
      if (i.cls === 'commodities' || i.cls === 'crypto' || i.market === 'US') currencies.add('USD');
    } else if (NSE_EODHD[s]) {
      classes.add('stocks'); currencies.add('KES');
    } else if (isPythKey(raw)) {
      const c = pythClass(String(raw).slice(2));
      if (c) classes.add(c);
    } else if (/^[A-Z]{6}$/.test(s)) {
      classes.add('forex'); currencies.add(s.slice(0, 3)); currencies.add(s.slice(3, 6));
    }
  }
  return { symbols, currencies, classes };
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The headlines about one instrument, best first: [{ ...headline, direct }].
 * direct: the headline is tagged with the instrument itself (or, for a currency pair, both of its
 * currencies). Otherwise it is about one of the pair's currencies only, and fills the list only when
 * there are too few direct ones. Instruments the tagger does not know (searched-for symbols) are
 * matched on their ticker or the distinctive first word of their name.
 */
export function headlinesFor({ symbol, label, name } = {}, items = [], { max = 4 } = {}) {
  const s = String(symbol || '').toUpperCase();
  if (!s) return [];
  const known = !!(INSTRUMENT_MAP[s] || NSE_EODHD[s]);
  const pair = (INSTRUMENT_MAP[s]?.cls === 'forex' || (!known && /^[A-Z]{6}$/.test(s))) ? [s.slice(0, 3), s.slice(3, 6)] : null;
  let fallback = null;
  if (!known && !pair) {
    const ticker = String(label || '').replace(/\/.*$/, '').trim();
    const first = String(name || '').split(/\s+/)[0] || '';
    const res = [
      /^[A-Z][A-Z0-9.]{1,9}$/.test(ticker) ? new RegExp(`\\b${escapeRe(ticker)}\\b`) : null,
      first.length > 4 && !/^(the|global|first|united|american|national|international)$/i.test(first) ? new RegExp(`\\b${escapeRe(first)}\\b`, 'i') : null,
    ].filter(Boolean);
    if (res.length) fallback = (title) => res.some((re) => re.test(title));
  }
  const scored = [];
  for (const h of items) {
    const t = h.tags || {};
    let direct = (t.symbols || []).includes(s) || (fallback ? fallback(h.title || '') : false);
    let partial = false;
    if (pair && !direct) {
      const cur = t.currencies || [];
      const hits = pair.filter((c) => cur.includes(c)).length;
      direct = hits === 2;
      // About one of the pair's currencies alone (e.g. a Fed story for EUR/USD), not another pair (AUD/USD).
      partial = hits === 1 && cur.every((c) => pair.includes(c));
    }
    if (direct || partial) scored.push({ ...h, direct });
  }
  scored.sort((a, b) => (b.direct - a.direct) || Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  const directOnes = scored.filter((h) => h.direct);
  return (directOnes.length >= 2 ? directOnes : scored).slice(0, max);
}

/**
 * Headlines ordered for one user: fresh news first, with a boost for news about what they watch
 * and trade, so general market news still shows. Adds `relevant: true` to the ones about them.
 */
export function rankHeadlines(items = [], interests = userInterests([]), now = Date.now()) {
  return items
    .map((it) => {
      const t = it.tags || {};
      let match = 0;
      for (const s of t.symbols || []) if (interests.symbols.has(s)) match += 3;
      for (const c of t.currencies || []) if (interests.currencies.has(c)) match += 1.5;
      for (const c of t.classes || []) if (interests.classes.has(c)) match += 0.75;
      match = Math.min(match, 6);
      const ageH = Math.max(0, (now - Date.parse(it.publishedAt)) / 3600_000);
      const recency = Math.max(0, 1 - ageH / 24) * 4;
      return { ...it, relevant: match >= 1.5, score: recency + match };
    })
    .sort((a, b) => b.score - a.score || Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}
