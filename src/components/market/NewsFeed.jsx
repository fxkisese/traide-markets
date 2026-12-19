import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Newspaper, Clock, ExternalLink } from 'lucide-react';
import { Card, CardHeader, Tabs, Skeleton } from '../ui';
import { fetchNews } from '../../api/market';
import { rankHeadlines, tagLabels, userInterests } from '../../lib/newsTags';
import { cn, timeAgo } from '../../lib/utils';

const TABS = [
  { value: 'foryou', label: 'For you' },
  { value: 'latest', label: 'Latest' },
  { value: 'forex', label: 'FX' },
  { value: 'crypto', label: 'Crypto' },
  { value: 'commodities', label: 'Commodities' },
  { value: 'stocks', label: 'Stocks' },
];
const SHOW = 30;

function useNow(ms) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(id); }, [ms]);
  return now;
}

/**
 * Market headlines, ranked for this user: news about their watchlist and most-traded
 * instruments first, general market news alongside. symbols: watchlist + journal symbols.
 */
export default function NewsFeed({ symbols = [], className, enabled = true }) {
  const [tab, setTab] = useState('foryou');
  const now = useNow(60_000);
  const q = useQuery({ queryKey: ['news'], queryFn: fetchNews, enabled, staleTime: 60_000, refetchInterval: 3 * 60_000, retry: 1 });
  const data = q.data;
  const symbolKey = [...new Set(symbols)].sort().join(',');
  const interests = useMemo(() => userInterests(symbolKey ? symbolKey.split(',') : []), [symbolKey]);

  const items = useMemo(() => {
    const ranked = rankHeadlines(data?.items || [], interests, now);
    if (tab === 'foryou') return ranked;
    const byTime = [...ranked].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
    if (tab === 'latest') return byTime;
    return byTime.filter((h) => (h.tags?.classes || []).includes(tab) || (tab === 'stocks' && h.tags?.classes?.includes('indices')));
  }, [data, interests, tab, now]);
  const mine = (label, h) => (h.tags?.symbols || []).some((s) => interests.symbols.has(s) && tagLabels({ symbols: [s] })[0] === label)
    || (h.tags?.currencies || []).some((c) => c === label && interests.currencies.has(c));
  const delayed = data && (data.stale || (data.error && !data.items.length));

  return (
    <Card data-tour="news-feed" className={cn('flex flex-col overflow-hidden', className)}>
      <CardHeader label="Headlines" title="Market news" icon={Newspaper} iconTone="text-blue-400"
        actions={delayed && <span className="flex items-center gap-1 text-2xs text-amber-400/90" title={data.error || 'Showing the last saved headlines'}><Clock className="h-2.5 w-2.5" />delayed</span>} />
      <div className="border-b border-slate-800/60 px-3 py-2">
        <Tabs size="sm" tabs={TABS} value={tab} onChange={setTab} />
      </div>
      <div className="flex-1 divide-y divide-slate-800/50 overflow-y-auto" style={{ maxHeight: 470 }}>
        {!enabled && <p className="px-4 py-10 text-center text-xs text-slate-500">News needs the server (it is not available in local demo mode).</p>}
        {enabled && q.isLoading && <div className="space-y-2 p-3">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-12" />)}</div>}
        {enabled && q.isError && !data && <p className="px-4 py-10 text-center text-xs text-rose-400">Could not load news: {q.error.message}</p>}
        {data && items.length === 0 && <p className="px-4 py-10 text-center text-xs text-slate-500">{data.items.length ? 'No headlines in this group right now.' : 'No headlines yet.'}</p>}
        {items.slice(0, SHOW).map((h) => (
          <a key={h.id} href={h.url} target="_blank" rel="noopener noreferrer" className="group block px-4 py-2.5 transition hover:bg-slate-800/20">
            <p className="line-clamp-2 text-[13px] leading-snug text-slate-100 group-hover:text-slate-50">
              {h.title}
              <ExternalLink className="ml-1 inline h-3 w-3 align-[-1px] text-slate-600 opacity-0 transition group-hover:opacity-100" />
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-2xs text-slate-500">
              <span className="font-medium text-slate-400">{h.source}</span>
              <span title={new Date(h.publishedAt).toLocaleString()}>{timeAgo(h.publishedAt)} ago</span>
              {tagLabels(h.tags).map((t) => (
                <span key={t} className={cn('rounded border px-1.5 py-px', mine(t, h) ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-slate-800 bg-slate-900 text-slate-400')}
                  title={mine(t, h) ? 'In your watchlist or journal' : undefined}>{t}</span>
              ))}
            </div>
          </a>
        ))}
      </div>
      {data?.sources?.length > 0 && (
        <p className="truncate border-t border-slate-800/70 px-4 py-2 text-2xs text-slate-500" title={data.sources.join(', ')}>
          From {data.sources.join(', ')}{data.updatedAt ? ` · updated ${timeAgo(data.updatedAt)} ago` : ''}
        </p>
      )}
    </Card>
  );
}
