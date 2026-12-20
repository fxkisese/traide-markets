import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Sparkles, ArrowRight, Eye, Zap, Flame, Plus, Search, X, Clock } from 'lucide-react';
import { Card, CardHeader, Sparkline, Badge, Button, Delta, Markdown, Skeleton, Tabs, Input } from '../components/ui';
import { useEntityList, useEntityMutations, useAI } from '../lib/hooks';
import { useAuth } from '../lib/AuthContext';
import { useLivePrices, useMarketStatus } from '../components/market/useLivePrice';
import { priceStore } from '../components/market/priceEngine';
import { ASSET_CLASSES } from '../lib/instruments';
import { normalizeTrades, summarize, mostTraded } from '../lib/journalStats';
import EconomicCalendar from '../components/market/EconomicCalendar';
import NewsFeed from '../components/market/NewsFeed';
import { searchInstruments, fetchBriefing, localBriefing } from '../api/market';
import { cn, fmtNum, fmtPct } from '../lib/utils';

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
const compactUsd = (v) => `${v < 0 ? '-' : ''}$${Math.abs(v) >= 1000 ? `${(Math.abs(v) / 1000).toFixed(1)}k` : Math.abs(v).toFixed(0)}`;

/** "delayed" / "close" marker next to a price that is not real-time. */
function Freshness({ q, simulated }) {
  if (simulated || !q || q.status === 'live' || !q.status) return null;
  return (
    <span title={q.stale ? 'Provider unavailable: last saved price' : q.status === 'close' ? 'Last closing price' : 'Delayed price'}
      className="inline-flex items-center gap-0.5 text-2xs text-slate-500">
      <Clock className="h-2.5 w-2.5" />{q.status === 'close' ? 'close' : 'delayed'}
    </span>
  );
}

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
  // News is ranked by what the user watches and the instruments they trade most.
  const newsSymbols = useMemo(() => [...watchlist.map((w) => w.symbol), ...mostTraded(rows, 5).map((t) => t.symbol)], [watchKey, rows]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { priceStore.setWatchSymbols(watchlist.map((w) => w.symbol)); }, [watchKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const heroQuotes = ['US500', 'XAUUSD', 'BTCUSD'].map((t) => quotes[t]).filter((q) => shown(q, simulated));
  // Setups across global instruments, re-scored as prices update.
  const priceVersion = `${market.updatedAt || ''}:${market.historyAt || ''}`;
  const { data: sig } = useAI('global_signals', {}, { key: ['home', priceVersion], enabled: market.mode === 'real' || simulated });
  // Changes whenever a trade is added, edited or deleted, so the briefing follows the journal.
  const journalKey = useMemo(() => {
    const latest = [...trades, ...nse].reduce((m, t) => (String(t.updated_date || t.created_date || '') > m ? String(t.updated_date || t.created_date) : m), '');
    return `${trades.length}:${nse.length}:${st.closed}:${Math.round(st.net)}:${latest}`;
  }, [trades, nse, st.closed, st.net]);

  return (
    <div className="space-y-5">
      {/* Greeting. Journal numbers (P&L, discipline, equity, recent trades) live on the Journal page. */}
      <Card data-tour="home-hero" className="overflow-hidden">
        <div className="p-4 sm:p-6">
          <p className="text-xs text-slate-500">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-100 sm:text-[28px]">
            {greeting}, {firstName}
          </h1>
          {heroQuotes.length > 0 && (
            <p className="mt-1.5 max-w-xl text-[13px] text-slate-400">
              {heroQuotes.map((q, i) => (
                <span key={q.ticker}>
                  {i > 0 && (i === heroQuotes.length - 1 ? ' and ' : ', ')}
                  {q.label} <span className={cn('num', q.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{fmtPct(q.changePct)}</span>
                </span>
              ))}
              .
            </p>
          )}
        </div>
      </Card>

      <div className="grid gap-5 xl:grid-cols-3">
        <BriefingCard className="xl:col-span-2" rows={rows} quotes={quotes} watched={watchlist.map((w) => w.symbol)} simulated={simulated} journalKey={journalKey} enabled={!!user} />
        <WatchlistCard watchlist={watchlist} quotes={quotes} simulated={simulated} />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <EconomicCalendar className="xl:col-span-2" enabled={!!user && !simulated} />
        <NewsFeed symbols={newsSymbols} enabled={!!user && !simulated} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <MoversCard quotes={quotes} simulated={simulated} />

        {/* Signals */}
        <Card data-tour="home-signals">
          <CardHeader label="AI signals" title="Highest conviction setups" icon={Zap} iconTone="text-blue-400" actions={<Link to="/Coach"><Button size="xs" variant="ghost">Ask coach</Button></Link>} />
          <div className="space-y-2 p-3">
            {!sig && market.mode !== 'error' && Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-16" />)}
            {!sig && market.mode === 'error' && <p className="px-1 py-6 text-center text-xs text-slate-500">Prices are unavailable, so no setups can be scored.</p>}
            {sig && !sig.signals.some((s) => s.direction !== 'hold') && <p className="px-1 py-6 text-center text-xs text-slate-500">No high-conviction setups right now.</p>}
            {sig?.signals.filter((s) => s.direction !== 'hold').slice(0, 3).map((s) => (
              <Link key={s.ticker} to={`/MarketAnalyzer?s=${encodeURIComponent(s.ticker)}`} className="block rounded-lg border border-slate-800 bg-slate-950/50 p-3 transition hover:border-slate-700">
                <div className="flex items-center gap-2">
                  <span className="text-[13px] font-semibold text-slate-50">{s.label}</span>
                  <Badge tone={s.direction === 'buy' ? 'emerald' : 'rose'}>{s.direction}</Badge>
                  <span className="text-2xs text-slate-500">{ASSET_CLASSES.find((c) => c.id === s.cls)?.label}</span>
                  <span className="num ml-auto text-xs text-slate-400">{s.confidence}%</span>
                </div>
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-slate-800"><div className={cn('h-full rounded-full', s.direction === 'buy' ? 'bg-emerald-500' : 'bg-rose-500')} style={{ width: `${s.confidence}%` }} /></div>
                <p className="mt-2 truncate text-2xs text-slate-500">{s.rationale.join(' · ')}</p>
              </Link>
            ))}
          </div>
        </Card>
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
      <div className="relative flex-1 overflow-y-auto px-4 py-3" style={{ maxHeight: 300 }}>
        {b ? <Markdown text={b.text} className="text-xs" /> : <div className="space-y-2"><Skeleton className="h-3 w-3/4" /><Skeleton className="h-3 w-full" /><Skeleton className="h-3 w-2/3" /></div>}
        {b && !simulated && b.delayed && <p className="mt-2 flex items-center gap-1 text-2xs text-slate-500"><Clock className="h-2.5 w-2.5" />Some prices are delayed.</p>}
      </div>
      <div className="border-t border-slate-800/70 p-3">
        <Link to="/Coach"><Button variant="subtle" size="sm" className="w-full">Continue with coach <ArrowRight className="h-3 w-3" /></Button></Link>
      </div>
    </Card>
  );
}

/* -------------------------------- Watchlist ------------------------------- */
function WatchlistCard({ watchlist, quotes, simulated }) {
  const items = useEntityMutations('WatchlistItem');
  const legacy = useEntityMutations('NSEWatchlist');
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const inputRef = useRef(null);
  useEffect(() => { const id = setTimeout(() => setDebounced(q.trim()), 250); return () => clearTimeout(id); }, [q]);
  useEffect(() => { if (adding) inputRef.current?.focus(); }, [adding]);
  const results = useQuery({ queryKey: ['instrument-search', debounced], queryFn: () => searchInstruments(debounced), enabled: adding && debounced.length >= 1, staleTime: 5 * 60_000 });
  const have = new Set(watchlist.map((w) => w.symbol));

  const add = (r) => {
    items.create.mutate({ symbol: r.symbol, name: r.name, label: r.label, asset_class: r.cls, market: r.market, sort_order: Date.now() });
    setQ(''); setDebounced(''); setAdding(false);
  };
  const remove = (w) => (w.entity === 'NSEWatchlist' ? legacy : items).remove.mutate(w.id);

  return (
    <Card data-tour="home-watchlist">
      <CardHeader label="Markets" title="Watchlist" icon={Eye}
        actions={<Button data-tour="home-watchlist-add" size="xs" variant="ghost" icon={adding ? X : Plus} onClick={() => { setAdding((a) => !a); setQ(''); }}>{adding ? 'Close' : 'Add'}</Button>} />
      {adding && (
        <div className="border-b border-slate-800/70 p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <Input data-tour="home-watchlist-search" ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: AAPL, EUR/USD, gold, BTC, Safaricom…" className="h-9 pl-8 text-xs" />
          </div>
          {debounced && (
            <div data-tour="home-watchlist-results" className="mt-2 max-h-60 overflow-y-auto">
              {results.isLoading && <Skeleton className="h-8" />}
              {results.isError && <p className="px-1 py-2 text-xs text-rose-400">{results.error.message}</p>}
              {results.data?.length === 0 && <p className="px-1 py-2 text-xs text-slate-500">No instruments match “{debounced}”.</p>}
              {results.data?.map((r) => (
                <button key={r.symbol} type="button" disabled={have.has(r.symbol)} onClick={() => add(r)}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition hover:bg-slate-800/50 disabled:opacity-40">
                  <span className="w-20 shrink-0 truncate font-semibold text-slate-100">{r.label}</span>
                  <span className="min-w-0 flex-1 truncate text-slate-500">{r.name}</span>
                  <Badge tone="slate">{ASSET_CLASSES.find((c) => c.id === r.cls)?.label || r.cls}</Badge>
                  {r.available === false && <span className="text-2xs text-amber-400/80" title="The current data plan has no price for this instrument">no data</span>}
                  {have.has(r.symbol) && <span className="text-2xs text-slate-500">added</span>}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="divide-y divide-slate-800/60">
        {watchlist.length === 0 && !adding && (
          <div className="px-4 py-8 text-center">
            <p className="text-xs text-slate-400">Your watchlist is empty.</p>
            <Button size="xs" variant="subtle" icon={Plus} className="mt-3" onClick={() => setAdding(true)}>Add an instrument</Button>
          </div>
        )}
        {watchlist.map((w) => {
          const qt = quotes[w.symbol];
          const ok = shown(qt, simulated);
          const isNse = w.entity === 'NSEWatchlist' || qt?.asset === 'nse';
          return (
            <div key={`${w.entity}:${w.id}`} className="group flex items-center gap-3 px-4 py-2.5 transition hover:bg-slate-800/20">
              <Link to={isNse ? `/StockAnalyzer?t=${w.symbol}` : `/MarketAnalyzer?s=${encodeURIComponent(w.symbol)}`} className="flex min-w-0 flex-1 items-center gap-3">
                <div className="w-24 min-w-0">
                  <p className="truncate text-[13px] font-semibold text-slate-100">{qt?.label || w.label || w.symbol}</p>
                  <p className="truncate text-2xs text-slate-500">{w.name || qt?.name}</p>
                </div>
                {ok ? <Sparkline data={qt.spark} width={70} height={22} /> : <span className="w-[70px]" />}
                <div className="ml-auto text-right">
                  {ok ? (
                    <>
                      <p className="num text-[13px] text-slate-100">{fmtNum(qt.price, qt.dp ?? 2)}</p>
                      <p className="flex items-center justify-end gap-1.5">
                        <Freshness q={qt} simulated={simulated} />
                        {Number.isFinite(qt.change) && <span className={cn('num text-2xs', qt.change >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{qt.change >= 0 ? '+' : '−'}{fmtNum(Math.abs(qt.change), qt.dp ?? 2)}</span>}
                        <Delta value={qt.changePct} icon={false} className="text-2xs" />
                      </p>
                    </>
                  ) : (
                    <p className="text-2xs text-slate-500" title="The current data plan has no price for this instrument">{qt || priceStore.getStatus().mode !== 'loading' ? 'No data' : '…'}</p>
                  )}
                </div>
              </Link>
              <button type="button" onClick={() => remove(w)} title="Remove from watchlist" aria-label={`Remove ${w.symbol}`}
                className="shrink-0 rounded p-1 text-slate-600 opacity-60 transition hover:bg-slate-800 hover:text-slate-200 group-hover:opacity-100">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

/* --------------------------------- Movers --------------------------------- */
function MoversCard({ quotes, simulated }) {
  const [cls, setCls] = useState('all');
  const list = Object.values(quotes)
    .filter((q) => shown(q, simulated) && Number.isFinite(q.changePct) && (cls === 'all' || q.cls === cls))
    .sort((a, b) => b.changePct - a.changePct);
  const half = Math.min(5, Math.ceil(list.length / 2));
  const gainers = list.slice(0, half);
  const losers = list.slice(half).slice(-5).reverse();
  return (
    <Card data-tour="home-movers">
      <CardHeader label="Global markets" title="Top movers" icon={Flame} iconTone="text-amber-400" actions={<Link to="/Terminal"><Button size="xs" variant="ghost">Terminal</Button></Link>} />
      <div className="border-b border-slate-800/60 px-3 py-2">
        <Tabs size="sm" tabs={[{ value: 'all', label: 'All' }, ...ASSET_CLASSES.map((c) => ({ value: c.id, label: c.label }))]} value={cls} onChange={setCls} />
      </div>
      {list.length === 0 ? (
        <p className="px-4 py-8 text-center text-xs text-slate-500">{market(simulated)}</p>
      ) : (
        <div className="grid grid-cols-2 divide-x divide-slate-800/60">
          {[['Gainers', gainers], ['Losers', losers]].map(([l, items]) => (
            <div key={l} className="p-3">
              <p className="label mb-2">{l}</p>
              <div className="space-y-2">
                {items.map((q) => (
                  <Link key={q.ticker} to={q.asset === 'nse' ? `/StockAnalyzer?t=${q.ticker}` : `/MarketAnalyzer?s=${encodeURIComponent(q.ticker)}`} title={`${q.name || q.label}${q.market ? ` · ${q.market}` : ''}`}
                    className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex min-w-0 items-center gap-1">
                      <span className="truncate font-semibold text-slate-200">{q.label || q.ticker}</span>
                      {!simulated && q.status !== 'live' && <Clock className="h-2.5 w-2.5 shrink-0 text-slate-600" aria-label="delayed" />}
                    </span>
                    <span className={cn('num shrink-0 rounded px-1.5 py-0.5 text-2xs font-medium', q.changePct >= 0 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400')}>{fmtPct(q.changePct)}</span>
                  </Link>
                ))}
                {items.length === 0 && <p className="text-2xs text-slate-600">—</p>}
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
const market = (simulated) => (simulated ? 'No movers yet.' : 'No prices for this group on the current data plan yet.');
