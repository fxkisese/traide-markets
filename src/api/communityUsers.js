/** Fictional demo community members (not real people). */
export const COMMUNITY_USERS = [
  { email: 'wanjiru@demo.traide', full_name: 'Wanjiru K.', username: 'wanjiru_swing', style: 'Swing', markets: ['NSE'], winRate: 61, followers: 1840, bio: 'Bank stocks & dividend capture. 8 yrs on the NSE.', color: 'from-emerald-500 to-teal-600', verified: true },
  { email: 'brian@demo.traide', full_name: 'Brian Mwangi', username: 'brian_fx', style: 'Day Trade', markets: ['Forex', 'Indices'], winRate: 54, followers: 3220, bio: 'London session scalper. Supply & demand purist.', color: 'from-blue-500 to-indigo-600', verified: true },
  { email: 'achieng@demo.traide', full_name: 'Achieng O.', username: 'achieng_value', style: 'Position', markets: ['NSE'], winRate: 67, followers: 960, bio: 'Value investor. Patience is a position.', color: 'from-amber-500 to-orange-600' },
  { email: 'kevin@demo.traide', full_name: 'Kevin Kiprop', username: 'kip_crypto', style: 'Intraday', markets: ['Crypto'], winRate: 48, followers: 2110, bio: 'BTC/ETH momentum. Risk 0.5% per trade, always.', color: 'from-purple-500 to-fuchsia-600' },
  { email: 'faith@demo.traide', full_name: 'Faith Njeri', username: 'faith_mindset', style: 'Swing', markets: ['NSE', 'Forex'], winRate: 58, followers: 4100, bio: 'Trading psychology coach. Journal or it didn’t happen.', color: 'from-rose-500 to-pink-600', verified: true },
  { email: 'omar@demo.traide', full_name: 'Omar Hassan', username: 'omar_macro', style: 'Position', markets: ['Commodities', 'Forex'], winRate: 55, followers: 1530, bio: 'Macro, oil & the shilling. Top-down always.', color: 'from-cyan-500 to-sky-600' },
];
export const USER_BY_EMAIL = Object.fromEntries(COMMUNITY_USERS.map((u) => [u.email, u]));
