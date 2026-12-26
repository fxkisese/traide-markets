import { useSyncExternalStore } from 'react';
import { priceStore } from './priceEngine';

export const useLivePrices = () => useSyncExternalStore(priceStore.subscribe, priceStore.getQuotes);
export const useLivePrice = (ticker) =>
  useSyncExternalStore(priceStore.subscribe, () => priceStore.getQuote(ticker));
export const useIndices = () => useSyncExternalStore(priceStore.subscribe, priceStore.getIndices);
/** Daily candles (one per trading session) with the current session's candle live; [] when there are none. */
export const useCandles = (ticker) => useSyncExternalStore(priceStore.subscribe, () => priceStore.getCandles(ticker));
/** Where prices come from: { mode: 'real' | 'loading' | 'error' | 'simulated', source, updatedAt, error }. */
export const useMarketStatus = () => useSyncExternalStore(priceStore.subscribe, priceStore.getStatus);
