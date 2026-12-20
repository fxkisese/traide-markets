import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Sparkles, ArrowRight, Clock } from 'lucide-react';
import { Card, CardHeader, Badge, Button, Markdown, Skeleton } from '../components/ui';
import { useEntityList } from '../lib/hooks';
import { useAuth } from '../lib/AuthContext';
import { useLivePrices, useMarketStatus } from '../components/market/useLivePrice';
import { priceStore } from '../components/market/priceEngine';
import { normalizeTrades, summarize, mostTraded } from '../lib/journalStats';
import EconomicCalendar from '../components/market/EconomicCalendar';
import NewsFeed from '../components/market/NewsFeed';
import MyInstrumentsNews from '../components/market/MyInstrumentsNews';
import { fetchBriefing, localBriefing } from '../api/market';
import { cn } from '../lib/utils';

/*
 * Home is about the markets: today's briefing, the economic calendar, market news, and news about
 * the user's own instruments. Journal numbers (P&L, discipline, equity, trades) live on the Journal
 * page; "Log trade" and the market sessions float on every page (components/FloatingWidgets.jsx).
 */

// Journal re-read (for the briefing and news ranking), so trades added, edited or deleted on another device show up without a reload.
// (Writes in this browser, in any tab, refresh the stats at once: see onDataChange.)
const REFRESH_MS = 30_000;
const LIVE = { refetchInterval: REFRESH_MS, refetchOnWindowFocus: true };

function greetingFor(h) {
  if (h >= 5 && h < 12) return 'Good morning';
  if (h >= 12 && h < 17) return 'Good afternoon';
  return 'Good evening';
}

/** Greeting from the viewer's local clock, re-checked every minute. */
function useGreeting() {
  const [h, setH] = useState(() => new Date().getHours());
  useEffect(() => {
    const id = setInterval(() => setH(new Date().getHours()), 60_000);
    return () => clearInterval(id);
  }, []);
  return greetingFor(h);
}

const shown = (q, simulated) => !!q && !q.unavailable && (simulated || q.real);

export default function Home() {
  const { user } = useAuth();
  const { data: trades = [] } = useEntityList('Trade', { sort: 'entry_date', ...LIVE });
  const { data: nse = [] } = useEntityList('NSETrade', LIVE);
  const { data: watchItems = [] } = useEntityList('WatchlistItem', { sort: 'created_date', refetchOnWindowFocus: true });
  const { data: nseWatch = [] } = useEntityList('NSEWatchlist', { refetchOnWindowFocus: true });
  const quotes = useLivePrices();
  const market = useMarketStatus();
  const simulated = market.mode === 'simulated';
  const greeting = useGreeting();
  const firstName = user?.full_name?.trim().split(/\s+/)[0] || 'Trader';

  // Both journals, in USD (Nairobi trades converted at the live USD/KES rate when there is one).
  const usdKes = shown(quotes.USDKES, simulated) ? quotes.USDKES.price : null;
  const rows = useMemo(() => normalizeTrades(trades, nse, { usdKes }), [trades, nse, usdKes]);
  const st = useMemo(() => summarize(rows), [rows]);

  // Watchlist: the new any-instrument list, plus the older Nairobi list.
  const watchlist = useMemo(() => {
    const seen = new Set();
    const out = [];
    for (const w of watchItems) if (w.symbol && !seen.has(w.symbol)) { seen.add(w.symbol); out.push({ id: w.id, entity: 'WatchlistItem', symbol: w.symbol, label: w.label, name: w.name }); }
    for (const w of nseWatch) if (w.ticker && !seen.has(w.ticker)) { seen.add(w.ticker); out.push({ id: w.id, entity: 'NSEWatchlist', symbol: w.ticker, label: w.ticker, name: w.company_name }); }
    return out;
  }, [watchItems, nseWatch]);
  const watchKey = watchlist.map((w) => w.symbol).join(',');
  // Every instrument in either journal, most recently traded first.
  const journalSymbols = useMemo(() => {
    const last = new Map();
    for (const r of rows) if (r.symbol && r.symbol !== '—') last.set(r.symbol, Math.max(last.get(r.symbol) ?? 0, Date.parse(r.openedAt || '') || 0));
    return [...last.entries()].sort((a, b) => b[1] - a[1]).map(([s]) => s);
  }, [rows]);
  // News is ranked by what the user watches and the instruments they trade most.
  const newsSymbols = useMemo(() => [...watchlist.map((w) => w.symbol), ...mostTraded(rows, 5).map((t) => t.symbol)], [watchKey, rows]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { priceStore.setWatchSymbols(watchlist.map((w) => w.symbol)); }, [watchKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Changes whenever a trade is added, edited or deleted, so the briefing follows the journal.
  const journalKey = useMemo(() => {
    const latest = [...trades, ...nse].reduce((m, t) => (String(t.updated_date || t.created_date || '') > m ? String(t.updated_date || t.created_date) : m), '');
    return `${trades.length}:${nse.length}:${st.closed}:${Math.round(st.net)}:${latest}`;
  }, [trades, nse, st.closed, st.net]);

  return (
    <div className="space-y-5">
      <header data-tour="home-hero">
        <p className="text-xs text-slate-500">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-100 sm:text-[28px]">{greeting}, {firstName}</h1>
      </header>

      <div className="grid gap-5 xl:grid-cols-3">
        <BriefingCard rows={rows} quotes={quotes} watched={watchlist.map((w) => w.symbol)} simulated={simulated} journalKey={journalKey} enabled={!!user} />
        <EconomicCalendar className="xl:col-span-2" enabled={!!user && !simulated} />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <MyInstrumentsNews className="xl:col-span-2" watchlist={watchlist} journalSymbols={journalSymbols} quotes={quotes} simulated={simulated} enabled={!!user && !simulated} />
        <NewsFeed symbols={newsSymbols} enabled={!!user && !simulated} />
      </div>
    </div>
  );
}

/* -------------------------------- Briefing -------------------------------- */
function BriefingCard({ className, rows, quotes, watched, simulated, journalKey, enabled }) {
  const remote = useQuery({
    queryKey: ['briefing', watched.join(','), journalKey],
    queryFn: fetchBriefing,
    enabled: enabled && !simulated,
    staleTime: 5 * 60_000,
    refetchInterval: 15 * 60_000,
    retry: 0,
  });
  // Demo mode, or the server could not write one: the same facts, written up in the browser.
  const fallback = useMemo(
    () => ((simulated || remote.isError) ? localBriefing({ rows, quotes, watched }) : null),
    // Quotes change every few seconds; the fallback only needs to follow the journal and the watchlist.
    [simulated, remote.isError, journalKey, watched.join(','), Object.keys(quotes).length], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const b = remote.data || fallback;
  return (
    <Card data-tour="home-briefing" className={cn('flex flex-col overflow-hidden', className)}>
      <CardHeader label="Coach AI" title="Today's briefing" icon={Sparkles} iconTone="text-purple-400"
        actions={b && <Badge tone={b.generatedBy === 'claude' ? 'purple' : 'slate'}>{b.generatedBy === 'claude' ? 'AI' : 'Auto'}</Badge>} />
      <div className="relative flex-1 overflow-y-auto px-4 py-3" style={{ maxHeight: 360 }}>
        {b ? <Markdown text={b.text} className="text-xs" /> : <div className="space-y-2"><Skeleton className="h-3 w-3/4" /><Skeleton className="h-3 w-full" /><Skeleton className="h-3 w-2/3" /></div>}
        {b && !simulated && b.delayed && <p className="mt-2 flex items-center gap-1 text-2xs text-slate-500"><Clock className="h-2.5 w-2.5" />Some prices are delayed.</p>}
      </div>
      <div className="border-t border-slate-800/70 p-3">
        <Link to="/Coach"><Button variant="subtle" size="sm" className="w-full">Continue with coach <ArrowRight className="h-3 w-3" /></Button></Link>
      </div>
    </Card>
  );
}
