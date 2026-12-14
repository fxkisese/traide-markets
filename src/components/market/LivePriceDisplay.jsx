import { useLivePrice } from './useLivePrice';
import { Delta, FlashNumber } from '../ui';
import { cn, fmtNum } from '../../lib/utils';

export default function LivePriceDisplay({ ticker, size = 'md', prefix = '', showChange = true, className }) {
  const q = useLivePrice(ticker);
  if (!q) return <span className="text-slate-500">—</span>;
  const s = { sm: 'text-sm', md: 'text-xl', lg: 'text-3xl', xl: 'text-4xl' }[size];
  return (
    <span className={cn('inline-flex items-baseline gap-2', className)}>
      <FlashNumber value={q.price} dir={q.dir} className={cn('num font-semibold tracking-tight text-slate-50', s)}>
        {prefix}{fmtNum(q.price, q.dp)}
      </FlashNumber>
      {showChange && (
        <span className="flex items-baseline gap-1.5">
          <span className={cn('num text-xs', q.change >= 0 ? 'text-emerald-400' : 'text-rose-400')}>{q.change >= 0 ? '+' : ''}{fmtNum(q.change, q.dp)}</span>
          <Delta value={q.changePct} />
        </span>
      )}
    </span>
  );
}
