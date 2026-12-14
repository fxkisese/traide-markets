/**
 * NSE reference universe. Prices and fundamentals are ILLUSTRATIVE reference
 * values used to seed the simulator — not live quotes. Plug a licensed NSE data
 * feed into priceEngine.js for production.
 */
export const NSE_STOCKS = [
  { ticker: 'SCOM', name: 'Safaricom PLC', sector: 'Telecommunication', price: 28.5, shares: 40065e6, pe: 13.2, eps: 2.16, dy: 4.2, roe: 31, de: 0.6, growth: 8, beta: 0.9 },
  { ticker: 'EQTY', name: 'Equity Group Holdings', sector: 'Banking', price: 56.0, shares: 3774e6, pe: 4.1, eps: 13.6, dy: 7.1, roe: 21, de: 0.3, growth: 11, beta: 1.1 },
  { ticker: 'KCB', name: 'KCB Group PLC', sector: 'Banking', price: 54.5, shares: 3213e6, pe: 3.2, eps: 17.0, dy: 5.5, roe: 22, de: 0.4, growth: 14, beta: 1.2 },
  { ticker: 'EABL', name: 'East African Breweries', sector: 'Manufacturing', price: 212.0, shares: 790e6, pe: 14.8, eps: 14.3, dy: 3.6, roe: 34, de: 1.8, growth: 6, beta: 0.8 },
  { ticker: 'ABSA', name: 'Absa Bank Kenya', sector: 'Banking', price: 21.0, shares: 5431e6, pe: 4.5, eps: 4.7, dy: 8.1, roe: 24, de: 0.3, growth: 9, beta: 1.0 },
  { ticker: 'COOP', name: 'Co-operative Bank', sector: 'Banking', price: 22.4, shares: 5867e6, pe: 3.7, eps: 6.0, dy: 6.7, roe: 19, de: 0.3, growth: 7, beta: 0.9 },
  { ticker: 'NCBA', name: 'NCBA Group PLC', sector: 'Banking', price: 76.0, shares: 1648e6, pe: 5.4, eps: 14.1, dy: 7.2, roe: 18, de: 0.3, growth: 6, beta: 1.0 },
  { ticker: 'SCBK', name: 'Standard Chartered Kenya', sector: 'Banking', price: 290.0, shares: 378e6, pe: 6.3, eps: 46.0, dy: 10.3, roe: 27, de: 0.2, growth: 5, beta: 0.7 },
  { ticker: 'SBIC', name: 'Stanbic Holdings', sector: 'Banking', price: 186.0, shares: 395e6, pe: 5.1, eps: 36.4, dy: 9.6, roe: 20, de: 0.3, growth: 6, beta: 0.8 },
  { ticker: 'DTK', name: 'Diamond Trust Bank', sector: 'Banking', price: 98.0, shares: 280e6, pe: 3.5, eps: 28.0, dy: 6.1, roe: 10, de: 0.3, growth: 5, beta: 0.9 },
  { ticker: 'BAT', name: 'BAT Kenya', sector: 'Manufacturing', price: 440.0, shares: 100e6, pe: 8.6, eps: 51.0, dy: 11.4, roe: 41, de: 0.4, growth: -2, beta: 0.6 },
  { ticker: 'KEGN', name: 'KenGen PLC', sector: 'Energy & Petroleum', price: 9.2, shares: 6595e6, pe: 7.9, eps: 1.17, dy: 7.6, roe: 4, de: 0.9, growth: 4, beta: 1.3 },
  { ticker: 'KPLC', name: 'Kenya Power & Lighting', sector: 'Energy & Petroleum', price: 13.4, shares: 1951e6, pe: 1.6, eps: 8.3, dy: 5.2, roe: 21, de: 1.4, growth: 12, beta: 1.6 },
  { ticker: 'TOTL', name: 'TotalEnergies Kenya', sector: 'Energy & Petroleum', price: 24.0, shares: 176e6, pe: 6.0, eps: 4.0, dy: 7.9, roe: 7, de: 0.3, growth: 2, beta: 0.8 },
  { ticker: 'BAMB', name: 'Bamburi Cement', sector: 'Construction', price: 58.0, shares: 363e6, pe: 21.0, eps: 2.76, dy: 1.3, roe: 3, de: 0.1, growth: 1, beta: 0.9 },
  { ticker: 'JUB', name: 'Jubilee Holdings', sector: 'Insurance', price: 245.0, shares: 72e6, pe: 3.6, eps: 68.0, dy: 5.3, roe: 9, de: 0.1, growth: 7, beta: 0.7 },
  { ticker: 'BRIT', name: 'Britam Holdings', sector: 'Insurance', price: 8.6, shares: 2523e6, pe: 6.2, eps: 1.39, dy: 0.0, roe: 9, de: 0.3, growth: 10, beta: 1.2 },
  { ticker: 'CTUM', name: 'Centum Investment', sector: 'Investment', price: 14.6, shares: 665e6, pe: 4.4, eps: 3.3, dy: 4.1, roe: 5, de: 0.4, growth: 3, beta: 1.1 },
  { ticker: 'KQ', name: 'Kenya Airways', sector: 'Commercial & Services', price: 4.3, shares: 5682e6, pe: null, eps: -0.6, dy: 0.0, roe: -40, de: 6.0, growth: 15, beta: 1.8 },
  { ticker: 'NMG', name: 'Nation Media Group', sector: 'Commercial & Services', price: 15.8, shares: 207e6, pe: 18.0, eps: 0.88, dy: 0.0, roe: 3, de: 0.0, growth: -4, beta: 1.0 },
  { ticker: 'KNRE', name: 'Kenya Reinsurance', sector: 'Insurance', price: 1.9, shares: 5600e6, pe: 2.4, eps: 0.79, dy: 7.9, roe: 9, de: 0.0, growth: 6, beta: 1.1 },
  { ticker: 'CRWN', name: 'Crown Paints Kenya', sector: 'Construction', price: 36.0, shares: 142e6, pe: 9.0, eps: 4.0, dy: 2.8, roe: 14, de: 0.5, growth: 5, beta: 0.9 },
];

export const STOCK_MAP = Object.fromEntries(NSE_STOCKS.map((s) => [s.ticker, s]));

export const SECTORS = [...new Set(NSE_STOCKS.map((s) => s.sector))];

export const SECTOR_COLORS = {
  Banking: '#3b82f6',
  Telecommunication: '#10b981',
  Manufacturing: '#f59e0b',
  'Energy & Petroleum': '#ef4444',
  Insurance: '#a855f7',
  Construction: '#64748b',
  Investment: '#06b6d4',
  'Commercial & Services': '#ec4899',
};

/** Global symbols for the generic (non-NSE) trading journal and cross-asset panels. */
export const GLOBAL_SYMBOLS = [
  { ticker: 'USDKES', name: 'US Dollar / Kenyan Shilling', asset: 'forex', price: 129.2, dp: 2, vol: 0.0006 },
  { ticker: 'EURUSD', name: 'Euro / US Dollar', asset: 'forex', price: 1.0865, dp: 5, vol: 0.0009 },
  { ticker: 'GBPUSD', name: 'British Pound / US Dollar', asset: 'forex', price: 1.2712, dp: 5, vol: 0.001 },
  { ticker: 'USDJPY', name: 'US Dollar / Japanese Yen', asset: 'forex', price: 151.4, dp: 3, vol: 0.001 },
  { ticker: 'XAUUSD', name: 'Gold Spot', asset: 'commodities', price: 2650, dp: 2, vol: 0.0016 },
  { ticker: 'BRENT', name: 'Brent Crude', asset: 'commodities', price: 74.2, dp: 2, vol: 0.002 },
  { ticker: 'US500', name: 'S&P 500 Index', asset: 'indices', price: 5940, dp: 1, vol: 0.0012 },
  { ticker: 'NAS100', name: 'Nasdaq 100 Index', asset: 'indices', price: 20750, dp: 1, vol: 0.0016 },
  { ticker: 'BTCUSD', name: 'Bitcoin', asset: 'crypto', price: 91000, dp: 0, vol: 0.004 },
  { ticker: 'ETHUSD', name: 'Ethereum', asset: 'crypto', price: 3150, dp: 1, vol: 0.005 },
  { ticker: 'VIX', name: 'Volatility Index', asset: 'indices', price: 15.8, dp: 2, vol: 0.012 },
];
export const GLOBAL_MAP = Object.fromEntries(GLOBAL_SYMBOLS.map((s) => [s.ticker, s]));

export const NSE_INDICES = [
  { ticker: 'NASI', name: 'NSE All Share Index', base: 128.4 },
  { ticker: 'NSE20', name: 'NSE 20 Share Index', base: 2210 },
  { ticker: 'NSE25', name: 'NSE 25 Share Index', base: 3580 },
];

/**
 * Estimated all-in transaction cost for an NSE equity trade (brokerage + statutory levies).
 * Actual rates vary by broker — users can override this in Profile.
 */
export const DEFAULT_FEE_RATE = 0.0185;
export const estimateFees = (value, rate = DEFAULT_FEE_RATE) => Math.round(value * rate * 100) / 100;

/** NSE trading session (East Africa Time, UTC+3): Mon–Fri 09:00–15:00. */
export function marketStatus(now = new Date()) {
  const eat = new Date(now.getTime() + (now.getTimezoneOffset() + 180) * 60000);
  const day = eat.getDay();
  const mins = eat.getHours() * 60 + eat.getMinutes();
  const open = 9 * 60;
  const close = 15 * 60;
  const weekday = day >= 1 && day <= 5;
  let state = 'closed';
  if (weekday && mins >= open && mins < close) state = 'open';
  else if (weekday && mins >= open - 30 && mins < open) state = 'pre';
  const label = { open: 'Market open', pre: 'Pre-open', closed: 'Market closed' }[state];
  let countdown = '';
  if (state === 'open') {
    const left = close - mins;
    countdown = `closes in ${Math.floor(left / 60)}h ${left % 60}m`;
  } else if (state === 'pre') countdown = `opens in ${open - mins}m`;
  else countdown = 'reopens 09:00 EAT';
  return { state, label, countdown, eat };
}

export const EAT_TIME = (d = new Date()) =>
  d.toLocaleTimeString('en-GB', { timeZone: 'Africa/Nairobi', hour: '2-digit', minute: '2-digit', second: '2-digit' });
