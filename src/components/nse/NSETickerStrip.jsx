import { memo } from 'react';
import { Link } from 'react-router-dom';
import { useLivePrices, useIndices, useMarketStatus } from '../market/useLivePrice';
import { NSE_STOCKS, GLOBAL_SYMBOLS } from './nseData';
import { cn, fmtNum, fmtPct } from '../../lib/utils';

// Short display names for the global symbols.
const LABEL = { XAUUSD: 'GOLD', BRENT: 'BRENT', US500: 'S&P 500', NAS100: 'NASDAQ 100', BTCUSD: 'BTC', ETHUSD: 'ETH', USDKES: 'USD/KES', EURUSD: 'EUR/USD', GBPUSD: 'GBP/USD', USDJPY: 'USD/JPY' };
const PINNED = ['USDKES', 'XAUUSD'];
const GLOBAL_ORDER = ['XAUUSD', 'BRENT', 'EURUSD', 'GBPUSD', 'USDJPY', 'USDKES', 'US500', 'NAS100', 'VIX', 'BTCUSD', 'ETHUSD'];

const fmtDay = (iso) => (iso ? new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '');
const fmtTime = (iso) => (iso ? new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '');

/** Tooltip text saying exactly what this number is. */
const describe = (q) => (q.live
  ? `${q.name}: delayed live price, as of ${fmtDay(q.asOf)} ${fmtTime(q.asOf)}`
  : `${q.name}: closing price on ${fmtDay(q.asOf)}`);

const Price = ({ q }) => (
  <>
    <span className="num text-slate-300">{fmtNum(q.price, q.dp ?? 2)}</span>
    {q.changePct != null && (
      <span className={cn('num', q.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400')}>
        {q.changePct >= 0 ? '▲' : '▼'} {fmtPct(Math.abs(q.changePct)).replace('+', '')}
      </span>
    )}
  </>
);

const Item = memo(({ q, showClose }) => (
  <Link to={q.asset === 'nse' ? `/StockAnalyzer?t=${q.ticker}` : `/MarketAnalyzer?s=${q.ticker}`} title={describe(q)}
    className="group flex shrink-0 items-center gap-2 px-4 text-xs">
    <span className="font-semibold tracking-wide text-slate-300 group-hover:text-slate-50">{LABEL[q.ticker] || q.ticker}</span>
    <Price q={q} />
    {showClose && !q.live && <span className="text-2xs text-slate-500">close</span>}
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

export default function NSETickerStrip() {
  const quotes = useLivePrices();
  const status = useMarketStatus();
  const simulated = status.mode === 'simulated';
  // Outside demo mode, only real prices are shown.
  const show = (q) => q && (simulated || q.real);

  const nse = NSE_STOCKS.map((s) => quotes[s.ticker]).filter(show);
  const global = GLOBAL_ORDER.filter((t) => GLOBAL_SYMBOLS.some((g) => g.ticker === t)).map((t) => quotes[t]).filter(show);
  const pinned = PINNED.map((t) => quotes[t]).filter(show);
  const nseDay = nse.reduce((d, q) => (q.asOf && q.asOf > d ? q.asOf : d), '');
  const nseAllClose = !simulated && nse.length > 0 && nse.every((q) => !q.live);

  const track = (
    <>
      {nse.length > 0 && (
        <GroupLabel title={nseAllClose ? 'Nairobi Securities Exchange closing prices (no live NSE data on this plan)' : 'Nairobi Securities Exchange'}>
          NSE{nseAllClose && nseDay ? ` · close ${fmtDay(nseDay)}` : ''}
        </GroupLabel>
      )}
      {nse.map((q) => <Item key={q.ticker} q={q} showClose={!nseAllClose && !simulated} />)}
      {global.length > 0 && <GroupLabel>Global</GroupLabel>}
      {global.map((q) => <Item key={q.ticker} q={q} showClose={!simulated} />)}
    </>
  );
  const empty = nse.length + global.length === 0;

  return (
    <div className="relative flex h-8 items-center overflow-hidden border-b border-slate-800/70 bg-slate-950/80">
      {(simulated || pinned.length > 0) && (
        <div className="z-10 flex h-full shrink-0 items-center gap-3 border-r border-slate-800/70 bg-slate-950 px-3">
          {simulated ? <SimulatedIndices /> : pinned.map((q) => (
            <span key={q.ticker} title={describe(q)} className="flex items-center gap-1.5 text-xs">
              <span className="label !tracking-wider text-slate-500">{LABEL[q.ticker] || q.ticker}</span>
              <Price q={q} />
            </span>
          ))}
        </div>
      )}
      {empty ? (
        <p className="px-4 text-xs text-slate-500">
          {status.mode === 'loading' ? 'Loading market prices…' : `Market prices unavailable${status.error ? `: ${status.error}` : '.'}`}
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
