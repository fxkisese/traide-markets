import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { List, Search, ArrowUp, ArrowDown, ChevronsUpDown } from 'lucide-react';
import { Card, CardHeader, Badge, Input, Segmented, FlashNumber } from '../ui';
import { useLivePrices } from '../market/useLivePrice';
import { STOCK_MAP } from './nseData';
import { NSE_LISTINGS, SNAPSHOT_DATE } from './listingsSnapshot';
import { cn } from '../../lib/utils';

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'equity', label: 'Equities' },
  { value: 'funds', label: 'ETFs & REITs' },
  { value: 'other', label: 'Prefs & GDRs' },
  { value: 'suspended', label: 'Suspended' },
];
const MATCH = {
  all: () => true,
  equity: (r) => r.type === 'equity' && !r.suspended,
  funds: (r) => r.type === 'etf' || r.type === 'reit',
  other: (r) => r.type === 'pref' || r.type === 'gdr',
  suspended: (r) => r.suspended,
};
const TYPE_TAG = { etf: 'ETF', reit: 'REIT', pref: 'PREF', gdr: 'GDR' };
const COLS = [
  { key: 'ticker', label: 'Ticker', align: 'left', w: 'w-24' },
  { key: 'name', label: 'Name', align: 'left' },
  { key: 'volume', label: 'Volume', align: 'right', w: 'w-28' },
  { key: 'price', label: 'Price', align: 'right', w: 'w-28' },
  { key: 'change', label: 'Change', align: 'right', w: 'w-28' },
];
const FEED_LABEL = { live: 'live', delayed: 'delayed', close: 'close', simulated: 'demo' };

const fmt = (n, dp = 2) => n.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
const snapDate = new Date(`${SNAPSHOT_DATE}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * The 74 listings with the price feed laid over the snapshot, plus market breadth.
 * The board and the Terminal's breadth and turnover cards all read from this, so they agree.
 */
export function useNSEBoard() {
  const quotes = useLivePrices();
  return useMemo(() => {
    const rows = NSE_LISTINGS.map((r) => {
      const live = STOCK_MAP[r.ticker] && quotes[r.ticker];
      if (!live || live.unavailable || live.price == null) return { ...r, feed: null };
      return {
        ...r, price: live.price, change: live.change, changePct: live.changePct,
        volume: live.volume || r.volume, feed: live.status || 'close', dir: live.dir, tracked: true,
      };
    });
    const traded = rows.filter((r) => r.change != null);
    return {
      rows,
      adv: traded.filter((r) => r.change > 0).length,
      dec: traded.filter((r) => r.change < 0).length,
      turnover: rows.reduce((a, r) => a + (r.volume || 0) * r.price, 0),
      onFeed: rows.filter((r) => r.feed).length,
    };
  }, [quotes]);
}

/**
 * All 74 NSE listings, in the exchange's own table layout. Feed prices where the app has them, the NSE snapshot otherwise.
 * With onSelect (the Terminal board), a row on the price feed selects that stock instead of opening the Stock Analyzer.
 */
export default function NSEListings({ selected, onSelect }) {
  const { rows, adv, dec, onFeed } = useNSEBoard();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState({ key: 'ticker', dir: 1 });

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = rows.filter((r) => MATCH[filter](r) && (!needle || r.ticker.toLowerCase().includes(needle) || r.name.toLowerCase().includes(needle)));
    const { key, dir } = sort;
    return list.sort((a, b) => {
      const x = a[key], y = b[key];
      if (x == null && y == null) return a.ticker.localeCompare(b.ticker);
      if (x == null) return 1; // "–" rows always last
      if (y == null) return -1;
      return (typeof x === 'string' ? x.localeCompare(y) : x - y) * dir;
    });
  }, [rows, q, filter, sort]);

  const toggle = (key) => setSort((s) => (s.key === key ? { key, dir: -s.dir } : { key, dir: key === 'ticker' || key === 'name' ? 1 : -1 }));

  return (
    <Card data-tour="nse-listings">
      <CardHeader label="Nairobi Securities Exchange" title="Listed companies / securities" icon={List}
        actions={<><Badge tone="emerald">{adv} up</Badge><Badge tone="rose">{dec} down</Badge></>} />
      <div className="px-4 pt-1 pb-3">
        <p className="text-xs leading-relaxed text-slate-400">
          The NSE runs four listing segments: the <i>Main Investment Market</i>, <i>Alternative Investment Market</i>, <i>Fixed Income Securities Market</i> (all from 2001)
          and the <i>Growth Enterprise Market Segment</i> (2013), which gives small enterprises access to the capital markets.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search ticker or company" className="!pl-8" aria-label="Search listings" />
          </div>
          <Segmented options={FILTERS} value={filter} onChange={setFilter} ariaLabel="Filter listings" className="max-w-full overflow-x-auto" />
        </div>
      </div>

      <div className={cn('overflow-x-auto border-t border-slate-800', onSelect && 'max-h-[560px] overflow-y-auto')}>
        <table className="w-full min-w-[620px] text-[13px]">
          <thead className={cn(onSelect && 'sticky top-0 z-10 bg-surface')}>
            <tr className="border-b border-slate-800 bg-slate-950/40">
              {COLS.map((c) => {
                const active = sort.key === c.key;
                const Icon = active ? (sort.dir > 0 ? ArrowUp : ArrowDown) : ChevronsUpDown;
                return (
                  <th key={c.key} scope="col" className={cn('px-3 py-2 font-semibold', c.w, c.align === 'right' ? 'text-right' : 'text-left')}
                    aria-sort={active ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none'}>
                    <button type="button" onClick={() => toggle(c.key)}
                      className={cn('inline-flex items-center gap-1 text-xs transition-colors', active ? 'text-slate-100' : 'text-slate-400 hover:text-slate-200', c.align === 'right' && 'flex-row-reverse')}>
                      {c.label}<Icon className={cn('h-3 w-3', !active && 'opacity-40')} />
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {shown.map((r) => {
              const up = r.change > 0, down = r.change < 0;
              const tone = up ? 'text-emerald-400' : down ? 'text-rose-400' : 'text-slate-400';
              const pick = onSelect && STOCK_MAP[r.ticker] ? () => onSelect(r.ticker) : null;
              return (
                <tr key={r.ticker} onClick={pick || undefined} aria-selected={pick ? selected === r.ticker : undefined}
                  className={cn('transition-colors', pick && 'cursor-pointer', selected === r.ticker ? 'bg-blue-500/[.08]' : 'hover:bg-slate-800/30', r.suspended && 'opacity-45')}>
                  <td className="px-3 py-1.5">
                    {pick
                      ? <span className="font-semibold text-blue-400">{r.ticker}</span>
                      : r.tracked
                      ? <Link to={`/StockAnalyzer?t=${r.ticker}`} className="font-semibold text-blue-400 hover:underline" title={`Analyse ${r.ticker}`}>{r.ticker}</Link>
                      : <span className={cn('font-semibold', r.suspended ? 'text-slate-500' : 'text-blue-400/80')}>{r.ticker}</span>}
                  </td>
                  <td className="px-3 py-1.5 text-slate-200">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate">{r.name}</span>
                      {TYPE_TAG[r.type] && <span className="rounded bg-slate-800 px-1 text-2xs text-slate-400">{TYPE_TAG[r.type]}</span>}
                      {r.suspended && <span className="rounded bg-slate-800 px-1 text-2xs text-slate-400">suspended</span>}
                      {r.feed && <span className={cn('ml-auto shrink-0 rounded px-1 text-2xs', r.feed === 'live' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-slate-800 text-slate-400')}>{FEED_LABEL[r.feed] || r.feed}</span>}
                    </span>
                  </td>
                  <td className="num px-3 py-1.5 text-right text-slate-300">{r.volume ? r.volume.toLocaleString('en-US') : '–'}</td>
                  <td className="num px-3 py-1.5 text-right font-medium text-slate-50"><FlashNumber value={r.price} dir={r.dir}>{fmt(r.price)}</FlashNumber></td>
                  <td className={cn('num px-3 py-1.5 text-right', tone)} title={r.changePct != null ? `${r.changePct > 0 ? '+' : ''}${r.changePct.toFixed(2)}%` : undefined}>
                    {r.change == null ? '–' : `${r.change >= 0 ? '+' : '-'}${fmt(Math.abs(r.change))}`}
                  </td>
                </tr>
              );
            })}
            {!shown.length && <tr><td colSpan={COLS.length} className="px-3 py-8 text-center text-xs text-slate-500">No listings match “{q}”.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 px-4 py-2.5 text-2xs text-slate-500">
        <span>Showing {shown.length ? 1 : 0} – {shown.length} of {NSE_LISTINGS.length} listings</span>
        <span>{onFeed} on the app's price feed (tagged) · others: NSE close snapshot, {snapDate}</span>
      </div>
    </Card>
  );
}
