import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Sunrise, ChevronDown, AlertTriangle, ArrowRight, CalendarClock, ExternalLink } from 'lucide-react';
import { Card, Badge, Button, Markdown, Skeleton } from '../ui';
import { fetchBriefing, fetchNews, localBriefing } from '../../api/market';
import { useTradeLog } from '../journal/TradeLogProvider';
import { GLOBAL_MAP } from '../nse/nseData';
import { MOOD_MARKETS } from '../../lib/marketMood';
import { moodHeadlines, moodMoreLinks } from '../../lib/newsTags';
import { cn, timeAgo } from '../../lib/utils';

/*
 * Home's "Today's briefing": the market mood (six markets that react to risk appetite, see
 * src/lib/marketMood.js), what drives it, what to keep an eye on today, the user's main instrument
 * with support and resistance, and a box to ask the coach. Built by the server (Claude writes the
 * two explanations) or, in demo mode or when the server can't be reached, in the browser.
 */

const pct = (v) => (Number.isFinite(v) ? `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(2)}%` : '—');
const READS = { on: 'Risk-on', off: 'Risk-off', flat: 'Flat' };
const fmtPrice = (v, dp) => (Number.isFinite(v)
  ? v.toLocaleString('en-US', { minimumFractionDigits: dp ?? (v >= 1000 ? 0 : v >= 10 ? 2 : 4), maximumFractionDigits: dp ?? (v >= 1000 ? 0 : v >= 10 ? 2 : 4) })
  : '—');

export default function BriefingCard({ className, rows, quotes, watched, simulated, journalKey, enabled }) {
  const remote = useQuery({
    queryKey: ['briefing', watched.join(','), journalKey],
    queryFn: fetchBriefing,
    enabled: enabled && !simulated,
    staleTime: 2 * 60_000,
    // Cheap to refresh: the server only asks Claude again when the mood's readings change.
    refetchInterval: 5 * 60_000,
    retry: 0,
  });
  // Demo mode, or the server could not build one: the same facts, worked out in the browser.
  const fallback = useMemo(
    () => ((simulated || remote.isError) ? localBriefing({ rows, quotes, watched }) : null),
    // Quotes change every few seconds; the fallback only needs to follow the journal and the watchlist.
    [simulated, remote.isError, journalKey, watched.join(','), Object.keys(quotes).length], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const b = remote.data || fallback;
  const at = b?.asOf ? new Date(b.asOf) : null;
  // The headlines behind each market's move. Same query as the Market news card, so one fetch serves both.
  const newsOn = enabled && !simulated;
  const news = useQuery({ queryKey: ['news'], queryFn: fetchNews, enabled: newsOn, staleTime: 60_000, refetchInterval: 3 * 60_000, retry: 1 });

  return (
    <Card data-tour="home-briefing" className={cn('overflow-hidden', className)}>
      <header className="flex items-center gap-3 border-b border-slate-800 px-4 py-3 sm:px-5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-fg"><Sunrise className="h-4 w-4" /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-slate-100 sm:text-base">Today&apos;s briefing</h2>
          <p className="truncate text-2xs text-slate-500">
            {(at || new Date()).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}
            {at && ` · Updated ${at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`} · Coach AI
          </p>
        </div>
        {b && <Badge tone={b.generatedBy === 'claude' ? 'purple' : 'slate'} className="shrink-0">{b.generatedBy === 'claude' ? 'AI' : 'Auto'}</Badge>}
      </header>

      {!b ? (
        <div className="grid gap-6 p-4 sm:p-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="space-y-3"><Skeleton className="h-3 w-24" /><Skeleton className="h-9 w-48" /><Skeleton className="h-2 w-full" /><Skeleton className="h-16 w-full" /></div>
          <div className="space-y-3">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-8 w-full" />)}</div>
        </div>
      ) : (
        <>
          {b.mood ? (
            <div className="grid gap-6 p-4 sm:p-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-8">
              <Mood mood={b.mood} />
              <Drivers mood={b.mood} news={newsOn ? news : null} />
            </div>
          ) : (
            <div className="p-4 sm:p-5">
              <p className="text-xs text-slate-500">Live prices are not available right now, so there is no market mood to read.</p>
              {b.text && <Markdown text={b.text} className="mt-3 text-xs" />}
            </div>
          )}

          {(b.watch?.length > 0 || b.main) && (
            <div className="grid gap-5 border-t border-slate-800 p-4 sm:p-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-8">
              <Watch items={b.watch || []} />
              {b.main && <Main main={b.main} live={quotes[b.main.symbol]} simulated={simulated} />}
            </div>
          )}

          <AskCoach mood={b.mood} main={b.main} delayed={!simulated && b.delayed} />
        </>
      )}
    </Card>
  );
}

/* ------------------------------ Mood and gauge ------------------------------ */
function Mood({ mood }) {
  const pos = 50 + 50 * mood.score;
  return (
    <div className="space-y-4">
      <div>
        <p className="text-2xs font-semibold uppercase tracking-wider text-slate-500">Market mood</p>
        <p className="mt-1 text-3xl font-bold tracking-tight text-slate-100 sm:text-4xl">{mood.label}</p>
        <p className="mt-1 text-xs text-slate-400">{mood.summary}</p>
      </div>
      <div role="img" aria-label={`Mood gauge from risk-off to risk-on: ${mood.label}`}>
        <div className="relative h-2 rounded-full bg-slate-800">
          <span className="absolute -top-1 left-1/2 h-4 w-px bg-slate-600" />
          <span className="absolute inset-y-0 rounded-full bg-primary" style={{ left: `${Math.min(50, pos)}%`, width: `${Math.abs(pos - 50)}%` }} />
          <span className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-primary bg-surface" style={{ left: `${pos}%` }} />
        </div>
        <div className="mt-2 flex justify-between text-2xs text-slate-500">
          <span className={cn(mood.side === 'off' && 'font-semibold text-slate-100')}>Risk-off</span>
          <span className={cn(!mood.side && 'font-semibold text-slate-100')}>Neutral</span>
          <span className={cn(mood.side === 'on' && 'font-semibold text-slate-100')}>Risk-on</span>
        </div>
      </div>
      <p className="text-sm leading-relaxed text-slate-300">{mood.explain}</p>
      <details className="group rounded-lg bg-slate-900 px-3 py-2.5">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-medium text-slate-200 [&::-webkit-details-marker]:hidden">
          What does “risk-on” mean?<ChevronDown className="h-3.5 w-3.5 shrink-0 transition group-open:rotate-180" />
        </summary>
        <p className="mt-2 text-xs leading-relaxed text-slate-400">
          Investors feel confident, so they move money into riskier assets like stocks and crypto, and out of safe havens
          like gold, the Japanese yen and the US dollar. <b className="font-semibold text-slate-300">Risk-off</b> is the opposite:
          money runs for safety.
        </p>
      </details>
    </div>
  );
}

/* --------------------------- What's driving it ---------------------------- */
const ROW = 'grid w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 py-2.5 text-left sm:grid-cols-[minmax(0,1fr)_4.5rem_7rem_5rem]';

/* news: the Market news query, or null when there is none (demo mode): then rows don't open. */
function Drivers({ mood, news }) {
  const [open, setOpen] = useState(null);
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="text-sm font-semibold text-slate-100">What&apos;s driving it</h3>
        <span className="text-2xs text-slate-500">
          Bar = how big the move is for that market{news ? ' · Tap one for its headlines' : ''}
        </span>
      </div>
      <ul className="mt-2 divide-y divide-slate-800/70">
        {mood.signals.map((s) => {
          const up = (s.changePct ?? 0) >= 0;
          const width = `${Math.max(2, (Math.min(3, s.size) / 3) * 50)}%`;
          const isOpen = open === s.key;
          const cells = (
            <>
              <span className="block min-w-0">
                <span className="flex items-center gap-1.5 text-sm font-medium text-slate-100">
                  {s.name}
                  {s.yours && <span className="rounded bg-primary px-1.5 py-px text-[9px] font-semibold tracking-wide text-primary-fg">YOURS</span>}
                  {news && <ChevronDown className={cn('h-3.5 w-3.5 text-slate-500 transition', isOpen && 'rotate-180')} aria-hidden="true" />}
                </span>
                <span className="block truncate text-2xs text-slate-500 sm:whitespace-normal" title={s.note}>
                  {s.parts?.length > 1 ? s.parts.map((a) => `${a.label} ${pct(a.changePct)}`).join(' · ') : s.label} · {s.note}{s.delayed ? ' · delayed' : ''}
                </span>
              </span>
              <span className={cn('num text-right text-sm font-semibold', up ? 'text-emerald-400' : 'text-rose-400')}>{pct(s.changePct)}</span>
              <span className="relative hidden h-2.5 sm:block" aria-hidden="true">
                <span className="absolute -inset-y-1 left-1/2 w-px bg-slate-700" />
                <span className={cn('absolute inset-y-0 rounded-sm', up ? 'bg-emerald-500' : 'bg-rose-500', s.reads === 'flat' && 'opacity-40')}
                  style={up ? { left: '50%', width } : { right: '50%', width }} />
              </span>
              <span className={cn('justify-self-start whitespace-nowrap rounded-full px-2.5 py-0.5 text-2xs font-medium',
                s.agrees ? 'bg-primary text-primary-fg' : 'border border-slate-700 text-slate-400')}>{READS[s.reads]}</span>
            </>
          );
          return (
            <li key={s.key}>
              {news ? (
                <button type="button" onClick={() => setOpen(isOpen ? null : s.key)} aria-expanded={isOpen} aria-controls={`driver-news-${s.key}`}
                  className={cn(ROW, '-mx-2 w-[calc(100%+1rem)] rounded-lg px-2 transition hover:bg-slate-800/40')}>{cells}</button>
              ) : <div className={ROW}>{cells}</div>}
              {isOpen && <DriverNews id={`driver-news-${s.key}`} signal={s} news={news} />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* The latest headlines about one market, each opening the story on its publisher's own site. */
function DriverNews({ id, signal, news }) {
  const about = MOOD_MARKETS.find((m) => m.key === signal.key)?.short || signal.name;
  const list = useMemo(() => moodHeadlines(signal.key, news.data?.items || [], { drivers: news.data?.drivers?.[signal.key] || [] }), [signal.key, news.data]);
  const sources = news.data?.sources || [];
  const more = moodMoreLinks(signal.key);
  return (
    <div id={id} className="mb-3 rounded-lg bg-slate-900 px-3 py-2.5">
      <p className="text-2xs font-semibold uppercase tracking-wider text-slate-500">Latest headlines about {about}</p>
      {news.isLoading ? (
        <div className="mt-2 space-y-2">{[0, 1].map((i) => <Skeleton key={i} className="h-8 w-full" />)}</div>
      ) : news.isError && !news.data ? (
        <p className="mt-1.5 text-xs text-rose-400">Could not load the news right now.</p>
      ) : list.length === 0 ? (
        <p className="mt-1.5 text-xs text-slate-500">
          No headlines about {about} in the last two days{sources.length ? ` from ${sources.join(', ')}` : ''}.
        </p>
      ) : (
        <ul className="mt-1 space-y-0.5">
          {list.map((h) => (
            <li key={h.id || h.url}>
              <a href={h.url} target="_blank" rel="noopener noreferrer" className="group -mx-1.5 block rounded-md px-1.5 py-1.5 transition hover:bg-slate-800/60">
                <span className="line-clamp-2 text-xs leading-snug text-slate-100">{h.title}</span>
                <span className="mt-0.5 flex items-center gap-1.5 text-2xs text-slate-500">
                  <b className="font-semibold text-slate-300">{h.source}</b>
                  <span title={new Date(h.publishedAt).toLocaleString()}>{timeAgo(h.publishedAt)} ago</span>
                  <ExternalLink className="h-3 w-3 text-slate-600 transition group-hover:text-slate-300" aria-hidden="true" />
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {more.length > 0 && (
        <p className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-slate-800 pt-2 text-2xs text-slate-500">
          More on {about}:
          {more.map((l) => (
            <a key={l.label} href={l.url} target="_blank" rel="noopener noreferrer" title={l.title}
              className="inline-flex items-center gap-1 rounded-full border border-slate-700 px-2 py-0.5 font-medium text-slate-300 transition hover:border-slate-500 hover:text-slate-100">
              {l.label}<ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
            </a>
          ))}
        </p>
      )}
      <p className="mt-1.5 text-[10px] leading-snug text-slate-500">
        Each story opens at its publisher; some (Bloomberg, WSJ, FT) need a subscription. Matched by topic, so a headline is not always the cause of today&apos;s move.
      </p>
    </div>
  );
}

/* ------------------------------ Keep an eye on ----------------------------- */
function Watch({ items }) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-slate-100">Keep an eye on</h3>
      {items.length === 0 ? <p className="mt-2 text-xs text-slate-500">Nothing major on the calendar for the rest of today.</p> : (
        <ul className="mt-2 space-y-2">
          {items.map((w, i) => {
            const warn = w.kind === 'warning';
            return (
              <li key={i} className={cn('flex gap-3 rounded-lg border px-3 py-2.5', warn ? 'border-amber-500/30 bg-amber-500/10' : 'border-slate-800')}>
                <span className={cn('flex w-16 shrink-0 items-start gap-1 pt-px text-2xs font-semibold', warn ? 'text-amber-400' : 'text-slate-400')}>
                  {w.time ? <span className="num inline-flex items-center gap-1 text-xs text-slate-100"><CalendarClock className="h-3 w-3 text-slate-500" />{w.time}</span>
                    : warn ? <><AlertTriangle className="mt-px h-3 w-3" />Watch</> : 'Note'}
                </span>
                <p className="min-w-0 text-xs leading-relaxed text-slate-300">
                  <b className="font-semibold text-slate-100">{w.title}</b> {w.text}
                  {w.kind === 'result' && <span className="ml-1 text-2xs text-slate-500">Released</span>}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* -------------------------- The user's main instrument -------------------------- */
function Main({ main, live, simulated }) {
  const { openLog } = useTradeLog();
  // The live price when the app has one (it updates every few seconds); the briefing's otherwise.
  const useLive = live && !live.unavailable && Number.isFinite(live.price) && (simulated || live.real);
  const price = useLive ? live.price : main.price;
  const change = useLive && Number.isFinite(live.changePct) ? live.changePct : main.changePct;
  const delayed = !simulated && (useLive ? live.status !== 'live' : main.status !== 'live');
  // The global journal takes its built-in instruments; Nairobi stocks have their own analyzer.
  const canLog = !!GLOBAL_MAP[main.symbol];
  const nse = !canLog && !main.symbol.startsWith('P:');
  const { support, resistance } = main;
  const pos = support != null && resistance != null ? Math.min(100, Math.max(0, ((price - support) / (resistance - support)) * 100)) : null;
  return (
    <aside className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-2xs font-semibold uppercase tracking-wider text-slate-500">Your {main.label}</p>
        {delayed && <span className="chip shrink-0 border-slate-700 text-slate-400">Delayed price</span>}
      </div>
      <div className="mt-1.5 flex items-baseline gap-2">
        <span className="num text-2xl font-semibold text-slate-100">{fmtPrice(price, main.dp)}</span>
        <span className={cn('num text-sm font-semibold', (change ?? 0) >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{pct(change)}</span>
      </div>
      {main.note && <p className="mt-2 text-xs leading-relaxed text-slate-300">{main.note}</p>}
      {(support != null || resistance != null) && (
        <div className="mt-3">
          {pos != null && (
            <div className="relative h-1.5 rounded-full bg-slate-800" role="img" aria-label={`Price is ${Math.round(pos)}% of the way from support to resistance`}>
              <span className="absolute -top-1 h-3.5 w-0.5 -translate-x-1/2 rounded bg-primary" style={{ left: `${pos}%` }} />
            </div>
          )}
          <div className="mt-2 flex justify-between gap-2 text-2xs text-slate-500">
            <span>Support <b className="num font-semibold text-slate-100">{support != null ? fmtPrice(support, main.dp) : '—'}</b></span>
            <span>Resistance <b className="num font-semibold text-slate-100">{resistance != null ? fmtPrice(resistance, main.dp) : '—'}</b></span>
          </div>
          <p className="mt-1 text-[10px] text-slate-500">From the last five days&apos; highs and lows.</p>
        </div>
      )}
      <div className="mt-4 flex gap-2">
        {canLog && <Button variant="primary" className="flex-1" onClick={() => openLog({ preset: { symbol: main.symbol } })}>Log a trade</Button>}
        <Link to={nse ? `/StockAnalyzer?t=${main.symbol}` : `/MarketAnalyzer?s=${encodeURIComponent(main.symbol)}`} className={cn(!canLog && 'flex-1')}>
          <Button variant="secondary" className="w-full">View chart</Button>
        </Link>
      </div>
    </aside>
  );
}

/* --------------------------------- Ask the coach --------------------------------- */
function AskCoach({ mood, main, delayed }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const ask = (text) => { const t = text.trim(); if (t) navigate(`/Coach?ask=${encodeURIComponent(t)}`); };
  const chips = useMemo(() => {
    const out = [];
    if (mood?.side) out.push(`How should I trade a risk-${mood.side} day?`);
    else out.push('How should I trade a day with no clear mood?');
    // About the user's main instrument, else gold.
    const gold = mood?.signals.find((s) => s.key === 'gold');
    const [name, move] = main ? [main.label, main.changePct] : gold ? ['gold', gold.changePct] : [null, null];
    if (name && Number.isFinite(move) && Math.abs(move) >= 0.05) out.push(`Why is ${name} ${move >= 0 ? 'rising' : 'falling'}?`);
    if (mood?.side) out.push(`What would turn it risk-${mood.side === 'on' ? 'off' : 'on'}?`);
    return out;
  }, [mood, main]);
  return (
    <div className="space-y-2.5 border-t border-slate-800 p-4 sm:p-5">
      <div className="flex flex-wrap gap-1.5">
        {chips.map((c) => (
          <button key={c} type="button" onClick={() => ask(c)}
            className="rounded-full border border-slate-800 px-3 py-1.5 text-2xs text-slate-300 transition hover:border-slate-600 hover:text-slate-100">{c}</button>
        ))}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); ask(q); }} className="flex gap-2">
        <label htmlFor="briefing-ask" className="sr-only">Ask the coach</label>
        <input id="briefing-ask" value={q} onChange={(e) => setQ(e.target.value)} maxLength={500}
          placeholder="Ask about today's market…" className="input h-10 flex-1" />
        <Button type="submit" variant="primary" size="icon" className="h-10 w-10 shrink-0" disabled={!q.trim()} aria-label="Ask the coach"><ArrowRight className="h-4 w-4" /></Button>
      </form>
      <p className="text-2xs text-slate-500">{delayed ? 'Some prices are delayed. ' : ''}For education, not investment advice.</p>
    </div>
  );
}
