import { useEffect, useSyncExternalStore } from 'react';
import { priceStore } from './priceEngine';

export const useLivePrices = () => useSyncExternalStore(priceStore.subscribe, priceStore.getQuotes);
export const useLivePrice = (ticker) =>
  useSyncExternalStore(priceStore.subscribe, () => priceStore.getQuote(ticker));
export const useIndices = () => useSyncExternalStore(priceStore.subscribe, priceStore.getIndices);
/** Daily candles (one per trading session) with the current session's candle live; [] when there are none. */
export const useCandles = (ticker) => useSyncExternalStore(priceStore.subscribe, () => priceStore.getCandles(ticker));
/**
 * Intraday candles ({ t: unix s, open, high, low, close, volume }) for tf 1m … 4h, with the bar now
 * forming kept live: { status: 'idle' | 'loading' | 'ready' | 'empty' | 'error', bars, source, reason }.
 * Pass tf null (a daily chart) to load nothing.
 */
export function useIntradayCandles(ticker, tf) {
  useEffect(() => (tf ? priceStore.watchIntraday(ticker, tf) : undefined), [ticker, tf]);
  return useSyncExternalStore(priceStore.subscribe, () => priceStore.getIntraday(ticker, tf));
}
/** Where prices come from: { mode: 'real' | 'loading' | 'error' | 'simulated', source, updatedAt, error }. */
export const useMarketStatus = () => useSyncExternalStore(priceStore.subscribe, priceStore.getStatus);
