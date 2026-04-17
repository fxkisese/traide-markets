import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { InvokeLLM } from '@/api/llm';
import { TrendingUp, TrendingDown, AlertCircle, RefreshCw } from 'lucide-react';

async function fetchPrices(symbols) {
  if (!symbols || symbols.length === 0) return { prices: [], fetched_at: null };
  return InvokeLLM({
    prompt: `Fetch REAL current live prices and 24h % change for these financial instruments: ${symbols.join(', ')}.
Current UTC time: ${new Date().toISOString()}.
Use live market data sources. For each symbol provide: current price, 24h change %, bid/ask spread if available.
IMPORTANT: Do not fabricate values. If data is unavailable for a symbol, set price to null and note "unavailable".`,
    add_context_from_internet: true,
    response_json_schema: {
      type: 'object',
      properties: {
        prices: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              symbol:     { type: 'string' },
              price:      { type: 'number' },
              change_pct: { type: 'number' },
              change_abs: { type: 'number' },
              available:  { type: 'boolean' },
            }
          }
        },
        fetched_at: { type: 'string' },
        source:     { type: 'string' },
      }
    }
  });
}

export default function WatchlistPanel({ settings }) {
  const symbols = settings?.symbols?.length ? settings.symbols : ['EURUSD', 'XAUUSD', 'NQ1!', 'US30', 'BTCUSD'];

  const { data, isLoading, isFetching, refetch, dataUpdatedAt, isError } = useQuery({
    queryKey: ['watchlist-prices-v2', symbols.join(',')],
    queryFn: () => fetchPrices(symbols),
    staleTime: 1000 * 60,
    refetchInterval: 1000 * 60,
  });

  const prices = data?.prices || [];
  const fetchedAt = dataUpdatedAt > 0 ? new Date(dataUpdatedAt).toISOString().slice(11, 19) : null;

  if (isLoading) return (
    <div className="space-y-1.5">
      {symbols.map(s => <div key={s} className="h-9 bg-slate-900 animate-pulse rounded-sm" />)}
    </div>
  );

  if (isError) return (
    <div className="flex flex-col items-center justify-center gap-1.5 min-h-[60px]">
      <AlertCircle className="w-4 h-4 text-rose-900" />
      <p className="text-[9px] text-rose-900">Data feed unavailable.</p>
      <button onClick={() => refetch()} className="text-[9px] text-slate-700 hover:text-slate-500 underline">Retry</button>
    </div>
  );

  const displayList = prices.length > 0 ? prices : symbols.map(s => ({ symbol: s, price: null, change_pct: null, available: false }));

  return (
    <div className="flex flex-col gap-2 h-full">
      {fetchedAt && (
        <div className="flex items-center justify-between">
          <span className="text-[8px] text-slate-800">Updated {fetchedAt} UTC</span>
          <button onClick={() => refetch()} disabled={isFetching} className="text-slate-800 hover:text-slate-600 transition-colors">
            <RefreshCw className={`w-2.5 h-2.5 ${isFetching ? 'animate-spin' : ''}`} />
          </button>
        </div>
      )}

      <div className="space-y-1">
        {displayList.map(p => {
          const isUp = (p.change_pct || 0) >= 0;
          const na = p.available === false || p.price == null;
          return (
            <div key={p.symbol} className="flex items-center justify-between px-2.5 py-2 bg-slate-900/50 border border-slate-800/40 rounded-sm">
              <div className="flex items-center gap-1.5">
                {na ? (
                  <span className="w-2 h-2 rounded-full bg-slate-800 flex-shrink-0" />
                ) : isUp ? (
                  <TrendingUp className="w-2.5 h-2.5 text-emerald-500 flex-shrink-0" />
                ) : (
                  <TrendingDown className="w-2.5 h-2.5 text-rose-500 flex-shrink-0" />
                )}
                <span className="text-[10px] font-mono text-slate-300 font-semibold">{p.symbol}</span>
              </div>
              <div className="flex items-center gap-2.5">
                {na ? (
                  <span className="text-[9px] text-slate-800">Unavailable</span>
                ) : (
                  <>
                    <span className="text-[10px] font-mono text-slate-400">
                      {p.price?.toLocaleString('en-US', { maximumFractionDigits: 5 })}
                    </span>
                    <span className={`text-[9px] font-mono font-semibold min-w-[48px] text-right ${isUp ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {isUp ? '+' : ''}{(p.change_pct || 0).toFixed(2)}%
                    </span>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}