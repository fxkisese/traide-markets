/**
 * The instruments the app knows by name, shared by the browser and the API server.
 *
 *   symbol : the app's own key (used in quotes, watchlists, URLs)
 *   label  : short name for tickers and tables
 *   cls    : indices | stocks | forex | commodities | crypto
 *   market : where it trades (shown as a hint)
 *   dp     : decimals to show
 *   ref    : rough reference price, only used by the demo-mode simulator
 *   pyth   : Pyth Pro symbol (real-time, if the key is entitled to it)
 *   eodhd  : EODHD code (delayed or end-of-day, within the plan's daily request budget)
 *   ticker : shown in the scrolling ticker
 *
 * Provider codes are not secrets. API keys stay on the server.
 */

export const ASSET_CLASSES = [
  { id: 'indices', label: 'Indices' },
  { id: 'stocks', label: 'Stocks' },
  { id: 'forex', label: 'Forex' },
  { id: 'commodities', label: 'Commodities' },
  { id: 'crypto', label: 'Crypto' },
];

export const INSTRUMENTS = [
  // Indices
  { symbol: 'US500', label: 'S&P 500', name: 'S&P 500 Index', cls: 'indices', market: 'US', dp: 1, ref: 5940, pyth: 'Equity.Index.US500/USD', eodhd: 'GSPC.INDX', ticker: true },
  { symbol: 'NAS100', label: 'NASDAQ 100', name: 'Nasdaq 100 Index', cls: 'indices', market: 'US', dp: 1, ref: 20750, pyth: 'Equity.Index.US100/USD', eodhd: 'NDX.INDX', ticker: true },
  { symbol: 'US30', label: 'DOW', name: 'Dow Jones Industrial Average', cls: 'indices', market: 'US', dp: 1, ref: 44000, pyth: 'Equity.Index.US30/USD', eodhd: 'DJI.INDX', ticker: true },
  { symbol: 'UK100', label: 'FTSE 100', name: 'FTSE 100 Index', cls: 'indices', market: 'UK', dp: 1, ref: 8300, eodhd: 'FTSE.INDX', ticker: true },
  { symbol: 'DE40', label: 'DAX', name: 'DAX 40 Index', cls: 'indices', market: 'Germany', dp: 1, ref: 20000, eodhd: 'GDAXI.INDX', ticker: true },
  { symbol: 'JP225', label: 'NIKKEI 225', name: 'Nikkei 225 Index', cls: 'indices', market: 'Japan', dp: 1, ref: 39000, pyth: 'Equity.Index.JP225/JPY', eodhd: 'N225.INDX', ticker: true },
  { symbol: 'VIX', label: 'VIX', name: 'CBOE Volatility Index', cls: 'indices', market: 'US', dp: 2, ref: 15.8, eodhd: 'VIX.INDX' },
  // Stocks
  { symbol: 'AAPL', label: 'AAPL', name: 'Apple', cls: 'stocks', market: 'US', dp: 2, ref: 245, pyth: 'Equity.US.AAPL/USD', eodhd: 'AAPL.US', ticker: true },
  { symbol: 'TSLA', label: 'TSLA', name: 'Tesla', cls: 'stocks', market: 'US', dp: 2, ref: 420, pyth: 'Equity.US.TSLA/USD', eodhd: 'TSLA.US', ticker: true },
  { symbol: 'NVDA', label: 'NVDA', name: 'NVIDIA', cls: 'stocks', market: 'US', dp: 2, ref: 135, pyth: 'Equity.US.NVDA/USD', eodhd: 'NVDA.US', ticker: true },
  { symbol: 'MSFT', label: 'MSFT', name: 'Microsoft', cls: 'stocks', market: 'US', dp: 2, ref: 440, pyth: 'Equity.US.MSFT/USD', eodhd: 'MSFT.US' },
  { symbol: 'AMZN', label: 'AMZN', name: 'Amazon', cls: 'stocks', market: 'US', dp: 2, ref: 225, pyth: 'Equity.US.AMZN/USD', eodhd: 'AMZN.US' },
  { symbol: 'META', label: 'META', name: 'Meta Platforms', cls: 'stocks', market: 'US', dp: 2, ref: 600, pyth: 'Equity.US.META/USD', eodhd: 'META.US' },
  { symbol: 'GOOGL', label: 'GOOGL', name: 'Alphabet', cls: 'stocks', market: 'US', dp: 2, ref: 190, pyth: 'Equity.US.GOOGL/USD', eodhd: 'GOOGL.US' },
  // Forex
  { symbol: 'EURUSD', label: 'EUR/USD', name: 'Euro / US Dollar', cls: 'forex', market: 'FX', dp: 5, ref: 1.0865, pyth: 'FX.EUR/USD', eodhd: 'EURUSD.FOREX', ticker: true },
  { symbol: 'GBPUSD', label: 'GBP/USD', name: 'British Pound / US Dollar', cls: 'forex', market: 'FX', dp: 5, ref: 1.2712, pyth: 'FX.GBP/USD', eodhd: 'GBPUSD.FOREX', ticker: true },
  { symbol: 'USDJPY', label: 'USD/JPY', name: 'US Dollar / Japanese Yen', cls: 'forex', market: 'FX', dp: 3, ref: 151.4, pyth: 'FX.USD/JPY', eodhd: 'USDJPY.FOREX', ticker: true },
  { symbol: 'USDKES', label: 'USD/KES', name: 'US Dollar / Kenyan Shilling', cls: 'forex', market: 'FX', dp: 2, ref: 129.2, pyth: 'FX.USD/KES', eodhd: 'USDKES.FOREX', ticker: true },
  { symbol: 'AUDUSD', label: 'AUD/USD', name: 'Australian Dollar / US Dollar', cls: 'forex', market: 'FX', dp: 5, ref: 0.64, pyth: 'FX.AUD/USD', eodhd: 'AUDUSD.FOREX', ticker: true },
  { symbol: 'USDCAD', label: 'USD/CAD', name: 'US Dollar / Canadian Dollar', cls: 'forex', market: 'FX', dp: 5, ref: 1.42, pyth: 'FX.USD/CAD', eodhd: 'USDCAD.FOREX' },
  { symbol: 'USDCHF', label: 'USD/CHF', name: 'US Dollar / Swiss Franc', cls: 'forex', market: 'FX', dp: 5, ref: 0.89, pyth: 'FX.USD/CHF', eodhd: 'USDCHF.FOREX' },
  // Commodities
  { symbol: 'XAUUSD', label: 'GOLD', name: 'Gold Spot', cls: 'commodities', market: 'Metals', dp: 2, ref: 2650, pyth: 'Metal.XAU/USD', eodhd: 'XAUUSD.FOREX', ticker: true },
  { symbol: 'XAGUSD', label: 'SILVER', name: 'Silver Spot', cls: 'commodities', market: 'Metals', dp: 3, ref: 30, pyth: 'Metal.XAG/USD', eodhd: 'XAGUSD.FOREX', ticker: true },
  { symbol: 'WTI', label: 'WTI', name: 'WTI Crude Oil', cls: 'commodities', market: 'Energy', dp: 2, ref: 70, pyth: 'Commodities.Index.WTI1M/USD', eodhd: 'XTIUSD.FOREX', ticker: true },
  { symbol: 'BRENT', label: 'BRENT', name: 'Brent Crude Oil', cls: 'commodities', market: 'Energy', dp: 2, ref: 74.2, pyth: 'Commodities.Index.BRENT/USD', eodhd: 'XBRUSD.FOREX', ticker: true },
  { symbol: 'NATGAS', label: 'NAT GAS', name: 'Natural Gas', cls: 'commodities', market: 'Energy', dp: 3, ref: 3.2, pyth: 'Commodities.Index.NATGAS/USD', eodhd: 'XNGUSD.FOREX', ticker: true },
  // Crypto
  { symbol: 'BTCUSD', label: 'BTC', name: 'Bitcoin', cls: 'crypto', market: 'Crypto', dp: 0, ref: 91000, pyth: 'Crypto.BTC/USD', eodhd: 'BTC-USD.CC', ticker: true },
  { symbol: 'ETHUSD', label: 'ETH', name: 'Ethereum', cls: 'crypto', market: 'Crypto', dp: 1, ref: 3150, pyth: 'Crypto.ETH/USD', eodhd: 'ETH-USD.CC', ticker: true },
  { symbol: 'SOLUSD', label: 'SOL', name: 'Solana', cls: 'crypto', market: 'Crypto', dp: 2, ref: 190, pyth: 'Crypto.SOL/USD', eodhd: 'SOL-USD.CC' },
  { symbol: 'XRPUSD', label: 'XRP', name: 'XRP', cls: 'crypto', market: 'Crypto', dp: 4, ref: 2.3, pyth: 'Crypto.XRP/USD', eodhd: 'XRP-USD.CC' },
];

// Nairobi Securities Exchange: app ticker -> EODHD code (from EODHD's XNAI symbol list, checked 2026-12-14).
export const NSE_EODHD = {
  SCOM: 'SAFARI.XNAI', EQTY: 'EBL.XNAI', KCB: 'KCB.XNAI', EABL: 'EABREW.XNAI', ABSA: 'BBLK.XNAI',
  COOP: 'CBKL.XNAI', NCBA: 'NIC.XNAI', SCBK: 'SCBK.XNAI', SBIC: 'CFC.XNAI', DTK: 'DTB.XNAI',
  BAT: 'BATK.XNAI', KEGN: 'KENGEN.XNAI', KPLC: 'KPLC.XNAI', TOTL: 'TOTAL.XNAI', BAMB: 'BAMBURI.XNAI',
  JUB: 'JUBILEE.XNAI', BRIT: 'BRITAM.XNAI', CTUM: 'CENTUM.XNAI', KQ: 'KAL.XNAI', NMG: 'NMG.XNAI',
  KNRE: 'KENRE.XNAI', CRWN: 'CPKL.XNAI',
};
/** The NSE names shown in the ticker (the exchange is one market among many). */
export const NSE_TICKER = ['SCOM', 'EQTY', 'KCB', 'EABL', 'COOP'];

export const INSTRUMENT_MAP = Object.fromEntries(INSTRUMENTS.map((i) => [i.symbol, i]));

/** When no watchlist or trade history exists: a short global overview. */
export const OVERVIEW_SYMBOLS = ['US500', 'NAS100', 'EURUSD', 'USDJPY', 'XAUUSD', 'BRENT', 'BTCUSD'];

// ---- symbols from Pyth's catalog that are not in the list above ("P:<pyth symbol>") ----

export const PYTH_PREFIX = 'P:';
export const isPythKey = (s) => typeof s === 'string' && s.startsWith(PYTH_PREFIX);

/** Asset class of a Pyth symbol such as "Equity.US.AMD/USD" or "FX.EUR/GBP". */
export function pythClass(pythSymbol) {
  const s = String(pythSymbol);
  if (s.startsWith('Crypto.')) return 'crypto';
  if (s.startsWith('FX.')) return 'forex';
  if (s.startsWith('Metal.') || s.startsWith('Commodities.')) return 'commodities';
  if (s.startsWith('Equity.Index.')) return 'indices';
  if (s.startsWith('Equity.')) return 'stocks';
  return null;
}

/** Short label for a Pyth symbol: "Equity.US.AMD/USD" -> "AMD", "FX.EUR/GBP" -> "EUR/GBP", "Crypto.DOGE/USD" -> "DOGE". */
export function pythLabel(pythSymbol) {
  const s = String(pythSymbol);
  const tail = s.split('.').slice(-1)[0] || s;
  const [base, quote] = tail.split('/');
  const cls = pythClass(s);
  if (cls === 'stocks' || cls === 'crypto' || (cls === 'commodities' && s.startsWith('Commodities.'))) return quote === 'USD' ? base : tail;
  return tail;
}
