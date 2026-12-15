import { generateHistory } from '../components/market/priceEngine';
import { NSE_STOCKS, GLOBAL_MAP, estimateFees } from '../components/nse/nseData';
import { mulberry32, daysAgoISO } from '../lib/utils';
import { detectZones } from '../lib/indicators';
import { COMMUNITY_USERS } from './communityUsers';

const iso = (daysAgo, h = 10) => new Date(Date.now() - daysAgo * 864e5 + h * 36e5).toISOString();

/** Random id that works in every browser context (randomUUID needs HTTPS) and in Node. */
function newId() {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  const b = c.getRandomValues(new Uint8Array(16));
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

/**
 * Demo data for one user, as { EntityName: [rows] } in a safe insertion order.
 * Every row has its own id, so rows that point at each other (trade -> account, comment -> post)
 * stay linked wherever they are saved. created_by is the demo user unless a row says otherwise
 * (community posts belong to the fictional COMMUNITY_USERS).
 * Used by the browser-only demo (seed.js), "Reset to demo data" and "npm run seed".
 */
export function buildDemoData({ userEmail }) {
  const data = {};
  const add = (name, rows) => {
    const out = rows.map((r) => ({ id: newId(), created_by: userEmail, ...r }));
    (data[name] ||= []).push(...out);
    return out;
  };
  const rnd = mulberry32(20261118);
  const r = (a, b) => a + rnd() * (b - a);
  const ri = (a, b) => Math.floor(r(a, b + 1));
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const user = { email: userEmail };

  // ---- NSE trades ---------------------------------------------------------
  const liquid = NSE_STOCKS.slice(0, 13);
  const emotions = ['confident', 'calm', 'calm', 'uncertain', 'fomo', 'fearful', 'confident'];
  const theses = {
    calm: 'Pulled back to the 50-day average on falling volume. Bank sector strength intact and the dividend yield gives a cushion.',
    confident: 'Breakout above a three-week range on rising volume. Earnings beat expectations last quarter. Stop below range low.',
    uncertain: 'Looks cheap on P/E but the trend is unclear. Small starter position to watch.',
    fomo: 'Stock up 6% this week and everyone in the group is buying.',
    fearful: 'Sold early because of the market dip, worried about further losses.',
  };
  const nseTrades = [];
  for (let i = 0; i < 30; i++) {
    const s = pick(liquid);
    const hist = generateHistory(s.ticker);
    const entryIdx = hist.length - 1 - ri(6, 150);
    const entry = hist[entryIdx];
    const emo = pick(emotions);
    const price = Number((entry.close * r(0.995, 1.005)).toFixed(2));
    const qty = Math.round(r(200, 3000) / (s.price > 100 ? 10 : 1) / 10) * 10 || 100;
    const value = Number((qty * price).toFixed(2));
    const closed = i < 23;
    let exit = null, pnl = null;
    if (closed) {
      const hold = ri(3, Math.min(30, hist.length - 1 - entryIdx));
      const bias = emo === 'fomo' || emo === 'fearful' ? -0.03 : emo === 'calm' || emo === 'confident' ? 0.025 : 0;
      exit = Number((hist[entryIdx + hold].close * (1 + bias + r(-0.02, 0.02))).toFixed(2));
      pnl = Number(((exit - price) * qty - estimateFees(value) - estimateFees(exit * qty)).toFixed(2));
    }
    nseTrades.push({
      ticker: s.ticker, company_name: s.name, action: 'buy', quantity: qty, price_kes: price,
      total_value_kes: value, brokerage_fee_kes: estimateFees(value), executed_via: pick(['ziidi_trader', 'ziidi_trader', 'broker_app', 'broker_desk']),
      trade_date: entry.date, reasoning: theses[emo], emotion_tag: emo,
      lesson_learned: closed && pnl < 0 ? pick(['Wait for the close above resistance before entering.', 'Do not trade on group chat hype.', 'Respect the stop I set before entry.']) : closed ? 'Patience paid. Let the setup come to me.' : '',
      status: closed ? 'closed' : 'open', exit_price_kes: exit, pnl_kes: pnl,
      created_date: new Date(entry.date + 'T10:30:00').toISOString(),
    });
  }
  add('NSETrade', nseTrades);

  add('NSEWatchlist', [
    { ticker: 'SCOM', company_name: 'Safaricom PLC', alert_price_kes: 26.5, notes: 'Add on a pullback toward support.' },
    { ticker: 'EABL', company_name: 'East African Breweries', alert_price_kes: 200, notes: 'Watching the margin recovery.' },
    { ticker: 'SCBK', company_name: 'Standard Chartered Kenya', alert_price_kes: 280, notes: 'Dividend play ahead of book closure.' },
    { ticker: 'KEGN', company_name: 'KenGen PLC', alert_price_kes: 8.5, notes: 'Energy turnaround thesis.' },
    { ticker: 'BAT', company_name: 'BAT Kenya', alert_price_kes: 420, notes: 'High yield, watch the volume trend.' },
  ]);

  // ---- Accounts & generic trades ------------------------------------------
  const accounts = add('Account', [
    { name: 'Prop Challenge 100K', type: 'Demo', size: 100000, demo_type: '2phase', current_phase: '2', is_funded: false, profit_target_phase1: 8, profit_target_phase2: 5, max_drawdown_percent: 10, daily_drawdown_percent: 5, trailing_drawdown: false, status: 'Active', highest_balance: 108900 },
    { name: 'Live USD Account', type: 'Live', size: 5000, demo_type: 'standard', status: 'Active', max_drawdown_percent: 20, daily_drawdown_percent: 4, highest_balance: 5800 },
    { name: 'Paper Lab', type: 'Paper', size: 25000, demo_type: 'standard', status: 'Active', max_drawdown_percent: 15, daily_drawdown_percent: 5, highest_balance: 25000 },
  ]);

  const setups = ['Demand Zone Bounce', 'Supply Rejection', 'Breakout Retest', 'Liquidity Sweep', 'Trend Continuation', 'Range Fade'];
  const sessions = ['London', 'New York', 'London/NY Overlap', 'Asian'];
  const gEmos = ['calm', 'confident', 'focused', 'anxious', 'fomo', 'revenge', 'calm'];
  const syms = ['EURUSD', 'GBPUSD', 'XAUUSD', 'US500', 'NAS100', 'BTCUSD', 'USDJPY'];
  const trades = [];
  for (let i = 0; i < 64; i++) {
    const sym = pick(syms);
    const g = GLOBAL_MAP[sym];
    const hist = generateHistory(sym);
    const dAgo = ri(1, 88);
    const c = hist[hist.length - 1 - Math.min(dAgo, hist.length - 2)];
    const dir = rnd() > 0.45 ? 'Long' : 'Short';
    const setup = pick(setups);
    const emo = pick(gEmos);
    const session = pick(sessions);
    const edge = (setup === 'Demand Zone Bounce' || setup === 'Breakout Retest' ? 0.18 : setup === 'Range Fade' ? -0.15 : 0) + (emo === 'revenge' || emo === 'fomo' ? -0.25 : 0) + (session === 'London' ? 0.08 : session === 'Asian' ? -0.1 : 0);
    const win = rnd() < 0.5 + edge;
    const riskAmt = r(200, 900);
    const rr = win ? r(1.2, 3.4) : -r(0.6, 1.05);
    const pnl = Math.round(riskAmt * rr);
    const entry = c.close;
    const stopDist = entry * g.vol * r(3, 8);
    const isOpen = i >= 61;
    trades.push({
      account_id: accounts[i % 3 === 2 ? 1 : 0].id,
      symbol: sym, asset_type: g.asset, direction: dir, status: isOpen ? 'open' : 'closed',
      trade_type: pick(['Day Trade', 'Intraday', 'Scalp', 'Position']),
      entry_price: Number(entry.toFixed(g.dp)),
      exit_price: isOpen ? null : Number((entry + (dir === 'Long' ? 1 : -1) * stopDist * rr).toFixed(g.dp)),
      quantity: Number(r(0.5, 3).toFixed(2)),
      stop_loss: Number((entry - (dir === 'Long' ? 1 : -1) * stopDist).toFixed(g.dp)),
      take_profit: Number((entry + (dir === 'Long' ? 1 : -1) * stopDist * 2.5).toFixed(g.dp)),
      pnl: isOpen ? null : pnl, unrealized_pnl: isOpen ? Math.round(r(-300, 500)) : null,
      setup_type: setup, timeframe: pick(['M15', 'H1', 'H4', 'M5']), session,
      reason_for_entry: `${setup} on ${sym}. HTF bias ${dir === 'Long' ? 'bullish' : 'bearish'}, entry on LTF confirmation.`,
      entry_date: iso(dAgo, ri(7, 17)), exit_date: isOpen ? null : iso(dAgo - r(0, 0.4), ri(12, 20)),
      notes: '', mistakes: !win && rnd() > 0.5 ? pick(['Moved stop', 'Early entry', 'Oversized', 'Ignored HTF']) : '',
      emotions: emo, tags: [setup.split(' ')[0].toLowerCase()],
      rr_ratio: Number(Math.abs(rr).toFixed(2)), trade_quality: win ? pick(['A+', 'A', 'B']) : pick(['B', 'C', 'D']),
      checklist_completed: rnd() > 0.3,
      created_date: iso(dAgo, 12),
    });
  }
  add('Trade', trades);

  // ---- Checklist, emotions, notes ----------------------------------------
  add('ChecklistItem', [
    ['Higher-timeframe trend identified', 'supply_demand'],
    ['Price is at a fresh supply/demand zone', 'supply_demand'],
    ['Entry trigger confirmed on lower timeframe', 'timing'],
    ['Stop placed beyond the zone, not at a round number', 'risk_management'],
    ['Risk is ≤ my max risk per trade', 'risk_management'],
    ['Reward-to-risk is at least 2:1', 'risk_management'],
    ['No high-impact news in the next 30 minutes', 'timing'],
    ['I am calm, not chasing or revenging a loss', 'psychology'],
    ['I have not hit my daily loss limit', 'psychology'],
    ['Trade thesis written in the journal', 'general'],
  ].map(([label, category], order) => ({ label, category, order, is_active: true })));

  const pre = ['calm', 'focused', 'anxious', 'excited', 'fomo', 'confident', 'tired', 'calm'];
  add('EmotionLog', Array.from({ length: 36 }, (_, i) => {
    const p = pick(pre);
    return {
      date: daysAgoISO(i * 2 + ri(0, 1)), pre_trade_emotion: p, during_trade_emotion: pick(['steady', 'anxious', 'greedy', 'patient', 'fearful']),
      post_trade_emotion: pick(['satisfied', 'frustrated', 'relieved', 'regretful', 'neutral']),
      intensity: p === 'fomo' || p === 'anxious' ? ri(6, 9) : ri(2, 6),
      notes: p === 'fomo' ? 'Saw a big green candle and jumped in.' : 'Followed the plan.',
      triggers: p === 'fomo' ? ['social media', 'missed move'] : p === 'anxious' ? ['previous loss'] : [],
      physical_symptoms: p === 'anxious' ? ['tight chest'] : [],
    };
  }));

  add('Note', [
    { title: 'NSE settlement & CDS basics', content: 'Equity trades settle T+3. Every investor needs a CDS account opened through a licensed broker. Use limit orders on illiquid counters.', tags: ['nse', 'basics'], type: 'text', rating: 4.8, rating_count: 12, reference_count: 9, keywords: ['cds', 'settlement'] },
    { title: 'Supply & demand zone rules', content: '1. Fresh zones only (untested).\n2. Strong departure candle.\n3. Time at level: less is better.\n4. Higher-timeframe alignment.\n5. Stop beyond the distal line.', tags: ['strategy', 'supply-demand'], type: 'text', rating: 4.6, rating_count: 20, reference_count: 14, keywords: ['zones', 'entries'] },
    { title: 'Bank sector valuation checklist', content: 'P/B vs ROE, NPL ratio trend, cost-to-income, loan-to-deposit, dividend cover, regional subsidiary contribution.', tags: ['nse', 'banking', 'fundamentals'], type: 'text', rating: 4.4, rating_count: 7, reference_count: 5 },
    { title: 'My tilt protocol', content: 'Two losses → 30-min walk. Three losses → done for the day. Never increase size to “win it back”.', tags: ['psychology'], type: 'text', rating: 5, rating_count: 3, reference_count: 11 },
    { title: 'Dividend calendar strategy', content: 'Track book closure dates. Price often runs up 2–4 weeks before. Consider exiting before the ex-date gap if the yield is already priced in.', tags: ['nse', 'dividends'], type: 'text', rating: 4.2, rating_count: 6, reference_count: 4 },
    { title: 'London session playbook', content: 'Mark Asian range. Wait for a sweep of one side in the first hour of London. Enter on the return into range with the stop beyond the sweep.', tags: ['forex', 'playbook'], type: 'text', rating: 4.7, rating_count: 15, reference_count: 8 },
  ]);

  // ---- Learning ------------------------------------------------------------
  add('LearningProfile', [{ market: 'NSE', region: 'Kenya', goal: 'Build a dividend portfolio and learn swing trading', difficulty: 'intermediate', streak: 6, total_xp: 1450 }]);
  add('LearningProgress', ['nse-1', 'nse-2', 'nse-3', 'risk-1', 'risk-2', 'psy-1', 'ta-1'].map((id) => ({ lesson_id: id, track: id.split('-')[0], status: 'completed', xp: 150, quiz_score: ri(70, 100) })));

  // ---- Community -----------------------------------------------------------
  const posts = [
    [0, 'trade_idea', 'EQTY sitting right on the 50-day average with a 7%+ yield. Building a position in tranches. Stop below 52. #NSE #banks', { ticker: 'EQTY', direction: 'buy', entry: 56, stop: 52, target: 64 }],
    [1, 'trade_execution', 'Took the London sweep on GBPUSD this morning. Asian low swept, entry on the reclaim, 2.8R banked. Process > outcome. #forex #supplydemand', { ticker: 'GBPUSD', direction: 'buy', entry: 1.2690, stop: 1.2671, target: 1.2745 }],
    [4, 'normal', 'Reminder: the market will be open tomorrow. You do not need to force a trade today. Protect your mental capital the same way you protect your account. #psychology', null],
    [2, 'trade_review', 'Closed my BAT position after 4 months. +18% including dividends. Lesson: high-yield names reward patience, but watch volume as the business transitions. #NSE #dividends', { ticker: 'BAT', direction: 'buy', entry: 380, exit: 448 }],
    [5, 'normal', 'Oil easing is quietly bullish for Kenya. A lower import bill means less pressure on the shilling. Watching TOTL and KQ for second-order effects. #macro', null],
    [3, 'trade_idea', 'BTC holding the weekly demand zone. Looking for a reclaim of the prior high before adding. Risking 0.5%. #crypto', { ticker: 'BTCUSD', direction: 'buy', entry: 89500, stop: 86000, target: 98000 }],
    [0, 'normal', 'Who else is tracking SCBK book closure? Last year the run-up started ~3 weeks before. #NSE #dividends', null],
    [4, 'trade_review', 'My journal showed 71% of my losing trades were tagged FOMO. Added a 10-minute rule. Three weeks in, my win rate is up 14 points. Journal everything. #psychology #journal', null],
  ];
  const createdPosts = add('SocialPost', posts.map(([u, type, content, trade_data], i) => ({
    user_email: COMMUNITY_USERS[u].email, created_by: COMMUNITY_USERS[u].email, content, type, trade_data,
    hashtags: (content.match(/#\w+/g) || []).map((h) => h.slice(1).toLowerCase()),
    likes_count: ri(8, 240), reposts_count: ri(0, 40), comments_count: ri(1, 30), bookmarks_count: ri(0, 50), views_count: ri(300, 9000),
    ai_labels: type === 'trade_idea' ? ['actionable', 'risk-defined'] : type === 'trade_review' ? ['educational'] : [],
    created_date: iso(i * 0.4 + 0.05, 0),
  })));
  add('SocialComment', [
    { post_id: createdPosts[0].id, user_email: COMMUNITY_USERS[2].email, created_by: COMMUNITY_USERS[2].email, content: 'Agree. P/E is still compelling vs regional peers.', likes_count: 12 },
    { post_id: createdPosts[0].id, user_email: COMMUNITY_USERS[5].email, created_by: COMMUNITY_USERS[5].email, content: 'Watch CBK next meeting. Rate cuts could compress NIMs.', likes_count: 8 },
    { post_id: createdPosts[7].id, user_email: COMMUNITY_USERS[1].email, created_by: COMMUNITY_USERS[1].email, content: 'The 10-minute rule changed my trading too. Underrated.', likes_count: 21, is_pinned: true },
  ]);
  add('SocialRoom', [
    { name: 'NSE Banks Desk', description: 'Earnings, dividends and valuation across Kenyan lenders.', type: 'strategy', creator_email: COMMUNITY_USERS[0].email, created_by: COMMUNITY_USERS[0].email, members_count: 842 },
    { name: 'Supply & Demand Lab', description: 'Zone marking, entries, and live chart reviews.', type: 'strategy', creator_email: COMMUNITY_USERS[1].email, created_by: COMMUNITY_USERS[1].email, members_count: 1290 },
    { name: 'Mindset Clinic', description: 'Tilt, FOMO, discipline: the trading mental game.', type: 'psychology', creator_email: COMMUNITY_USERS[4].email, created_by: COMMUNITY_USERS[4].email, members_count: 2015 },
    { name: 'Weekly Trade Reviews', description: 'Post your week, get structured feedback.', type: 'review', creator_email: COMMUNITY_USERS[4].email, created_by: COMMUNITY_USERS[4].email, members_count: 610 },
    { name: 'Kenya Macro', description: 'CBK, the shilling, T-bills and Eurobonds.', type: 'general', creator_email: COMMUNITY_USERS[5].email, created_by: COMMUNITY_USERS[5].email, members_count: 455 },
  ]);
  add('Report', [
    { reporter_email: COMMUNITY_USERS[2].email, created_by: COMMUNITY_USERS[2].email, post_id: createdPosts[5].id, reason: 'misleading', details: 'Presents a target as guaranteed.', status: 'pending' },
    { reporter_email: COMMUNITY_USERS[0].email, created_by: COMMUNITY_USERS[0].email, post_id: createdPosts[4].id, reason: 'spam', details: 'Repeated cross-posting.', status: 'pending' },
  ]);
  add('SocialNotification', [
    { user_email: user.email, type: 'like', actor_email: COMMUNITY_USERS[0].email, content: 'liked your EQTY trade review', read: false, created_date: iso(0.02, 0) },
    { user_email: user.email, type: 'follow', actor_email: COMMUNITY_USERS[4].email, content: 'started following you', read: false, created_date: iso(0.1, 0) },
    { user_email: user.email, type: 'ai_insight', actor_email: 'coach@traide', content: 'Your FOMO-tagged trades lost 3× more than calm ones this month.', read: false, created_date: iso(0.3, 0) },
    { user_email: user.email, type: 'comment', actor_email: COMMUNITY_USERS[1].email, content: 'commented: "Clean execution on that retest."', read: true, created_date: iso(1.2, 0) },
  ]);
  add('Follow', [0, 4].map((i) => ({ follower_email: user.email, following_email: COMMUNITY_USERS[i].email })));
  add('ResearchSource', [
    { title: 'Nairobi Securities Exchange: market data & listed companies', url: 'https://www.nse.co.ke', publisher: 'NSE', topic: 'market structure', credibility: 'primary' },
    { title: 'Capital Markets Authority: investor education & licensed intermediaries', url: 'https://www.cma.or.ke', publisher: 'CMA Kenya', topic: 'regulation', credibility: 'primary' },
    { title: 'Central Bank of Kenya: monetary policy & exchange rates', url: 'https://www.centralbank.go.ke', publisher: 'CBK', topic: 'macro', credibility: 'primary' },
    { title: 'Kenya National Bureau of Statistics: inflation & GDP', url: 'https://www.knbs.or.ke', publisher: 'KNBS', topic: 'macro', credibility: 'primary' },
    { title: 'Investopedia: technical analysis fundamentals', url: 'https://www.investopedia.com/technical-analysis-4689657', publisher: 'Investopedia', topic: 'technical analysis', credibility: 'secondary' },
  ]);
  add('Alert', [
    { user_email: user.email, alert_type: 'price_change', symbol: 'SCOM', condition: 'below', threshold: 27, is_active: true, notification_type: 'in_app' },
    { user_email: user.email, alert_type: 'vix_level', symbol: 'VIX', condition: 'above', threshold: 20, is_active: true, notification_type: 'in_app' },
    { user_email: user.email, alert_type: 'ai_prediction', symbol: 'EQTY', condition: 'bullish', confidence_min: 70, is_active: false, notification_type: 'push' },
  ]);

  // ---- Strategy engine (admin) --------------------------------------------
  const zones = ['SCOM', 'EQTY', 'KCB', 'EABL'].flatMap((t) => detectZones(generateHistory(t).slice(-90)).slice(-2).map((z) => ({ symbol: t, ...z, timeframe: 'D1', status: 'fresh', source: 'auto' })));
  add('SupplyDemandZone', zones);
  add('StrategyConfig', [
    { name: 'NSE Demand Bounce', enabled: true, symbols: ['SCOM', 'EQTY', 'KCB', 'COOP', 'ABSA'], risk_percent: 1, max_positions: 3, params: { rsi_max: 40, atr_stop: 1.5, rr: 2.5 } },
    { name: 'Dividend Drift', enabled: false, symbols: ['SCBK', 'BAT', 'SBIC', 'NCBA'], risk_percent: 0.75, max_positions: 2, params: { days_before_bc: 21 } },
  ]);
  const runs = add('BotRun', [
    { status: 'completed', started_at: iso(3, 9), ended_at: iso(3, 15), mode: 'paper', summary: '4 signals, 2 orders filled, +KES 3,420' },
    { status: 'completed', started_at: iso(2, 9), ended_at: iso(2, 15), mode: 'paper', summary: '2 signals, 1 order filled, −KES 860' },
    { status: 'running', started_at: iso(0, 9), mode: 'paper', summary: 'Scanning 5 symbols' },
  ]);
  add('BotOrder', [
    { run_id: runs[0].id, symbol: 'EQTY', side: 'buy', quantity: 500, price: 54.8, status: 'filled', filled_at: iso(3, 10) },
    { run_id: runs[0].id, symbol: 'KCB', side: 'buy', quantity: 400, price: 53.2, status: 'filled', filled_at: iso(3, 11) },
    { run_id: runs[1].id, symbol: 'COOP', side: 'buy', quantity: 1000, price: 22.1, status: 'filled', filled_at: iso(2, 10) },
    { run_id: runs[2].id, symbol: 'SCOM', side: 'buy', quantity: 2000, price: 28.1, status: 'pending' },
  ]);
  add('BotPosition', [
    { symbol: 'EQTY', side: 'long', quantity: 500, entry_price: 54.8, current_price: 56, unrealized_pnl: 600, status: 'open' },
    { symbol: 'KCB', side: 'long', quantity: 400, entry_price: 53.2, current_price: 54.5, unrealized_pnl: 520, status: 'open' },
  ]);
  add('BotAuditLog', [
    ['run_started', 'info', 'Paper session started'], ['scan', 'info', 'Scanned 5 symbols, 1 candidate'], ['signal', 'info', 'SCOM demand bounce, RSI 38, confidence 71%'],
    ['risk_check', 'info', 'Position size 2,000 sh within 1% risk budget'], ['order_submitted', 'info', 'BUY 2,000 SCOM @ 28.10 (limit)'], ['risk_check', 'warn', 'Daily exposure at 62% of cap'],
  ].map(([action, level, msg], i) => ({ run_id: runs[2].id, action, level, payload: { message: msg }, timestamp: iso(0, 9 + i * 0.4) })));
  add('DashboardLayout', [{ user_email: user.email, name: 'Default', panels: ['pnl', 'equity', 'watchlist', 'movers', 'signals', 'compliance'], is_default: true }]);

  return data;
}
