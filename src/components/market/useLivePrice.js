import { useSyncExternalStore } from 'react';
import { priceStore } from './priceEngine';

export const useLivePrices = () => useSyncExternalStore(priceStore.subscribe, priceStore.getQuotes);
export const useLivePrice = (ticker) =>
  useSyncExternalStore(priceStore.subscribe, () => priceStore.getQuote(ticker));
export const useIndices = () => useSyncExternalStore(priceStore.subscribe, priceStore.getIndices);
