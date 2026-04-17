import { useState, useEffect, useRef } from 'react';

// Simulates real-time market data feed using websocket-like updates
export function useMarketData(symbol, enabled = true) {
  const [price, setPrice] = useState(null);
  const [change, setChange] = useState(0);
  const [changePercent, setChangePercent] = useState(0);
  const [isConnected, setIsConnected] = useState(false);
  const intervalRef = useRef(null);
  const previousPriceRef = useRef(null);

  useEffect(() => {
    if (!enabled || !symbol) {
      setIsConnected(false);
      return;
    }

    setIsConnected(true);

    // Initial price fetch
    const initPrice = getInitialPrice(symbol);
    setPrice(initPrice);
    previousPriceRef.current = initPrice;

    // Simulate real-time updates every 2-5 seconds
    intervalRef.current = setInterval(() => {
      const currentPrice = previousPriceRef.current;
      const volatility = getVolatility(symbol);
      
      // Random price movement (-volatility to +volatility)
      const changeAmount = (Math.random() - 0.5) * 2 * volatility;
      const newPrice = currentPrice * (1 + changeAmount);
      
      const priceDiff = newPrice - currentPrice;
      const percentChange = (priceDiff / currentPrice) * 100;

      setPrice(newPrice);
      setChange(priceDiff);
      setChangePercent(percentChange);
      previousPriceRef.current = newPrice;
    }, Math.random() * 3000 + 2000); // 2-5 seconds

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
      setIsConnected(false);
    };
  }, [symbol, enabled]);

  return {
    price,
    change,
    changePercent,
    isConnected,
    direction: change > 0 ? 'up' : change < 0 ? 'down' : 'neutral'
  };
}

// Get initial price based on symbol type
function getInitialPrice(symbol) {
  const symbolUpper = symbol.toUpperCase();
  
  // Forex pairs (around 1.0)
  if (/^(EUR|GBP|AUD|NZD)(USD|EUR|GBP|JPY)$/.test(symbolUpper)) {
    return 1.08 + Math.random() * 0.4;
  }
  
  // Crypto (varies widely)
  if (/^BTC/.test(symbolUpper)) return 45000 + Math.random() * 5000;
  if (/^ETH/.test(symbolUpper)) return 2500 + Math.random() * 500;
  if (/^SOL/.test(symbolUpper)) return 100 + Math.random() * 20;
  
  // Indices (large numbers)
  if (/^(NQ|NDX|US100)/.test(symbolUpper)) return 16000 + Math.random() * 1000;
  if (/^(ES|SPX|US500)/.test(symbolUpper)) return 4500 + Math.random() * 500;
  if (/^(YM|DJI|US30)/.test(symbolUpper)) return 37000 + Math.random() * 2000;
  
  // Stocks (medium range)
  return 150 + Math.random() * 100;
}

// Get volatility based on asset type
function getVolatility(symbol) {
  const symbolUpper = symbol.toUpperCase();
  
  if (/^BTC/.test(symbolUpper)) return 0.02; // 2% volatility
  if (/^ETH/.test(symbolUpper)) return 0.025;
  if (/^(NQ|ES|YM)/.test(symbolUpper)) return 0.005; // 0.5%
  if (/^(EUR|GBP|AUD)/.test(symbolUpper)) return 0.001; // 0.1%
  
  return 0.01; // 1% default
}

// Hook for multiple symbols
export function useMultiMarketData(symbols, enabled = true) {
  const [data, setData] = useState({});

  useEffect(() => {
    if (!enabled || !symbols || symbols.length === 0) return;

    const intervals = {};
    const prices = {};

    symbols.forEach(symbol => {
      const initPrice = getInitialPrice(symbol);
      prices[symbol] = {
        price: initPrice,
        change: 0,
        changePercent: 0,
        previousPrice: initPrice
      };

      intervals[symbol] = setInterval(() => {
        const current = prices[symbol];
        const volatility = getVolatility(symbol);
        const changeAmount = (Math.random() - 0.5) * 2 * volatility;
        const newPrice = current.previousPrice * (1 + changeAmount);
        const priceDiff = newPrice - current.previousPrice;
        const percentChange = (priceDiff / current.previousPrice) * 100;

        prices[symbol] = {
          price: newPrice,
          change: priceDiff,
          changePercent: percentChange,
          previousPrice: newPrice,
          direction: priceDiff > 0 ? 'up' : priceDiff < 0 ? 'down' : 'neutral'
        };

        setData({ ...prices });
      }, Math.random() * 3000 + 2000);
    });

    setData({ ...prices });

    return () => {
      Object.values(intervals).forEach(interval => clearInterval(interval));
    };
  }, [symbols?.join(','), enabled]);

  return data;
}