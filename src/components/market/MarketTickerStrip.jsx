import { memo } from 'react';
import { Link } from 'react-router-dom';
import { useLivePrices, useIndices, useMarketStatus } from './useLivePrice';
import { INSTRUMENTS, ASSET_CLASSES, NSE_TICKER } from '../../lib/instruments';
import { cn, fmtNum, fmtPct } from '../../lib/utils';

// Ticker order: each asset class in turn, the Nairobi exchange last (one market among many).
const GROUPS = [
  ...ASSET_CLASSES.map((c) => ({ id: c.id, label: c.label, symbols: INSTRUMENTS.filter((i) => i.ticker && i.cls === c.id).map((i) => i.symbol) })),
  { id: 'nse', label: 'NSE', symbols: NSE_TICKER, title: 'Nairobi Securities Exchange' },
];
const PINNED = ['US500', 'XAUUSD'];

const fmtDay = (iso) => (iso ? new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '');
const fmtTime = (iso) => (iso ? new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '');

/** Tooltip text saying exactly what this number is. */
function describe(q) {
  const name = q.name || q.label || q.ticker;
  if (q.unavailable) return `${name}: no price on the current data plan`;
  if (q.status === 'simulated') return `${name}: simulated (demo mode)`;
  if (q.status === 'live') return `${name}: real-time, ${fmtTime(q.asOf)}`;
  if (q.status === 'close') return `${name}: closing price on ${fmtDay(q.asOf)}${q.stale ? ' (latest update not yet available)' : ''}`;
  return `${name}: delayed, as of ${fmtDay(q.asOf)} ${fmtTime(q.asOf)}${q.stale ? ' (provider unavailable; last saved price)' : ''}`;
}

const Price = ({ q, simulated }) => {
  if (q.unavailable && !simulated) return <span className="num text-slate-600">—</span>;
  const dp = q.dp ?? 2;
  const up = (q.changePct ?? 0) >= 0;
  return (
    <>
      <span className="num text-slate-300">{fmtNum(q.price, dp)}</span>
      {q.changePct != null && Number.isFinite(q.changePct) && (
        <span className={cn('num', up ? 'text-emerald-400' : 'text-rose-400')}>
          {up ? '▲' : '▼'} {Number.isFinite(q.change) ? `${fmtNum(Math.abs(q.change), dp)} ` : ''}({fmtPct(Math.abs(q.changePct)).replace('+', '')})
        </span>
      )}
      {!simulated && q.status && q.status !== 'live' && (
        <span className="text-2xs text-slate-500">{q.status === 'close' ? 'close' : 'delayed'}</span>
      )}
    </>
  );
};

const Item = memo(({ q, simulated }) => (
  <Link to={q.asset === 'nse' ? `/StockAnalyzer?t=${q.ticker}` : `/MarketAnalyzer?s=${encodeURIComponent(q.ticker)}`} title={describe(q)}
    className="group flex shrink-0 items-center gap-2 px-4 text-xs">
    <span className="font-semibold tracking-wide text-slate-300 group-hover:text-slate-50">{q.label || q.ticker}</span>
    <Price q={q} simulated={simulated} />
  </Link>
));

const GroupLabel = ({ children, title }) => (
  <span title={title} className="flex shrink-0 items-center px-3 text-2xs font-semibold uppercase tracking-wider text-slate-500">{children}</span>
);

/** Demo mode only: the simulated NSE indices. */
function SimulatedIndices() {
  const idx = useIndices();
  return ['NASI', 'NSE20'].map((k) => idx[k] && (
    <span key={k} className="flex items-center gap-1.5 text-xs">
      <span className="label !tracking-wider text-slate-500">{k}</span>
      <span className="num font-medium text-slate-200">{idx[k].price.toFixed(2)}</span>
      <span className={cn('num', idx[k].changePct >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{fmtPct(idx[k].changePct)}</span>
    </span>
  ));
}

/** The scrolling price strip under the top bar: global indices, stocks, FX, commodities, crypto and the NSE. */
export default function MarketTickerStrip() {
  const quotes = useLivePrices();
  const status = useMarketStatus();
  const simulated = status.mode === 'simulated';
  const loading = status.mode === 'loading';

  const groups = GROUPS.map((g) => ({ ...g, items: g.symbols.map((t) => quotes[t]).filter(Boolean) })).filter((g) => g.items.length);
  const anyPrice = groups.some((g) => g.items.some((q) => simulated || q.real));
  const pinned = PINNED.map((t) => quotes[t]).filter((q) => q && (simulated || q.real));

  const track = (
    <>
      {groups.map((g) => (
        <span key={g.id} className="flex shrink-0 items-center">
          <GroupLabel title={g.title}>{g.label}</GroupLabel>
          {g.items.map((q) => <Item key={q.ticker} q={q} simulated={simulated} />)}
        </span>
      ))}
    </>
  );

  return (
    <div className="relative flex h-8 items-center overflow-hidden border-b border-slate-800/70 bg-slate-950/80">
      {(simulated || pinned.length > 0) && (
        <div className="z-10 hidden h-full shrink-0 items-center gap-3 border-r border-slate-800/70 bg-slate-950 px-3 sm:flex">
          {simulated ? <SimulatedIndices /> : pinned.map((q) => (
            <span key={q.ticker} title={describe(q)} className="flex items-center gap-1.5 text-xs">
              <span className="label !tracking-wider text-slate-500">{q.label || q.ticker}</span>
              <Price q={q} simulated={simulated} />
            </span>
          ))}
        </div>
      )}
      {!anyPrice ? (
        <p className="px-4 text-xs text-slate-500">
          {loading ? 'Loading market prices…' : `Market prices unavailable${status.error ? `: ${status.error}` : '.'}`}
        </p>
      ) : (
        <div className="relative flex-1 overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_4%,black_96%,transparent)]">
          <div className="flex w-max animate-marquee hover:[animation-play-state:paused]">
            {track}
            {track}
          </div>
        </div>
      )}
    </div>
  );
}
