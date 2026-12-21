/**
 * Browser side of the market data module. All provider calls happen on the server
 * (GET /api/market/*); no API key is ever sent to or held by the browser.
 * In demo mode (VITE_DATA_MODE=local) there is no server, so search and the briefing run locally.
 */
import { priceStore } from '../components/market/priceEngine';
import { INSTRUMENTS, NSE_EODHD, OVERVIEW_SYMBOLS } from '../lib/instruments';
import { NSE_STOCKS } from '../components/nse/nseData';
import { briefingFromFacts } from '../lib/briefingTemplate';
import { summarize, mostTraded } from '../lib/journalStats';
import { marketMood, watchList, focusNote } from '../lib/marketMood';

async function getJSON(path) {
  const res = await fetch(path, { credentials: 'same-origin', headers: { Accept: 'application/json' } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
  return body;
}

const NSE_NAMES = Object.fromEntries(NSE_STOCKS.map((s) => [s.ticker, s.name]));

function localSearch(q) {
  const n = q.trim().toUpperCase();
  if (!n) return [];
  const all = [
    ...INSTRUMENTS.map((i) => ({ symbol: i.symbol, label: i.label, name: i.name, cls: i.cls, market: i.market })),
    ...Object.keys(NSE_EODHD).map((t) => ({ symbol: t, label: t, name: NSE_NAMES[t] || t, cls: 'stocks', market: 'NSE' })),
  ];
  return all
    .map((r) => {
      const s = r.symbol.toUpperCase() === n || r.label.toUpperCase() === n ? 3 : r.symbol.startsWith(n) || r.label.toUpperCase().startsWith(n) ? 2 : r.name.toUpperCase().includes(n) ? 1 : 0;
      return [s, r];
    })
    .filter(([s]) => s)
    .sort((a, b) => b[0] - a[0])
    .slice(0, 20)
    .map(([, r]) => ({ ...r, available: true }));
}

/** Instrument search for the watchlist: [{ symbol, label, name, cls, market, available }]. */
export async function searchInstruments(q) {
  if (priceStore.isSimulated) return localSearch(q);
  return (await getJSON(`/api/market/search?q=${encodeURIComponent(q)}`)).results || [];
}

const viewerTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { return ''; } };

/** The server's briefing (Claude, or its fact template). Event times in it are in the viewer's time zone. */
export const fetchBriefing = () => getJSON(`/api/market/briefing?tz=${encodeURIComponent(viewerTz())}`);

/** Economic calendar: { source, hasActuals, updatedAt, stale, refreshSeconds, error, note, events }. Needs the server. */
export const fetchCalendar = () => getJSON('/api/market/calendar');

/** Market headlines, tagged: { sources, updatedAt, stale, error, items: [{ id, title, url, source, publishedAt, tags }] }. */
export const fetchNews = () => getJSON('/api/market/news');

/**
 * News about the user's own instruments (watchlist + journal): { generatedAt, newsUpdatedAt, newsStale, newsError, sources,
 * instruments: [{ symbol, label, name, from, journaled, headlines, summary: { text, by: 'claude'|'template', model, at, sources } | null }] }.
 */
export const fetchMyNews = () => getJSON('/api/market/my-news');

/** The same briefing built in the browser from data already on screen (demo mode, or the server is unreachable). */
export function localBriefing({ rows, quotes, watched = [] }) {
  const fact = (s) => quotes[s] && (quotes[s].real || priceStore.isSimulated) && {
    symbol: s, label: quotes[s].label || s, price: quotes[s].price, changePct: quotes[s].changePct, status: quotes[s].status,
  };
  const focusSymbols = [...new Set([...watched, ...mostTraded(rows, 5).map((t) => t.symbol)])].filter((s) => fact(s)).slice(0, 8);
  const since = Date.now() - 30 * 864e5;
  const recent = rows.filter((r) => r.status === 'open' || (r.closedAt && Date.parse(r.closedAt) >= since));
  const s = summarize(recent);
  const closed = recent.filter((r) => r.status === 'closed' && r.pnl != null);
  const worst = closed.reduce((w, r) => (!w || r.pnl < w.pnl ? r : w), null);
  const facts = {
    personalized: focusSymbols.length > 0,
    focus: (focusSymbols.length ? focusSymbols : OVERVIEW_SYMBOLS).map(fact).filter(Boolean),
    overview: OVERVIEW_SYMBOLS.map(fact).filter(Boolean),
    perf: rows.length ? { days: 30, closed: s.closed, open: s.open, net: s.net, winRate: s.winRate, profitFactor: s.profitFactor, best: s.best, worst: s.worst, worstSymbol: worst?.symbol } : null,
  };
  const traded = mostTraded(rows, 5).map((t) => t.symbol);
  const mood = marketMood(Object.fromEntries(facts.overview.map((x) => [x.symbol, x])), { mine: [...watched, ...traded] });
  // No daily candles in the browser, so no support and resistance here.
  const m = facts.personalized ? facts.focus[0] : null;
  return {
    mood,
    main: m ? { ...m, support: null, resistance: null, note: focusNote(m, mood) } : null,
    watch: watchList({ mood, focus: facts.focus }),
    text: briefingFromFacts(facts), generatedBy: 'template', personalized: facts.personalized,
    delayed: facts.focus.concat(facts.overview).some((x) => x.status !== 'live'), asOf: new Date().toISOString(),
  };
}
