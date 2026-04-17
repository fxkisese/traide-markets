import React, { useState, useEffect, useRef } from 'react';
import { RefreshCw, TrendingUp, TrendingDown } from 'lucide-react';
import { normalizeSymbol } from './useLivePrice';

// Static reference prices — no API calls
const STATIC_PRICES = {
  EURUSD: { price: 1.0842, change_24h: 0.12 },
  GBPUSD: { price: 1.2634, change_24h: -0.08 },
  USDJPY: { price: 151.72, change_24h: 0.31 },
  XAUUSD: { price: 2312.40, change_24h: 0.55 },
  BTCUSD: { price: 67840, change_24h: 1.24 },
  USOIL:  { price: 81.24, change_24h: -0.43 },
  SPX:    { price: 5278, change_24h: 0.22 },
  NDX:    { price: 18421, change_24h: 0.38 },
  ETHUSD: { price: 3512, change_24h: 0.91 },
  DXY:    { price: 104.12, change_24h: -0.15 },
};

function fetchBatch(symbols) {
  const result = {};
  symbols.forEach(s => {
    result[s] = STATIC_PRICES[s] || { price: null, change_24h: 0 };
  });
  return Promise.resolve(result);
}

function PriceTile({ symbol, data, prevPrice }) {
  const [flash, setFlash] = useState(null);
  const prevRef = useRef(null);

  useEffect(() => {
    if (data?.price && prevRef.current !== null && data.price !== prevRef.current) {
      setFlash(data.price > prevRef.current ? 'up' : 'down');
      setTimeout(() => setFlash(null), 700);
    }
    prevRef.current = data?.price ?? null;
  }, [data?.price]);

  const isUp = data?.change_24h >= 0;

  return (
    <div className={`p-3 bg-[#0d1117] border rounded-sm transition-all ${
      flash === 'up' ? 'border-emerald-800/60' : flash === 'down' ? 'border-rose-800/60' : 'border-slate-800/80'
    }`}>
      <div className="flex items-center justify-between mb-1">
        <span className="text-[9px] text-slate-600 uppercase tracking-widest font-mono">{symbol}</span>
        <div className={`w-1 h-1 rounded-full ${data?.price ? 'bg-emerald-500' : 'bg-slate-700'}`} />
      </div>
      {data?.price ? (
        <>
          <div className={`text-sm font-bold font-mono transition-colors duration-500 ${
            flash === 'up' ? 'text-emerald-300' : flash === 'down' ? 'text-rose-300' : 'text-white'
          }`}>
            {data.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 5 })}
          </div>
          {data.change_24h !== undefined && (
            <div className={`text-[10px] font-mono flex items-center gap-0.5 mt-0.5 ${isUp ? 'text-emerald-600' : 'text-rose-600'}`}>
              {isUp ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />}
              {isUp ? '+' : ''}{data.change_24h.toFixed(2)}%
            </div>
          )}
        </>
      ) : (
        <div className="text-xs text-slate-800 animate-pulse">—</div>
      )}
    </div>
  );
}

export default function PriceTicker({ symbols = [] }) {
  const [prices, setPrices] = useState({});
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);

  // Deduplicate and normalize symbols
  const normalized = [...new Set(symbols.map(normalizeSymbol))];

  const refresh = async () => {
    if (normalized.length === 0) return;
    setLoading(true);
    const result = await fetchBatch(normalized);
    setPrices(result);
    setLastUpdated(Date.now());
    setLoading(false);
  };

  useEffect(() => {
    if (normalized.length === 0) return;
    refresh();
  }, [normalized.join(',')]);

  if (normalized.length === 0) return null;

  const secAgo = lastUpdated ? Math.round((Date.now() - lastUpdated) / 1000) : null;

  return (
    <div className="p-4 bg-[#0a0d13] border border-slate-800/80 rounded-sm">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-[9px] text-slate-600 uppercase tracking-widest">Live Market Prices</span>
        </div>
        <div className="flex items-center gap-3">
          {secAgo !== null && <span className="text-[9px] text-slate-800 font-mono">{secAgo}s ago</span>}
          <button onClick={refresh} disabled={loading} className="text-slate-700 hover:text-slate-500 transition-colors">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
        {normalized.map(sym => (
          <PriceTile key={sym} symbol={sym} data={prices[sym]} />
        ))}
      </div>
    </div>
  );
}