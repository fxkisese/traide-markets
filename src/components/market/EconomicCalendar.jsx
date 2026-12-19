import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Clock, Globe, BellRing } from 'lucide-react';
import { US, EU, GB, JP, AU, NZ, CA, CH, CN, KE, DE, FR, IT, ES, ZA, IN, SE, NO, MX, BR, KR, SG, HK, TR, NG } from 'country-flag-icons/react/3x2';
import { Card, CardHeader, Tabs, Badge, Skeleton, Select } from '../ui';
import { useToast } from '../ui/toast';
import { fetchCalendar } from '../../api/market';
import { eventsFor, surprise, countdown, IMPACTS, MAJOR_CURRENCIES } from '../../lib/calendar';
import { cn } from '../../lib/utils';

const FLAGS = { US, EU, GB, JP, AU, NZ, CA, CH, CN, KE, DE, FR, IT, ES, ZA, IN, SE, NO, MX, BR, KR, SG, HK, TR, NG };
const TABS = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'past', label: 'Past' },
];
const IMPACT_STYLE = {
  high: { bar: 'bg-rose-500', label: 'High impact' },
  medium: { bar: 'bg-orange-500', label: 'Medium impact' },
  low: { bar: 'bg-yellow-400', label: 'Low impact' },
  holiday: { bar: 'bg-slate-600', label: 'Bank holiday' },
};
const SOON_MS = 30 * 60_000; // highlighted from 30 minutes before a high-impact release
const ALERT_MS = 15 * 60_000; // and announced once, 15 minutes before

function usePersisted(key, initial) {
  const [v, setV] = useState(() => { try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : initial; } catch { return initial; } });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* ignore */ } }, [key, v]);
  return [v, setV];
}
function useNow(ms) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(id); }, [ms]);
  return now;
}

const timeOf = (iso) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
function dayLabel(iso, now) {
  const d = new Date(iso);
  const t = new Date(now);
  const key = (x) => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
  const tomorrow = new Date(t); tomorrow.setDate(t.getDate() + 1);
  const yesterday = new Date(t); yesterday.setDate(t.getDate() - 1);
  if (key(d) === key(t)) return 'Today';
  if (key(d) === key(tomorrow)) return 'Tomorrow';
  if (key(d) === key(yesterday)) return 'Yesterday';
  return d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
}

export function Flag({ country, className }) {
  const F = FLAGS[country];
  return F
    ? <F title={country} className={cn('h-3 w-[18px] shrink-0 rounded-[2px] ring-1 ring-slate-800', className)} />
    : <Globe className={cn('h-3.5 w-[18px] shrink-0 text-slate-500', className)} aria-label="All" />;
}

function Value({ label, value, tone }) {
  return (
    <span className={cn('num w-[58px] shrink-0 truncate text-right text-xs', tone || (value ? 'text-slate-300' : 'text-slate-600'))} title={`${label}: ${value ?? '—'}`}>
      {value ?? '—'}
    </span>
  );
}

function Row({ ev, now, hasActuals }) {
  const t = Date.parse(ev.time);
  const upcoming = t > now;
  const soon = upcoming && ev.impact === 'high' && t - now <= SOON_MS;
  const result = surprise(ev);
  const actualTone = result === 'better' ? 'text-emerald-400 font-semibold' : result === 'worse' ? 'text-rose-400 font-semibold' : ev.actual ? 'text-slate-100 font-semibold' : null;
  const pending = !upcoming && !ev.actual && hasActuals && now - t < 60 * 60_000;
  const style = IMPACT_STYLE[ev.impact] || IMPACT_STYLE.low;
  return (
    <div className={cn('flex items-start gap-3 px-4 py-2 transition hover:bg-slate-800/20 sm:items-center', soon && 'bg-amber-500/[0.06]')}>
      <div className="w-[58px] shrink-0">
        <p className="num text-xs text-slate-200">{timeOf(ev.time)}</p>
        {upcoming && t - now < 24 * 3600_000 && <p className={cn('text-2xs', soon ? 'font-medium text-amber-400' : 'text-slate-500')}>{countdown(t - now)}</p>}
      </div>
      <div className="flex w-[52px] shrink-0 items-center gap-1.5 pt-0.5 sm:pt-0">
        <Flag country={ev.country} />
        <span className="text-2xs font-semibold text-slate-400">{ev.currency || 'All'}</span>
      </div>
      <span className={cn('mt-1.5 h-3 w-1 shrink-0 rounded-full sm:mt-0', style.bar)} title={style.label} aria-label={style.label} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] text-slate-100" title={ev.title}>
          {ev.title}
          {soon && <Badge tone="amber" className="ml-2 align-middle">Soon</Badge>}
        </p>
        {/* Phones: values under the title */}
        <p className="num mt-0.5 flex flex-wrap gap-x-3 text-2xs text-slate-500 sm:hidden">
          <span>A <span className={actualTone || 'text-slate-400'}>{ev.actual ?? (pending ? '…' : '—')}</span></span>
          <span>F <span className="text-slate-400">{ev.forecast ?? '—'}</span></span>
          <span>P <span className="text-slate-400">{ev.previous ?? '—'}</span></span>
        </p>
      </div>
      <div className="hidden items-center gap-1 sm:flex">
        <Value label="Actual" value={ev.actual ?? (pending ? '…' : null)} tone={actualTone} />
        <Value label="Forecast" value={ev.forecast} />
        <Value label="Previous" value={ev.previous} />
      </div>
    </div>
  );
}

/**
 * Economic calendar for the dashboard: scheduled releases (CPI, NFP, rate decisions, GDP, PMI,
 * central bank speakers) with impact, actual / forecast / previous, in the viewer's time zone.
 */
export default function EconomicCalendar({ className, enabled = true }) {
  const toast = useToast();
  const [tab, setTab] = usePersisted('traide:cal:tab', 'upcoming');
  const [impacts, setImpacts] = usePersisted('traide:cal:impacts', ['high', 'medium']);
  const [ccy, setCcy] = usePersisted('traide:cal:ccy', 'all');
  const now = useNow(30_000);

  const q = useQuery({
    queryKey: ['calendar'],
    queryFn: fetchCalendar,
    enabled,
    staleTime: 60_000,
    retry: 1,
    // Every minute while a release is waiting for its actual value; otherwise every few minutes.
    refetchInterval: (query) => {
      const d = query.state.data;
      const waiting = d?.hasActuals && d.events.some((e) => !e.actual && e.impact !== 'low' && Date.parse(e.time) <= Date.now() && Date.now() - Date.parse(e.time) < 3600_000);
      return waiting ? 60_000 : Math.min(5 * 60_000, Math.max(60_000, (d?.refreshSeconds || 300) * 1000));
    },
  });
  const data = q.data;

  const filtered = useMemo(() => (data?.events || []).filter((e) =>
    (impacts.includes(e.impact) || (e.impact === 'holiday' && impacts.includes('low')))
    && (ccy === 'all' || e.currency === ccy)), [data, impacts, ccy]);
  const list = useMemo(() => {
    const l = eventsFor(tab, filtered, now);
    return tab === 'past' ? l.slice(0, 80) : tab === 'upcoming' ? l.slice(0, 60) : l;
  }, [tab, filtered, now]);
  const nextHigh = useMemo(() => (data?.events || [])
    .filter((e) => e.impact === 'high' && Date.parse(e.time) > now && (ccy === 'all' || e.currency === ccy))
    .sort((a, b) => Date.parse(a.time) - Date.parse(b.time))[0], [data, now, ccy]);

  // A heads-up once per high-impact release, 15 minutes before it.
  useEffect(() => {
    if (!nextHigh) return;
    const left = Date.parse(nextHigh.time) - now;
    if (left > ALERT_MS || left <= 0) return;
    const key = `traide:cal:alerted:${nextHigh.id}`;
    try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, '1'); } catch { /* ignore */ }
    toast({ title: `${nextHigh.currency ? `${nextHigh.currency} ` : ''}${nextHigh.title} ${countdown(left)}`, description: `High-impact release at ${timeOf(nextHigh.time)}. Expect volatility${nextHigh.currency ? ` on ${nextHigh.currency} pairs` : ''}.`, tone: 'amber', duration: 8000 });
  }, [nextHigh, now, toast]);

  const currencies = useMemo(() => {
    const present = new Set((data?.events || []).map((e) => e.currency).filter(Boolean));
    return [...MAJOR_CURRENCIES.filter((c) => present.has(c)), ...[...present].filter((c) => !MAJOR_CURRENCIES.includes(c)).sort()];
  }, [data]);
  const tz = useMemo(() => new Intl.DateTimeFormat([], { timeZoneName: 'short' }).formatToParts(new Date()).find((p) => p.type === 'timeZoneName')?.value ?? '', []);
  const toggleImpact = (id) => setImpacts((cur) => (cur.includes(id) ? (cur.length > 1 ? cur.filter((x) => x !== id) : cur) : [...cur, id]));
  const delayed = data && (data.stale || data.error);

  let lastDay = null;
  return (
    <Card data-tour="econ-calendar" className={cn('flex flex-col overflow-hidden', className)}>
      <CardHeader label="Economic calendar" title="Market events" icon={CalendarDays} iconTone="text-blue-400"
        actions={nextHigh && (
          <span className="hidden items-center gap-1.5 text-2xs text-slate-400 sm:flex" title={`${nextHigh.title} at ${timeOf(nextHigh.time)}`}>
            <BellRing className="h-3 w-3 text-rose-400" />
            Next high impact: <span className="font-medium text-slate-200">{nextHigh.currency} {nextHigh.title.length > 22 ? `${nextHigh.title.slice(0, 21)}…` : nextHigh.title}</span>
            <span className="num text-amber-400">{countdown(Date.parse(nextHigh.time) - now)}</span>
          </span>
        )} />
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800/60 px-3 py-2">
        <Tabs size="sm" tabs={TABS} value={tab} onChange={setTab} />
        <div className="ml-auto flex items-center gap-1.5">
          {IMPACTS.map((i) => (
            <button key={i.id} type="button" onClick={() => toggleImpact(i.id)} aria-pressed={impacts.includes(i.id)}
              className={cn('flex items-center gap-1 rounded-md border px-2 py-1 text-2xs font-medium transition',
                impacts.includes(i.id) ? 'border-slate-700 bg-slate-900 text-slate-100' : 'border-transparent text-slate-500 hover:text-slate-300')}>
              <span className={cn('h-2 w-1 rounded-full', IMPACT_STYLE[i.id].bar, !impacts.includes(i.id) && 'opacity-40')} />{i.label}
            </button>
          ))}
          <Select value={ccy} onChange={(e) => setCcy(e.target.value)} aria-label="Currency"
            className="h-7 w-auto py-0 pl-2 text-2xs" options={[{ value: 'all', label: 'All currencies' }, ...currencies.map((c) => ({ value: c, label: c }))]} />
        </div>
      </div>
      <div className="hidden items-center gap-3 border-b border-slate-800/40 px-4 py-1.5 text-2xs font-medium uppercase tracking-wide text-slate-500 sm:flex">
        <span className="w-[58px]">Time</span><span className="w-[52px]">Cur.</span><span className="w-1" /><span className="flex-1">Event</span>
        <span className="w-[58px] text-right">Actual</span><span className="w-[58px] text-right">Forecast</span><span className="w-[58px] text-right">Previous</span>
      </div>

      <div className="flex-1 overflow-y-auto" style={{ maxHeight: 440 }}>
        {!enabled && <p className="px-4 py-10 text-center text-xs text-slate-500">The economic calendar needs the server (it is not available in local demo mode).</p>}
        {enabled && q.isLoading && <div className="space-y-2 p-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-9" />)}</div>}
        {enabled && q.isError && !data && <p className="px-4 py-10 text-center text-xs text-rose-400">Could not load the calendar: {q.error.message}</p>}
        {data && list.length === 0 && (
          <p className="px-4 py-10 text-center text-xs text-slate-500">
            {data.events.length === 0 ? 'No calendar data yet.' : `No ${impacts.length < 3 ? impacts.join(' or ') + '-impact ' : ''}events ${tab === 'past' ? 'in the last two weeks' : tab === 'today' ? 'today' : tab === 'week' ? 'this week' : 'coming up'}${ccy !== 'all' ? ` for ${ccy}` : ''}.`}
          </p>
        )}
        {list.map((ev) => {
          const d = dayLabel(ev.time, now);
          const header = d !== lastDay;
          lastDay = d;
          return (
            <div key={ev.id}>
              {header && <p className="sticky top-0 z-[1] border-b border-slate-800/40 bg-surface px-4 py-1 text-2xs font-semibold text-slate-400">{d}</p>}
              <Row ev={ev} now={now} hasActuals={data.hasActuals} />
            </div>
          );
        })}
      </div>

      {data && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-800/70 px-4 py-2 text-2xs text-slate-500">
          <span>Times in {tz}</span>
          {data.source && <span>Source: {data.source}</span>}
          {delayed && <span className="flex items-center gap-1 text-amber-400/90" title={data.error || 'Showing the last saved calendar'}><Clock className="h-2.5 w-2.5" />delayed</span>}
          {!data.hasActuals && <span title={data.note || 'The free Forex Factory feed has forecast and previous values only.'}>Actual values are not in this free feed.</span>}
        </div>
      )}
    </Card>
  );
}
