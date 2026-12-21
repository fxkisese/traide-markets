import { Fragment, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Crosshair, Plus, Search, X, Clock, Sparkles } from 'lucide-react';
import { Card, CardHeader, Badge, Button, Delta, Skeleton, Input } from '../ui';
import { useEntityMutations } from '../../lib/hooks';
import { ASSET_CLASSES } from '../../lib/instruments';
import { fetchMyNews, searchInstruments } from '../../api/market';
import { cn, fmtNum, timeAgo } from '../../lib/utils';

const shown = (q, simulated) => !!q && !q.unavailable && (simulated || q.real);

function stamp(iso) {
  const d = new Date(iso);
  const today = new Date().toDateString() === d.toDateString();
  return d.toLocaleString([], today ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/** Summary text with its [n] markers turned into links to the headline they cite. */
function Cited({ text, sources }) {
  return text.split(/(\[\d+\])/g).map((part, i) => {
    const m = part.match(/^\[(\d+)\]$/);
    const src = m && sources[Number(m[1]) - 1];
    if (!src) return <Fragment key={i}>{part}</Fragment>;
    return (
      <a key={i} href={src.url} target="_blank" rel="noopener noreferrer" title={`${src.source}: ${src.title}`}
        className="mx-px align-super text-[10px] font-semibold text-blue-400 hover:text-blue-300">[{m[1]}]</a>
    );
  });
}

/**
 * News about the instruments this user watches or has journaled: the latest headlines on each and a
 * short summary of them (AI when available, otherwise written by rules), with the time it was
 * written and links to every source. Also where instruments are added to or removed from the watchlist.
 */
export default function MyInstrumentsNews({ className, watchlist = [], journalSymbols = [], quotes = {}, simulated = false, enabled = true }) {
  const items = useEntityMutations('WatchlistItem');
  const legacy = useEntityMutations('NSEWatchlist');
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const inputRef = useRef(null);
  useEffect(() => { const id = setTimeout(() => setDebounced(q.trim()), 250); return () => clearTimeout(id); }, [q]);
  useEffect(() => { if (adding) inputRef.current?.focus(); }, [adding]);
  const results = useQuery({ queryKey: ['instrument-search', debounced], queryFn: () => searchInstruments(debounced), enabled: adding && debounced.length >= 1, staleTime: 5 * 60_000 });

  const watchKey = watchlist.map((w) => w.symbol).join(',');
  const news = useQuery({ queryKey: ['my-news', watchKey, journalSymbols.join(',')], queryFn: fetchMyNews, enabled, staleTime: 60_000, refetchInterval: 5 * 60_000, retry: 1 });
  const bySymbol = Object.fromEntries(watchlist.map((w) => [w.symbol, w]));
  const have = new Set(watchlist.map((w) => w.symbol));

  // With the server: its list. Without (demo mode): the same instruments, without news.
  const list = news.data?.instruments || (!enabled ? [
    ...watchlist.map((w) => ({ symbol: w.symbol, label: w.label, name: w.name, from: 'watchlist', headlines: [], summary: null })),
    ...journalSymbols.filter((s) => !have.has(s)).map((s) => ({ symbol: s, label: quotes[s]?.label || s, name: quotes[s]?.name, from: 'journal', headlines: [], summary: null })),
  ].slice(0, 10) : []);

  const add = (r) => {
    items.create.mutate({ symbol: r.symbol, name: r.name, label: r.label, asset_class: r.cls, market: r.market, sort_order: Date.now() });
    setQ(''); setDebounced(''); setAdding(false);
  };
  const remove = (w) => (w.entity === 'NSEWatchlist' ? legacy : items).remove.mutate(w.id);
  const anyAi = list.some((i) => i.summary?.by === 'claude');

  return (
    <Card data-tour="home-watchlist" className={cn('flex flex-col overflow-hidden', className)}>
      <CardHeader label="Watchlist and journal" title="Your instruments" icon={Crosshair} iconTone="text-emerald-400"
        actions={<Button data-tour="home-watchlist-add" size="xs" variant="ghost" icon={adding ? X : Plus} onClick={() => { setAdding((a) => !a); setQ(''); }}>{adding ? 'Close' : 'Add'}</Button>} />

      {adding && (
        <div className="border-b border-slate-800/70 p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <Input data-tour="home-watchlist-search" ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Add to watchlist: AAPL, EUR/USD, gold, BTC, Safaricom…" className="h-9 pl-8 text-xs" />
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

      <div className="flex-1 divide-y divide-slate-800/60 overflow-y-auto" style={{ maxHeight: 640 }}>
        {!enabled && list.length > 0 && <p className="px-4 py-2.5 text-2xs text-slate-500">News and summaries need the server (not available in local demo mode).</p>}
        {enabled && news.isLoading && <div className="space-y-2 p-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-24" />)}</div>}
        {enabled && news.isError && !news.data && <p className="px-4 py-8 text-center text-xs text-rose-400">Could not load news: {news.error.message}</p>}
        {list.length === 0 && !news.isLoading && !news.isError && !adding && (
          <div className="px-4 py-10 text-center">
            <p className="text-xs text-slate-400">Add instruments to your watchlist, or log a trade, to see news about them here.</p>
            <Button size="xs" variant="subtle" icon={Plus} className="mt-3" onClick={() => setAdding(true)}>Add an instrument</Button>
          </div>
        )}
        {list.map((inst) => {
          const qt = quotes[inst.symbol];
          const ok = shown(qt, simulated);
          const w = bySymbol[inst.symbol];
          const isNse = w?.entity === 'NSEWatchlist' || qt?.asset === 'nse';
          const s = inst.summary;
          return (
            <section key={inst.symbol} className="group px-4 py-3">
              <div className="flex items-center gap-2">
                <Link to={isNse ? `/StockAnalyzer?t=${inst.symbol}` : `/MarketAnalyzer?s=${encodeURIComponent(inst.symbol)}`} className="flex min-w-0 flex-1 items-baseline gap-2">
                  <span className="shrink-0 text-[13px] font-semibold text-slate-100 hover:underline">{qt?.label || inst.label}</span>
                  <span className="min-w-0 truncate text-2xs text-slate-500">{inst.name}</span>
                </Link>
                <Badge tone={inst.from === 'watchlist' ? 'blue' : 'slate'}>{inst.from === 'watchlist' ? 'Watchlist' : 'Journal'}</Badge>
                {ok && (
                  <span className="flex shrink-0 items-center gap-1.5" title={!simulated && qt.status && qt.status !== 'live' ? (qt.status === 'close' ? 'Last closing price' : 'Delayed price') : undefined}>
                    <span className="num text-xs text-slate-200">{fmtNum(qt.price, qt.dp ?? 2)}</span>
                    <Delta value={qt.changePct} icon={false} className="text-2xs" />
                  </span>
                )}
                {w && (
                  <button type="button" onClick={() => remove(w)} title="Remove from watchlist" aria-label={`Remove ${inst.symbol} from watchlist`}
                    className="shrink-0 rounded p-1 text-slate-600 opacity-60 transition hover:bg-slate-800 hover:text-slate-200 group-hover:opacity-100">
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {s?.text && (
                <div className="mt-2 rounded-lg border border-slate-800 bg-slate-950/40 px-3 py-2">
                  <p className="text-xs leading-relaxed text-slate-300"><Cited text={s.text} sources={s.sources || []} /></p>
                  <p className="mt-1.5 flex min-w-0 items-center gap-1.5 text-2xs text-slate-500">
                    {s.by === 'claude'
                      ? <Badge tone="purple" className="shrink-0 whitespace-nowrap"><Sparkles className="mr-0.5 inline h-2.5 w-2.5" />AI summary</Badge>
                      : <Badge tone="slate" className="shrink-0 whitespace-nowrap">Auto summary</Badge>}
                    <span className="shrink-0 whitespace-nowrap" title={new Date(s.at).toLocaleString()}><Clock className="mr-0.5 inline h-2.5 w-2.5" />{stamp(s.at)}</span>
                    <span className="min-w-0 truncate">· from {[...new Set((s.sources || []).map((h) => h.source))].join(', ')}</span>
                  </p>
                </div>
              )}

              {inst.headlines?.length > 0 && (
                <ul className="mt-2 space-y-1.5 sm:space-y-1">
                  {inst.headlines.slice(0, 3).map((h) => (
                    <li key={h.id}>
                      <a href={h.url} target="_blank" rel="noopener noreferrer" className="block text-xs sm:flex sm:items-baseline sm:gap-2">
                        <span className={cn('line-clamp-2 hover:underline sm:line-clamp-1 sm:min-w-0 sm:flex-1', h.direct ? 'text-slate-200' : 'text-slate-400')} title={h.title}>{h.title}</span>
                        <span className="block text-2xs text-slate-500 sm:shrink-0">{h.source} · {timeAgo(h.publishedAt)}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
              {enabled && news.data && !inst.headlines?.length && <p className="mt-1.5 text-2xs text-slate-500">No news about {inst.label} in the last 48 hours.</p>}
            </section>
          );
        })}
      </div>

      {news.data && list.length > 0 && (
        <p className="border-t border-slate-800/70 px-4 py-2 text-2xs text-slate-500">
          {anyAi ? 'AI summaries are written by Claude from the linked headlines only. ' : ''}
          “Auto” summaries restate the headlines without AI. Not investment advice.
          {news.data.newsUpdatedAt && <> Headlines updated {timeAgo(news.data.newsUpdatedAt)} ago{news.data.newsStale ? ' (delayed)' : ''}.</>}
        </p>
      )}
    </Card>
  );
}
