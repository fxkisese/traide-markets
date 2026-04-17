import React, { useEffect, useState } from 'react';
import { useLivePrice } from './useLivePrice';
import { TrendingUp, TrendingDown, RefreshCw, WifiOff, Zap } from 'lucide-react';

export default function LivePriceDisplay({ symbol, assetType = 'forex', onUsePrice, compact = false }) {
  const { price, change_24h, bid, ask, loading, error, lastUpdated, direction, refetch } = useLivePrice(symbol, assetType);
  const [flash, setFlash] = useState(null);

  useEffect(() => {
    if (direction === 'up') { setFlash('up'); setTimeout(() => setFlash(null), 800); }
    if (direction === 'down') { setFlash('down'); setTimeout(() => setFlash(null), 800); }
  }, [price]);

  const secAgo = lastUpdated ? Math.round((Date.now() - lastUpdated) / 1000) : null;

  const flashColor = flash === 'up' ? 'text-emerald-300' : flash === 'down' ? 'text-rose-300' : '';

  if (!symbol) return null;

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        {loading && !price ? (
          <span className="text-[10px] text-slate-700 animate-pulse">Fetching…</span>
        ) : error ? (
          <span className="text-[10px] text-rose-800 flex items-center gap-1"><WifiOff className="w-3 h-3" /> Unavailable</span>
        ) : price ? (
          <span className={`text-sm font-mono font-bold transition-colors duration-300 ${flashColor || (change_24h >= 0 ? 'text-emerald-400' : 'text-rose-400')}`}>
            {price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 5 })}
          </span>
        ) : null}
        {onUsePrice && price && (
          <button onClick={() => onUsePrice(price)} className="text-[10px] px-2 py-0.5 border border-blue-900/40 text-blue-400 rounded-sm hover:bg-blue-950/30 transition-all">
            Use
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="p-3 bg-[#0d1117] border border-slate-800/80 rounded-sm">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <div className={`w-1.5 h-1.5 rounded-full ${error ? 'bg-rose-600' : loading ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500 animate-pulse'}`} />
          <span className="text-[9px] text-slate-600 uppercase tracking-widest font-mono">{symbol}</span>
          {!error && price && (
            <span className="text-[9px] text-emerald-700 uppercase tracking-widest">● LIVE</span>
          )}
        </div>
        <button onClick={refetch} disabled={loading} className="text-slate-700 hover:text-slate-500 transition-colors">
          <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {error ? (
        <div className="flex items-center gap-1.5 text-xs text-rose-800">
          <WifiOff className="w-3.5 h-3.5" />
          <span>Market data unavailable{secAgo ? ` · last: ${secAgo}s ago` : ''}</span>
        </div>
      ) : loading && !price ? (
        <div className="text-xs text-slate-700 animate-pulse">Fetching market price…</div>
      ) : price ? (
        <>
          <div className={`text-xl font-bold font-mono transition-colors duration-300 ${flashColor || 'text-white'}`}>
            {price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 5 })}
            {direction === 'up' && <TrendingUp className="inline w-4 h-4 text-emerald-400 ml-1.5" />}
            {direction === 'down' && <TrendingDown className="inline w-4 h-4 text-rose-400 ml-1.5" />}
          </div>
          <div className="flex items-center gap-3 mt-1">
            {change_24h !== null && (
              <span className={`text-[10px] font-mono ${change_24h >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                {change_24h >= 0 ? '+' : ''}{change_24h.toFixed(2)}% 24h
              </span>
            )}
            {bid && ask && (
              <span className="text-[10px] text-slate-700 font-mono">
                B: {bid.toFixed(5)} · A: {ask.toFixed(5)}
              </span>
            )}
            {secAgo !== null && (
              <span className="text-[9px] text-slate-800 font-mono ml-auto">{secAgo}s ago</span>
            )}
          </div>
          {onUsePrice && (
            <button
              onClick={() => onUsePrice(price)}
              className="mt-2 w-full flex items-center justify-center gap-1.5 py-1.5 border border-blue-900/40 text-blue-400 text-xs rounded-sm hover:bg-blue-950/30 transition-all"
            >
              <Zap className="w-3 h-3" /> Use Current Price
            </button>
          )}
        </>
      ) : null}
    </div>
  );
}