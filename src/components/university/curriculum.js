/** Built-in curriculum. Educational content. Verify regulatory specifics with CMA/NSE. */
export const TRACKS = [
  { id: 'nse', title: 'NSE Foundations', color: 'emerald', desc: 'How the Nairobi Securities Exchange works, from CDS account to settlement.' },
  { id: 'risk', title: 'Risk Management', color: 'rose', desc: 'Position sizing, stops, drawdown, and surviving long enough to win.' },
  { id: 'ta', title: 'Technical Analysis', color: 'blue', desc: 'Trend, structure, indicators, and reading price action.' },
  { id: 'sd', title: 'Supply & Demand', color: 'amber', desc: 'Institutional zones, fresh levels, and precision entries.' },
  { id: 'fund', title: 'Fundamentals', color: 'cyan', desc: 'Valuing Kenyan companies: earnings, dividends, banks, and macro.' },
  { id: 'psy', title: 'Trading Psychology', color: 'purple', desc: 'FOMO, tilt, discipline, and building a process mindset.' },
];

export const LESSONS = [
  // ---------------- NSE ----------------
  { id: 'nse-1', track: 'nse', title: 'How the NSE works', minutes: 8, xp: 150, level: 'Beginner',
    sections: [
      { h: 'The exchange', body: 'The Nairobi Securities Exchange (NSE) is Kenya\'s principal market for equities, bonds and derivatives. Listed companies are grouped into sectors such as Banking, Telecommunication, Manufacturing, Energy & Petroleum, and Insurance. Regular equity trading runs Monday to Friday, 09:00 to 15:00 East Africa Time.' },
      { h: 'Who regulates it', body: 'The Capital Markets Authority (CMA) licenses and supervises market intermediaries: stockbrokers, investment banks, fund managers. Always confirm a broker is CMA-licensed before you send money.' },
      { h: 'Indices you\'ll see', body: 'NASI (NSE All Share Index) tracks all listed shares weighted by market cap, so large companies like Safaricom move it most. The NSE 20 and NSE 25 track baskets of large, liquid blue chips. Watch NASI for overall market direction.' },
    ],
    quiz: [
      { q: 'What are regular NSE equity trading hours?', options: ['08:00–17:00 EAT', '09:00–15:00 EAT', '10:00–16:00 EAT', '24 hours'], answer: 1, explanation: 'Continuous trading runs 09:00–15:00 East Africa Time, Monday to Friday.' },
      { q: 'Which index is weighted by market capitalisation across all listed shares?', options: ['NSE 20', 'NSE 25', 'NASI', 'FTSE NSE 15'], answer: 2, explanation: 'NASI includes all listed shares, weighted by market cap.' },
    ] },
  { id: 'nse-2', track: 'nse', title: 'CDS accounts, brokers & settlement', minutes: 7, xp: 150, level: 'Beginner',
    sections: [
      { h: 'The CDS account', body: 'Shares on the NSE are held electronically in a Central Depository System (CDS) account. You open it through a licensed broker or investment bank, typically with your ID or passport and KRA PIN. Many brokers now offer mobile onboarding.' },
      { h: 'Placing orders', body: 'You send buy or sell orders through your broker\'s app or dealer. A limit order specifies the maximum you will pay (or minimum you will accept). On less liquid counters, limit orders protect you from paying far above the last traded price.' },
      { h: 'Settlement', body: 'Equity trades settle T+3: cash and shares change hands three business days after the trade date. Plan around this when you need liquidity.' },
    ],
    quiz: [
      { q: 'How long after the trade do NSE equity trades settle?', options: ['Same day', 'T+1', 'T+3', 'T+7'], answer: 2, explanation: 'Equity settlement is three business days after the trade (T+3).' },
      { q: 'Why use limit orders on illiquid stocks?', options: ['They are cheaper', 'They cap the price you pay', 'They execute faster', 'They avoid levies'], answer: 1, explanation: 'Limit orders control your price when the order book is thin.' },
    ] },
  { id: 'nse-3', track: 'nse', title: 'Costs, dividends & taxes', minutes: 9, xp: 150, level: 'Beginner',
    sections: [
      { h: 'Transaction costs', body: 'Each buy and each sell carries a brokerage commission plus statutory levies (exchange, regulator, depository and investor compensation). All-in, expect roughly 1.5–2% per side depending on your broker. That means a round trip costs about 3–4%. Small, frequent trades rarely survive these costs.' },
      { h: 'Dividends & book closure', body: 'To receive a dividend you must be on the share register by the book closure date. Prices often rise into book closure and drop after the ex-date, roughly by the dividend amount.' },
      { h: 'Withholding tax', body: 'Dividends are paid net of withholding tax. Use net yield, not headline yield, when comparing a stock with T-bills or money market funds.' },
    ],
    quiz: [
      { q: 'Approximately what does a round trip (buy + sell) cost on the NSE?', options: ['0.1%', 'About 3–4%', '10%', 'Nothing'], answer: 1, explanation: 'About 1.5–2% per side, so a round trip is roughly 3–4%.' },
      { q: 'What must you be on the register by to receive a dividend?', options: ['AGM date', 'Payment date', 'Book closure date', 'Year end'], answer: 2, explanation: 'Book closure determines who qualifies for the dividend.' },
    ] },
  { id: 'nse-4', track: 'nse', title: 'Reading the NSE sectors', minutes: 8, xp: 175, level: 'Intermediate',
    sections: [
      { h: 'Banks', body: 'Kenyan banks (EQTY, KCB, COOP, ABSA, NCBA, SCBK) often trade at low P/E multiples with high dividend yields. Key drivers include interest rates, government borrowing, credit quality (NPLs) and regional subsidiaries.' },
      { h: 'Telecoms', body: 'Safaricom dominates NASI by weight. Its mobile money business and expansion into new markets drive sentiment for the whole exchange.' },
      { h: 'Energy & manufacturing', body: 'KenGen and KPLC respond to regulation, tariffs and FX debt. EABL and BAT are consumer staples sensitive to excise taxes and volumes.' },
    ],
    quiz: [{ q: 'Which stock has the largest weight in NASI?', options: ['KCB', 'EABL', 'Safaricom', 'KenGen'], answer: 2, explanation: 'Safaricom\'s market capitalisation dwarfs other listings.' }] },

  // ---------------- RISK ----------------
  { id: 'risk-1', track: 'risk', title: 'The 1–2% rule', minutes: 6, xp: 150, level: 'Beginner',
    sections: [
      { h: 'Why it matters', body: 'If you risk 10% per trade, five losses in a row (which will happen) cost you about 41% of your account, and you then need a 70% gain to recover. At 1% risk, the same streak costs under 5%.' },
      { h: 'The formula', body: 'Position size = (Account × Risk %) ÷ (Entry − Stop). With KES 200,000 and 1% risk (KES 2,000), buying at 50 with a stop at 46 gives 2,000 ÷ 4 = 500 shares.' },
    ],
    quiz: [{ q: 'Account KES 100,000, risk 2%, entry 40, stop 38. How many shares?', options: ['500', '1,000', '2,000', '50'], answer: 1, explanation: 'Risk = 2,000. Distance = 2. 2,000 ÷ 2 = 1,000 shares.' }] },
  { id: 'risk-2', track: 'risk', title: 'Stops that make sense', minutes: 7, xp: 150, level: 'Beginner',
    sections: [
      { h: 'Structure, not money', body: 'Place your stop where your idea is proven wrong: below a swing low, beyond a zone, or a multiple of ATR. Never place it based on how much you are willing to lose. Size the position to fit the stop instead.' },
      { h: 'ATR stops', body: 'Average True Range measures typical daily movement. A stop 1.5–2× ATR away avoids being shaken out by normal noise.' },
    ],
    quiz: [{ q: 'What should determine stop placement?', options: ['A round number', 'How much you can afford', 'Where the trade idea is invalidated', 'Your last loss'], answer: 2, explanation: 'Stops belong at the invalidation point. Adjust size, not the stop.' }] },
  { id: 'risk-3', track: 'risk', title: 'Expectancy & the R-multiple', minutes: 8, xp: 175, level: 'Intermediate',
    sections: [
      { h: 'Thinking in R', body: '1R is the amount you risk. A trade that makes twice your risk is +2R. Measuring in R makes performance comparable across position sizes.' },
      { h: 'Expectancy', body: 'Expectancy = (Win% × Avg win) − (Loss% × Avg loss). A 40% win rate with 2.5R winners and 1R losers gives 0.4×2.5 − 0.6×1 = +0.4R per trade, which is profitable despite losing most trades.' },
    ],
    quiz: [{ q: '50% win rate, avg win 2R, avg loss 1R. Expectancy?', options: ['0R', '+0.5R', '+1R', '−0.5R'], answer: 1, explanation: '0.5×2 − 0.5×1 = +0.5R per trade.' }] },

  // ---------------- TA ----------------
  { id: 'ta-1', track: 'ta', title: 'Trend & market structure', minutes: 8, xp: 150, level: 'Beginner',
    sections: [
      { h: 'Higher highs, higher lows', body: 'An uptrend prints higher highs and higher lows. A downtrend prints lower lows and lower highs. A break of the most recent higher low is the first warning that an uptrend is failing.' },
      { h: 'Moving averages', body: 'The 50- and 200-day averages define the intermediate and long-term trend. Price above both, with the 50 above the 200, is a healthy uptrend.' },
    ],
    quiz: [{ q: 'What signals an uptrend may be failing?', options: ['A new high', 'A break of the last higher low', 'Rising volume', 'RSI at 55'], answer: 1, explanation: 'Losing the last higher low breaks bullish structure.' }] },
  { id: 'ta-2', track: 'ta', title: 'RSI & momentum', minutes: 7, xp: 150, level: 'Beginner',
    sections: [
      { h: 'Reading RSI', body: 'RSI oscillates between 0 and 100. Above 70 is overbought and below 30 is oversold. In strong trends, RSI can stay overbought for weeks, so use it for timing, not as a standalone signal.' },
      { h: 'Divergence', body: 'When price makes a new high but RSI makes a lower high, momentum is fading. Divergence is a warning, not a trigger.' },
    ],
    quiz: [{ q: 'RSI at 78 in a strong uptrend means…', options: ['Sell immediately', 'Momentum is strong; be careful chasing', 'The trend has ended', 'Nothing'], answer: 1, explanation: 'Overbought shows strength. Avoid chasing, but don\'t short blindly.' }] },
  { id: 'ta-3', track: 'ta', title: 'Volume confirms', minutes: 6, xp: 150, level: 'Intermediate',
    sections: [
      { h: 'Breakouts need volume', body: 'A breakout on rising volume shows real demand. Breakouts on thin volume, which are common on NSE mid-caps, often fail.' },
      { h: 'Liquidity on the NSE', body: 'Many counters trade only small value daily. Check average turnover before sizing: you must be able to exit.' },
    ],
    quiz: [{ q: 'A breakout on very low volume is…', options: ['Highly reliable', 'Suspect and prone to failure', 'A guaranteed rally', 'Irrelevant'], answer: 1, explanation: 'Without volume, breakouts lack conviction.' }] },

  // ---------------- SD ----------------
  { id: 'sd-1', track: 'sd', title: 'What is a zone?', minutes: 8, xp: 175, level: 'Intermediate',
    sections: [
      { h: 'Imbalance', body: 'Demand zones form where price left a base aggressively upward, a sign of unfilled buy orders. Supply zones are the mirror image. The stronger the departure, the stronger the zone.' },
      { h: 'Proximal & distal', body: 'The proximal line is the zone edge nearest current price (your entry). The distal line is the far edge, and your stop goes just beyond it.' },
    ],
    quiz: [{ q: 'Where is the stop placed in a demand zone trade?', options: ['At the proximal line', 'Just beyond the distal line', 'At a round number', 'No stop needed'], answer: 1, explanation: 'Beyond the distal line, where the zone is invalidated.' }] },
  { id: 'sd-2', track: 'sd', title: 'Grading zone quality', minutes: 7, xp: 175, level: 'Intermediate',
    sections: [
      { h: 'Freshness', body: 'Untested zones are best. Each retest consumes the resting orders.' },
      { h: 'Time & departure', body: 'Less time spent in the base and a stronger, larger departure candle both mean higher quality. Higher-timeframe alignment adds probability.' },
    ],
    quiz: [{ q: 'Which zone is highest quality?', options: ['Tested 4 times', 'Fresh, strong departure, HTF aligned', 'Long base, weak departure', 'Against the trend'], answer: 1, explanation: 'Freshness, departure strength and HTF alignment are the key grades.' }] },

  // ---------------- FUND ----------------
  { id: 'fund-1', track: 'fund', title: 'P/E, EPS & dividend yield', minutes: 8, xp: 150, level: 'Beginner',
    sections: [
      { h: 'P/E ratio', body: 'Price ÷ Earnings per share. A P/E of 5 means you pay 5 shillings for every shilling of annual profit. Compare against sector peers, not the whole market.' },
      { h: 'Dividend yield', body: 'Annual dividend ÷ price. A high yield is attractive, but check the payout ratio and earnings trend. A yield can be high because the price collapsed.' },
    ],
    quiz: [{ q: 'A stock at KES 50 with EPS of KES 10 has a P/E of…', options: ['0.2', '5', '10', '500'], answer: 1, explanation: '50 ÷ 10 = 5.' }] },
  { id: 'fund-2', track: 'fund', title: 'Valuing Kenyan banks', minutes: 9, xp: 175, level: 'Intermediate',
    sections: [
      { h: 'Key metrics', body: 'Return on equity (ROE), price-to-book (P/B), non-performing loan ratio, cost-to-income, and dividend cover. A bank earning 20% ROE trading below book value may be undervalued, unless asset quality is deteriorating.' },
      { h: 'Macro links', body: 'Central Bank rate decisions and government borrowing affect lending margins and how banks deploy deposits.' },
    ],
    quiz: [{ q: 'High ROE + P/B below 1 might indicate…', options: ['Overvaluation', 'Potential undervaluation (check asset quality)', 'Bankruptcy', 'Nothing'], answer: 1, explanation: 'Strong returns at a discount to book is a classic value signal, subject to credit quality.' }] },

  // ---------------- PSY ----------------
  { id: 'psy-1', track: 'psy', title: 'FOMO and how to beat it', minutes: 6, xp: 150, level: 'Beginner',
    sections: [
      { h: 'What FOMO does', body: 'Fear of missing out pushes you to buy after a big move, usually near short-term tops, with no plan for the stop.' },
      { h: 'Countermeasures', body: 'Use a 10-minute rule before any unplanned entry. Only trade setups written down before the session. Remember that there is always another trade.' },
    ],
    quiz: [{ q: 'A good FOMO countermeasure is…', options: ['Increase size', 'A mandatory waiting period before unplanned entries', 'Follow the group chat', 'Trade more often'], answer: 1, explanation: 'Delay breaks the emotional impulse.' }] },
  { id: 'psy-2', track: 'psy', title: 'Tilt & revenge trading', minutes: 7, xp: 150, level: 'Intermediate',
    sections: [
      { h: 'Recognising tilt', body: 'Signs include increasing size after a loss, abandoning your checklist, a racing heart, and the urge to "win it back".' },
      { h: 'Recovery protocol', body: 'Hard stop after two consecutive losses or hitting your daily limit. Step away, journal the emotion, and return the next session at half size.' },
    ],
    quiz: [{ q: 'After hitting your daily loss limit you should…', options: ['Double size to recover', 'Stop trading for the day', 'Switch markets', 'Remove your stop'], answer: 1, explanation: 'Daily limits only work if you honour them.' }] },
];

export const LESSON_MAP = Object.fromEntries(LESSONS.map((l) => [l.id, l]));

export const PLAYBOOKS = [
  { id: 'pb-1', name: 'NSE Dividend Run-up', market: 'NSE', timeframe: 'Daily', winRate: '~58%', rr: '1.8R', color: 'emerald',
    rules: ['Identify book closure date 3–5 weeks out', 'Yield ≥ 6% and earnings cover ≥ 1.5×', 'Enter on a pullback to 20-day average', 'Exit before or on the ex-date', 'Stop: close below 50-day average'] },
  { id: 'pb-2', name: 'Bank Mean Reversion', market: 'NSE', timeframe: 'Daily', winRate: '~55%', rr: '2.2R', color: 'blue',
    rules: ['Large-cap bank in long-term uptrend', 'RSI(14) below 35', 'Price at or near a fresh demand zone', 'Enter on first green close', 'Target prior swing high; stop below zone'] },
  { id: 'pb-3', name: 'London Sweep Reversal', market: 'Forex', timeframe: 'M15', winRate: '~48%', rr: '2.8R', color: 'purple',
    rules: ['Mark Asian session high/low', 'Wait for London to sweep one side', 'Enter on reclaim of the range', 'Stop beyond sweep wick', 'Target opposite side of Asian range'] },
  { id: 'pb-4', name: 'Breakout Retest', market: 'Any', timeframe: 'H4/D1', winRate: '~52%', rr: '2.5R', color: 'amber',
    rules: ['Clear multi-week range', 'Breakout candle on above-average volume', 'Wait for retest of broken level', 'Enter on rejection candle', 'Stop back inside range'] },
];
