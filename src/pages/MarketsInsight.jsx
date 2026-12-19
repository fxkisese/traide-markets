import { Globe2, Newspaper, CalendarClock, TrendingUp, TrendingDown, Minus, RefreshCw } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { Card, CardHeader, PageHeader, Badge, Sparkline, Skeleton, Button, FlashNumber, Progress } from '../components/ui';
import AlertManager from '../components/market/AlertManager';
import { useAI } from '../lib/hooks';
import { useLivePrices } from '../components/market/useLivePrice';
import { GLOBAL_SYMBOLS } from '../components/nse/nseData';
import { cn, fmtNum, fmtPct } from '../lib/utils';

const ASSET_GROUPS = [['forex', 'FX'], ['indices', 'Indices'], ['commodities', 'Commodities'], ['crypto', 'Crypto']];

function EconomicCalendarWidget() {
  const now = new Date();
  const d = (n) => new Date(now.getTime() + n * 864e5).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const events = [
    { day: 1, region: '🇰🇪', name: 'Weekly T-bill auction results', impact: 'medium' },
    { day: 2, region: '🇺🇸', name: 'Initial jobless claims', impact: 'medium' },
    { day: 4, region: '🇰🇪', name: 'Fuel price review (EPRA)', impact: 'medium' },
    { day: 6, region: '🇺🇸', name: 'Core PCE inflation', impact: 'high' },
    { day: 9, region: '🇪🇺', name: 'ECB rate decision', impact: 'high' },
    { day: 12, region: '🇰🇪', name: 'CPI inflation release (KNBS)', impact: 'high' },
    { day: 15, region: '🇺🇸', name: 'Non-farm payrolls', impact: 'high' },
    { day: 20, region: '🇰🇪', name: 'CBK Monetary Policy Committee', impact: 'high' },
  ];
  return (
    <Card data-tour="mi-calendar">
      <CardHeader label="Schedule" title="Economic calendar" icon={CalendarClock} iconTone="text-blue-400" actions={<Badge tone="slate">illustrative</Badge>} />
      <div className="divide-y divide-slate-800/50">
        {events.map((e) => (
          <div key={e.name} className="flex items-center gap-3 px-4 py-2.5">
            <span className="num w-20 shrink-0 text-2xs text-slate-500">{d(e.day)}</span>
            <span className="text-base">{e.region}</span>
            <p className="flex-1 text-xs text-slate-300">{e.name}</p>
            <div className="flex gap-0.5">{[1, 2, 3].map((i) => <span key={i} className={cn('h-2.5 w-1 rounded-full', i <= (e.impact === 'high' ? 3 : 2) ? (e.impact === 'high' ? 'bg-rose-500' : 'bg-amber-500') : 'bg-slate-700')} />)}</div>
          </div>
        ))}
      </div>
      <p className="px-4 py-2 text-2xs text-slate-600">Typical recurring releases. Confirm exact dates with the issuing institution.</p>
    </Card>
  );
}

export default function MarketsInsight() {
  const quotes = useLivePrices();
  const qc = useQueryClient();
  const { data, isFetching } = useAI('narratives', {}, { key: ['mi'] });
  return (
    <div className="space-y-4">
      <PageHeader icon={Globe2} eyebrow="Intelligence" title="Markets Insight" subtitle="Global macro, cross-asset narratives and what they mean for Kenya" tone="cyan"
        actions={<Button data-tour="mi-refresh" variant="ghost" icon={RefreshCw} loading={isFetching} onClick={() => qc.invalidateQueries({ queryKey: ['ai', 'narratives'] })}>Refresh narratives</Button>} />

      <div data-tour="mi-prices" className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {ASSET_GROUPS.map(([k, l]) => (
          <Card key={k} className="p-3">
            <p className="label mb-2">{l}</p>
            <div className="space-y-1.5">
              {GLOBAL_SYMBOLS.filter((g) => g.asset === k).map((g) => {
                const q = quotes[g.ticker];
                return (
                  <div key={g.ticker} className="flex items-center gap-2 text-xs">
                    <span className="w-14 font-medium text-slate-300">{g.ticker}</span>
                    <Sparkline data={q.spark.slice(-20)} width={40} height={14} fill={false} />
                    <FlashNumber value={q.price} dir={q.dir} className="num ml-auto text-slate-100">{fmtNum(q.price, g.dp)}</FlashNumber>
                    <span className={cn('num w-12 text-right text-2xs', q.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{fmtPct(q.changePct)}</span>
                  </div>
                );
              })}
            </div>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <Card data-tour="mi-narratives">
          <CardHeader label="Narrative engine" title="What's driving markets" icon={Newspaper} iconTone="text-purple-400" actions={<Badge tone="purple">AI</Badge>} />
          <div className="grid gap-3 p-4 md:grid-cols-2">
            {!data && Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-40" />)}
            {data?.narratives.map((n) => {
              const Icon = n.bias === 'bullish' ? TrendingUp : n.bias === 'bearish' ? TrendingDown : Minus;
              const tone = n.bias === 'bullish' ? 'emerald' : n.bias === 'bearish' ? 'rose' : 'slate';
              return (
                <div key={n.title} className="rounded-xl border border-slate-800 bg-slate-950/40 p-4 transition hover:border-slate-700">
                  <div className="flex items-center gap-2">
                    <span className={cn('grid h-7 w-7 place-items-center rounded-lg', tone === 'emerald' ? 'bg-emerald-500/10 text-emerald-400' : tone === 'rose' ? 'bg-rose-500/10 text-rose-400' : 'bg-slate-800 text-slate-400')}><Icon className="h-3.5 w-3.5" /></span>
                    <Badge tone={tone}>{n.bias}</Badge>
                    <span className="num ml-auto text-2xs text-slate-500">strength {n.strength}</span>
                  </div>
                  <p className="mt-3 text-sm font-semibold text-slate-50">{n.title}</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{n.body}</p>
                  <Progress value={n.strength} tone={tone === 'slate' ? 'blue' : tone} className="mt-3" />
                  <div className="mt-3 flex flex-wrap gap-1">{n.assets.map((a) => <span key={a} className="rounded bg-slate-800/80 px-1.5 py-0.5 text-2xs font-medium text-slate-400">{a}</span>)}</div>
                </div>
              );
            })}
          </div>
        </Card>
        <div className="space-y-4">
          <AlertManager />
          <EconomicCalendarWidget />
        </div>
      </div>
    </div>
  );
}
