import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { TrendingUp, Target, Wallet, Activity, Sparkles, ArrowRight, Eye, Zap, ShieldCheck, Bot, Flame, Plus, Search, X, Clock } from 'lucide-react';
import { Card, CardHeader, Stat, Sparkline, Badge, Button, ScoreRing, ChartTooltip, Delta, Markdown, Skeleton, Tabs, Input } from '../components/ui';
import { useEntityList, useEntityMutations, useAI } from '../lib/hooks';
import { useAuth } from '../lib/AuthContext';
import { useLivePrices, useMarketStatus } from '../components/market/useLivePrice';
import { priceStore } from '../components/market/priceEngine';
import { computeCompliance } from '../components/compliance/complianceEngine';
import { ASSET_CLASSES } from '../lib/instruments';
import { normalizeTrades, summarize, equitySeries, equityInRange, portfolio, mostTraded, RANGES } from '../lib/journalStats';
import EconomicCalendar from '../components/market/EconomicCalendar';
import NewsFeed from '../components/market/NewsFeed';
import { searchInstruments, fetchBriefing, localBriefing } from '../api/market';
import MarketSessionsClock from '../components/market/MarketSessionsClock';
import { cn, fmtKES, fmtNum, fmtPct, fmtDate, usd } from '../lib/utils';

// Journal re-read, so trades added, edited or deleted on another device show up without a reload.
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
  const { data: trades = [], isLoading } = useEntityList('Trade', { sort: 'entry_date', ...LIVE });
  const { data: nse = [] } = useEntityList('NSETrade', LIVE);
  const { data: watchItems = [] } = useEntityList('WatchlistItem', { sort: 'created_date', refetchOnWindowFocus: true });
  const { data: nseWatch = [] } = useEntityList('NSEWatchlist', { refetchOnWindowFocus: true });
  const { data: accounts = [] } = useEntityList('Account');
  const quotes = useLivePrices();
  const market = useMarketStatus();
  const simulated = market.mode === 'simulated';
  const greeting = useGreeting();
  const firstName = user?.full_name?.trim().split(/\s+/)[0] || 'Trader';

  // Both journals, in USD (Nairobi trades converted at the live USD/KES rate when there is one).
  const usdKes = shown(quotes.USDKES, simulated) ? quotes.USDKES.price : null;
  const rows = useMemo(() => normalizeTrades(trades, nse, { usdKes }), [trades, nse, usdKes]);
  const st = useMemo(() => summarize(rows), [rows]);
  const series = useMemo(() => equitySeries(rows), [rows]);
  const book = useMemo(() => portfolio(rows, quotes, { usdKes }), [rows, quotes, usdKes]);
  const comp = useMemo(() => computeCompliance({ trades, nseTrades: nse, user, accounts }), [trades, nse, user, accounts]);
  const hasTrades = rows.length > 0;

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

  const streak = (() => {
    const closed = rows.filter((r) => r.status === 'closed' && r.pnl != null && r.closedAt).sort((a, b) => b.closedAt.localeCompare(a.closedAt));
    let n = 0; const first = closed[0]?.pnl > 0;
    for (const t of closed) { if ((t.pnl > 0) === first) n++; else break; }
    return { n, win: first };
  })();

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
      {/* Hero */}
      <Card data-tour="home-hero" className="overflow-hidden">
        <div className="relative flex flex-col gap-5 p-4 sm:gap-6 sm:p-6 xl:flex-row xl:items-start">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-slate-500">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-100 sm:text-[28px]">
              {greeting}, {firstName}
            </h1>
            <p className="mt-1.5 max-w-xl text-[13px] text-slate-400">
              {heroQuotes.length > 0 && (
                <>
                  {heroQuotes.map((q, i) => (
                    <span key={q.ticker}>
                      {i > 0 && (i === heroQuotes.length - 1 ? ' and ' : ', ')}
                      {q.label} <span className={cn('num', q.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{fmtPct(q.changePct)}</span>
                    </span>
                  ))}
                  .{' '}
                </>
              )}
              You have <span className="text-slate-200">{book.count} open position{book.count === 1 ? '' : 's'}</span> and your discipline score is <span className={cn(comp.score >= 75 ? 'text-emerald-400' : 'text-amber-400')}>{comp.score}</span>.
              {streak.n >= 2 && <> You're on a <span className={streak.win ? 'text-emerald-400' : 'text-rose-400'}>{streak.n}-trade {streak.win ? 'winning' : 'losing'} streak</span>{streak.win ? '. Stay humble.' : '. Consider sizing down.'}</>}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              <Link data-tour="home-log-trade" to="/Journal?new=1" className="col-span-2 sm:col-span-1"><Button variant="primary" icon={Plus} className="h-11 w-full sm:h-9 sm:w-auto">Log trade</Button></Link>
              <Link data-tour="home-precheck" to="/Checklist"><Button icon={ShieldCheck} className="h-10 w-full sm:h-9 sm:w-auto">Pre-trade check</Button></Link>
              <Link data-tour="home-ask-coach" to="/Coach"><Button icon={Bot} className="h-10 w-full sm:h-9 sm:w-auto sm:border-transparent sm:bg-transparent">Ask coach</Button></Link>
            </div>
            <div data-tour="home-discipline" className="mt-5 flex items-center gap-4 sm:gap-6">
              <ScoreRing value={comp.score} size={96} label="Discipline" sublabel={comp.status} />
              <div className="min-w-0 flex-1 space-y-2.5 sm:flex-none">
              {comp.rules.slice(0, 4).map((r) => (
                <div key={r.id} className="flex items-center gap-2 text-xs">
                  <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', r.status === 'pass' ? 'bg-emerald-400' : r.status === 'warn' ? 'bg-amber-400' : 'bg-rose-400')} />
                  <span className="min-w-0 flex-1 truncate text-slate-400 sm:w-44 sm:flex-none">{r.label}</span>
                  <span className="num text-slate-300">{Math.round(r.adherence * 100)}%</span>
                </div>
              ))}
              </div>
            </div>
          </div>
          <MarketSessionsClock className="xl:shrink-0" />
        </div>
      </Card>

      {/* KPIs */}
      <div data-tour="home-kpis" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {isLoading ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[108px]" />) : <>
          <Stat label="Net P&L" value={usd(st.net, { dp: 0, sign: true })} valueClass={st.net > 0 ? 'text-emerald-400' : st.net < 0 ? 'text-rose-400' : undefined}
            sub={st.closed ? `${st.closed} closed · net of fees${st.excluded ? ` · ${st.excluded} in KES not counted` : ''}` : hasTrades ? 'No closed trades yet' : 'Log your first trade'}
            icon={TrendingUp} tone="emerald" spark={series.map((e) => e.equity).slice(-30)} />
          <Stat label="Win rate" value={st.winRate == null ? '—' : `${st.winRate.toFixed(1)}%`} sub={st.closed ? `${st.wins}W · ${st.losses}L${st.breakeven ? ` · ${st.breakeven}BE` : ''}` : 'Wins ÷ closed trades'} icon={Target} tone="blue" />
          <Stat label="Profit factor" value={st.profitFactor == null ? '—' : Number.isFinite(st.profitFactor) ? st.profitFactor.toFixed(2) : '∞'}
            sub={st.expectancy == null ? 'Gross profit ÷ gross loss' : st.profitFactor === Infinity ? `No losing trades · ${usd(st.expectancy, { dp: 0 })}/trade` : `Exp. ${usd(st.expectancy, { dp: 0 })}/trade`} icon={Activity} tone="purple" />
          <Stat label="Portfolio" value={usd(book.exposure, { dp: 0, compact: book.exposure >= 1e5 })} delta={book.count && book.unrealizedPct != null ? book.unrealizedPct : null}
            sub={book.count ? `${book.count} open · ${usd(book.unrealized, { sign: true, dp: 0 })} unrl.${book.unconverted ? ` · ${book.unconverted} in KES` : ''}` : 'No open positions'} icon={Wallet} tone="amber" />
        </>}
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <EquityCard series={series} hasTrades={hasTrades} />
        <BriefingCard rows={rows} quotes={quotes} watched={watchlist.map((w) => w.symbol)} simulated={simulated} journalKey={journalKey} enabled={!!user} />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <EconomicCalendar className="xl:col-span-2" enabled={!!user && !simulated} />
        <NewsFeed symbols={newsSymbols} enabled={!!user && !simulated} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <WatchlistCard watchlist={watchlist} quotes={quotes} simulated={simulated} />
        <MoversCard quotes={quotes} simulated={simulated} />

        {/* Signals */}
        <Card data-tour="home-signals" className="lg:col-span-2 xl:col-span-1">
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

      <RecentTrades rows={rows} quotes={quotes} simulated={simulated} usdKes={usdKes} />
    </div>
  );
}

/* ------------------------------ Equity curve ------------------------------ */
function EquityCard({ series, hasTrades }) {
  const [range, setRange] = useState('ALL');
  const { points, change, trades } = useMemo(() => equityInRange(series, range), [series, range]);
  const up = change >= 0;
  return (
    <Card data-tour="home-equity" className="xl:col-span-2">
      <CardHeader label="Performance" title="Equity curve" icon={TrendingUp} iconTone="text-emerald-400"
        actions={<div className="flex items-center gap-1">
          <Tabs size="sm" tabs={RANGES.map((r) => ({ value: r.id, label: r.label }))} value={range} onChange={setRange} />
          <Link to="/Analytics" className="hidden sm:block"><Button size="xs" variant="ghost">Analytics <ArrowRight className="h-3 w-3" /></Button></Link>
        </div>} />
      {series.length === 0 ? (
        <div className="flex h-[280px] flex-col items-center justify-center gap-3 px-6 text-center">
          <p className="text-sm text-slate-300">{hasTrades ? 'Close a trade to start your equity curve.' : 'Log your first trade to start your equity curve.'}</p>
          <p className="max-w-sm text-xs text-slate-500">Cumulative realised P&L, net of fees, plotted by close date across all your instruments.</p>
          <Link to="/Journal?new=1"><Button variant="primary" size="sm" icon={Plus}>Log trade</Button></Link>
        </div>
      ) : (
        <>
          <div className="flex items-baseline gap-2 px-4 pt-3 text-xs text-slate-500">
            <span className={cn('num text-sm font-semibold', change > 0 ? 'text-emerald-400' : change < 0 ? 'text-rose-400' : 'text-slate-300')}>{usd(change, { dp: 0, sign: true })}</span>
            <span>{range === 'ALL' ? 'all time' : `in ${RANGES.find((r) => r.id === range)?.label}`} · {trades} closed trade{trades === 1 ? '' : 's'}</span>
          </div>
          <div className="h-[250px] px-2 pb-3 pt-2">
            <ResponsiveContainer>
              <AreaChart data={points} margin={{ left: 0, right: 8, top: 4, bottom: 0 }}>
                <defs>
                  <linearGradient id="eq" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={up ? '#10b981' : '#f43f5e'} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={up ? '#10b981' : '#f43f5e'} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="t" type="number" scale="time" domain={['dataMin', 'dataMax']} tickLine={false} axisLine={false} minTickGap={50} tickFormatter={(t) => fmtDate(new Date(t))} />
                <YAxis tickLine={false} axisLine={false} width={54} tickFormatter={compactUsd} domain={['auto', 'auto']} />
                <Tooltip content={<ChartTooltip formatter={(v) => `${usd(v, { dp: 0 })}`} labelFormatter={(t) => fmtDate(new Date(t), { day: 'numeric', month: 'short', year: 'numeric' })} />} />
                <Area type="monotone" dataKey="equity" name="Equity" stroke={up ? '#10b981' : '#f43f5e'} strokeWidth={2} fill="url(#eq)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </Card>
  );
}

/* -------------------------------- Briefing -------------------------------- */
function BriefingCard({ rows, quotes, watched, simulated, journalKey, enabled }) {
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
    <Card data-tour="home-briefing" className="flex flex-col overflow-hidden">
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

/* ------------------------------ Recent trades ----------------------------- */
function RecentTrades({ rows, quotes, simulated, usdKes }) {
  const recent = [...rows].sort((a, b) => (b.closedAt || b.openedAt || '').localeCompare(a.closedAt || a.openedAt || '')).slice(0, 6);
  return (
    <Card data-tour="home-recent">
      <CardHeader label="Journal" title="Recent trades" icon={Activity} actions={<Link to="/Journal"><Button size="xs" variant="ghost">Open journal <ArrowRight className="h-3 w-3" /></Button></Link>} />
      {recent.length === 0 ? (
        <div className="px-4 py-8 text-center">
          <p className="text-xs text-slate-400">No trades yet.</p>
          <Link to="/Journal?new=1"><Button size="xs" variant="primary" icon={Plus} className="mt-3">Log your first trade</Button></Link>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead><tr className="label border-b border-slate-800/70 text-left">{['Date', 'Symbol', 'Side', 'Qty', 'Entry', 'Last / Exit', 'P&L', 'Emotion', 'Status'].map((h) => <th key={h} className="px-4 py-2 font-semibold">{h}</th>)}</tr></thead>
            <tbody>
              {recent.map((r) => {
                const qt = quotes[r.symbol];
                const live = shown(qt, simulated) ? qt.price : null;
                const last = r.status === 'closed' ? r.exit : live;
                const dp = qt?.dp ?? 2;
                const kes = r.journal === 'nse';
                let pnl = null;
                if (r.status === 'closed') pnl = kes ? r.pnlKes : r.pnl;
                else if (last != null) pnl = kes ? (last - r.entry) * r.quantity : portfolio([r], quotes, { usdKes }).unrealized;
                return (
                  <tr key={`${r.journal}:${r.id}`} className="border-b border-slate-800/40 transition hover:bg-slate-800/20">
                    <td className="num px-4 py-2.5 text-slate-500">{fmtDate(r.closedAt || r.openedAt)}</td>
                    <td className="px-4 py-2.5 font-semibold text-slate-100">{qt?.label || r.symbol}</td>
                    <td className="px-4 py-2.5 capitalize text-slate-400">{r.direction}</td>
                    <td className="num px-4 py-2.5 text-slate-300">{r.quantity.toLocaleString()}</td>
                    <td className="num px-4 py-2.5 text-slate-300">{r.entry == null ? '—' : fmtNum(r.entry, dp)}</td>
                    <td className="num px-4 py-2.5 text-slate-300">{last == null ? '—' : fmtNum(last, dp)}</td>
                    <td className={cn('num px-4 py-2.5 font-medium', pnl == null ? 'text-slate-500' : pnl >= 0 ? 'text-emerald-400' : 'text-rose-400')}>
                      {pnl == null ? '—' : kes ? `KES ${fmtKES(pnl, { sign: true, dp: 0 })}` : usd(pnl, { sign: true, dp: 0 })}
                    </td>
                    <td className="px-4 py-2.5">{r.emotion ? <Badge tone={{ fomo: 'rose', fearful: 'amber', calm: 'emerald', confident: 'blue', uncertain: 'slate' }[String(r.emotion).toLowerCase()]}>{r.emotion}</Badge> : <span className="text-slate-600">—</span>}</td>
                    <td className="px-4 py-2.5"><Badge tone={r.status === 'open' ? 'cyan' : 'slate'} dot={r.status === 'open' ? 'pulse' : undefined}>{r.status}</Badge></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
