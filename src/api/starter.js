/**
 * Starter content for the server-backed app. The old browser-only demo got these from its
 * sample data; real accounts start empty, so parts of the app had nothing to work with.
 * Runs once per sign-in and only creates what is missing.
 */
import { base44 } from './base44Client';
import { generateHistory, hasRealHistory, priceStore } from '../components/market/priceEngine';
import { detectZones } from '../lib/indicators';

const E = base44.entities;
const isEmpty = async (name) => (await E[name].list('-created_date', 1)).length === 0;
const done = new Set();

export async function ensureStarterData(user) {
  if (!user?.email || done.has(user.email)) return;
  done.add(user.email);
  const tasks = [
    // Trading University saves XP and streaks on this profile.
    async () => { if (await isEmpty('LearningProfile')) await E.LearningProfile.create({ market: 'NSE', region: 'Kenya', goal: 'Learn the basics and build a trading routine', difficulty: 'beginner', streak: 0, total_xp: 0 }); },
    // Trading OS needs a layout to show and save.
    async () => { if (await isEmpty('DashboardLayout')) await E.DashboardLayout.create({ user_email: user.email, name: 'Default', panels: ['pnl', 'equity', 'watchlist', 'movers', 'signals', 'compliance'], is_default: true }); },
  ];
  if (user.role === 'admin') {
    tasks.push(
      // Shared content everyone sees; only admins may create it.
      async () => {
        if (!(await isEmpty('SocialRoom'))) return;
        await E.SocialRoom.bulkCreate([
          { name: 'NSE Banks Desk', description: 'Earnings, dividends and valuation across Kenyan lenders.', type: 'strategy', members_count: 0 },
          { name: 'Supply & Demand Lab', description: 'Zone marking, entries, and live chart reviews.', type: 'strategy', members_count: 0 },
          { name: 'Mindset Clinic', description: 'Tilt, FOMO, discipline: the trading mental game.', type: 'psychology', members_count: 0 },
          { name: 'Weekly Trade Reviews', description: 'Post your week, get structured feedback.', type: 'review', members_count: 0 },
          { name: 'Kenya Macro', description: 'CBK, the shilling, T-bills and Eurobonds.', type: 'general', members_count: 0 },
        ]);
      },
      async () => {
        if (!(await isEmpty('ResearchSource'))) return;
        await E.ResearchSource.bulkCreate([
          { title: 'Nairobi Securities Exchange: market data & listed companies', url: 'https://www.nse.co.ke', publisher: 'NSE', topic: 'market structure', credibility: 'primary' },
          { title: 'Capital Markets Authority: investor education & licensed intermediaries', url: 'https://www.cma.or.ke', publisher: 'CMA Kenya', topic: 'regulation', credibility: 'primary' },
          { title: 'Central Bank of Kenya: monetary policy & exchange rates', url: 'https://www.centralbank.go.ke', publisher: 'CBK', topic: 'macro', credibility: 'primary' },
          { title: 'Kenya National Bureau of Statistics: inflation & GDP', url: 'https://www.knbs.or.ke', publisher: 'KNBS', topic: 'macro', credibility: 'primary' },
          { title: 'Investopedia: technical analysis fundamentals', url: 'https://www.investopedia.com/technical-analysis-4689657', publisher: 'Investopedia', topic: 'technical analysis', credibility: 'secondary' },
        ]);
      },
      // The Strategy Engine scans only the strategies configured here.
      async () => {
        if (!(await isEmpty('StrategyConfig'))) return;
        await E.StrategyConfig.bulkCreate([
          { name: 'NSE Demand Bounce', enabled: true, symbols: ['SCOM', 'EQTY', 'KCB', 'COOP', 'ABSA'], risk_percent: 1, max_positions: 3, params: { rsi_max: 40, atr_stop: 1.5, rr: 2.5 } },
          { name: 'Dividend Drift', enabled: false, symbols: ['SCBK', 'BAT', 'SBIC', 'NCBA'], risk_percent: 0.75, max_positions: 2, params: { days_before_bc: 21 } },
        ]);
      },
      async () => {
        if (!(await isEmpty('SupplyDemandZone'))) return;
        await priceStore.start(); // zones must come from real prices, never simulated ones
        const zones = ['SCOM', 'EQTY', 'KCB', 'EABL'].filter(hasRealHistory).flatMap((t) => detectZones(generateHistory(t).slice(-90)).slice(-2).map((z) => ({ symbol: t, ...z, timeframe: 'D1', status: 'fresh', source: 'auto' })));
        if (zones.length) await E.SupplyDemandZone.bulkCreate(zones);
      },
    );
  }
  const results = await Promise.allSettled(tasks.map((t) => t()));
  results.filter((r) => r.status === 'rejected').forEach((r) => console.warn('[starter]', r.reason));
  if (results.some((r) => r.status === 'rejected')) done.delete(user.email);
}
