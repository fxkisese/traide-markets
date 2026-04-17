import { useState, useEffect, useRef, useCallback } from 'react';
import { InvokeLLM } from '@/api/llm';

// In-memory cache shared across all hook instances
const priceCache = {};
const CACHE_TTL_MS = 4000; // 4 seconds

// Symbol normalization map
const SYMBOL_MAP = {
  'US30': 'DJI', 'DOW': 'DJI', 'DOWJONES': 'DJI',
  'NAS100': 'NDX', 'NASDAQ': 'NDX', 'NAS': 'NDX',
  'SP500': 'SPX', 'S&P500': 'SPX',
  'BTC': 'BTCUSD', 'ETH': 'ETHUSD', 'SOL': 'SOLUSD',
  'GOLD': 'XAUUSD', 'SILVER': 'XAGUSD',
  'OIL': 'USOIL', 'CRUDE': 'USOIL',
};

export function normalizeSymbol(raw) {
  const up = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return SYMBOL_MAP[up] || up;
}

async function fetchPriceFromAPI(symbol) {
  const cached = priceCache[symbol];
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return { ...cached, fromCache: true };
  }

  const result = await InvokeLLM({
    prompt: `Provide the current live market price for the trading instrument: ${symbol}. 
Use real-time market data. Return ONLY a JSON object with:
- price: the current numeric price (float, 2-5 decimal places appropriate for the instrument)
- change_24h: 24-hour price change percentage (float, can be negative)
- bid: bid price if forex (float or null)
- ask: ask price if forex (float or null)
No other text.`,
    add_context_from_internet: true,
    response_json_schema: {
      type: 'object',
      properties: {
        price: { type: 'number' },
        change_24h: { type: 'number' },
        bid: { type: 'number' },
        ask: { type: 'number' },
      }
    }
  });

  const entry = {
    price: result.price,
    change_24h: result.change_24h ?? 0,
    bid: result.bid ?? null,
    ask: result.ask ?? null,
    timestamp: Date.now(),
    symbol,
  };

  priceCache[symbol] = entry;
  return entry;
}

// Refresh intervals by asset type (ms)
const REFRESH_INTERVALS = {
  forex: 5000,
  crypto: 4000,
  indices: 6000,
  stocks: 8000,
  commodities: 6000,
  default: 6000,
};

export function useLivePrice(rawSymbol, assetType = 'forex') {
  const symbol = rawSymbol ? normalizeSymbol(rawSymbol) : null;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const prevPriceRef = useRef(null);
  const intervalRef = useRef(null);

  const fetch = useCallback(async () => {
    if (!symbol) return;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchPriceFromAPI(symbol);
      setData(prev => {
        prevPriceRef.current = prev?.price ?? null;
        return result;
      });
      setLastUpdated(Date.now());
    } catch (e) {
      setError('Market data unavailable');
    } finally {
      setLoading(false);
    }
  }, [symbol]);

  useEffect(() => {
    if (!symbol) { setData(null); return; }
    fetch();
    const interval = REFRESH_INTERVALS[assetType] || REFRESH_INTERVALS.default;
    intervalRef.current = setInterval(fetch, interval);
    return () => clearInterval(intervalRef.current);
  }, [symbol, assetType, fetch]);

  const direction = data?.price && prevPriceRef.current
    ? data.price > prevPriceRef.current ? 'up' : data.price < prevPriceRef.current ? 'down' : 'flat'
    : 'flat';

  return { price: data?.price ?? null, change_24h: data?.change_24h ?? null, bid: data?.bid, ask: data?.ask, loading, error, lastUpdated, direction, refetch: fetch };
}