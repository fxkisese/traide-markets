import { memo } from 'react';
import { Link } from 'react-router-dom';
import { useLivePrices, useIndices } from '../market/useLivePrice';
import { NSE_STOCKS } from './nseData';
import { cn, fmtPct } from '../../lib/utils';

const Item = memo(({ q }) => (
  <Link to={`/StockAnalyzer?t=${q.ticker}`} className="group flex shrink-0 items-center gap-2 px-4 text-xs">
    <span className="font-semibold tracking-wide text-slate-300 group-hover:text-slate-50">{q.ticker}</span>
    <span className="num text-slate-400">{q.price.toFixed(2)}</span>
    <span className={cn('num', q.changePct >= 0 ? 'text-emerald-400' : 'text-rose-400')}>
      {q.changePct >= 0 ? '▲' : '▼'} {fmtPct(Math.abs(q.changePct)).replace('+', '')}
    </span>
  </Link>
));

export default function NSETickerStrip() {
  const quotes = useLivePrices();
  const idx = useIndices();
  const items = NSE_STOCKS.map((s) => quotes[s.ticker]);
  return (
    <div className="relative flex h-8 items-center overflow-hidden border-b border-slate-800/70 bg-slate-950/80">
      <div className="z-10 flex h-full shrink-0 items-center gap-3 border-r border-slate-800/70 bg-slate-950 px-3">
        {['NASI', 'NSE20'].map((k) => idx[k] && (
          <span key={k} className="flex items-center gap-1.5 text-xs">
            <span className="label !tracking-wider text-slate-500">{k}</span>
            <span className="num font-medium text-slate-200">{idx[k].price.toFixed(2)}</span>
            <span className={cn('num', idx[k].changePct >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{fmtPct(idx[k].changePct)}</span>
          </span>
        ))}
      </div>
      <div className="relative flex-1 overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_4%,black_96%,transparent)]">
        <div className="flex w-max animate-marquee hover:[animation-play-state:paused]">
          {[...items, ...items].map((q, i) => <Item key={i} q={q} />)}
        </div>
      </div>
    </div>
  );
}
