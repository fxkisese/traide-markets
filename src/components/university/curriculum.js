/** Built-in curriculum. Educational content. Verify regulatory specifics with CMA/NSE. */
export const TRACKS = [
  { id: 'nse', title: 'NSE Foundations', color: 'emerald', desc: 'How the Nairobi Securities Exchange works, from CDS account to settlement.' },
  { id: 'risk', title: 'Risk Management', color: 'rose', desc: 'Position sizing, stops, drawdown, and surviving long enough to win.' },
  { id: 'ta', title: 'Technical Analysis', color: 'blue', desc: 'Trend, structure, indicators, and reading price action.' },
  { id: 'sd', title: 'Supply & Demand', color: 'amber', desc: 'Institutional zones, fresh levels, and precision entries.' },
  { id: 'fund', title: 'Fundamentals', color: 'cyan', desc: 'Valuing Kenyan companies: earnings, dividends, banks, and macro.' },
  { id: 'psy', title: 'Trading Psychology', color: 'purple', desc: 'FOMO, tilt, discipline, and building a process mindset.' },
  { id: 'fx', title: 'Forex Foundations', color: 'blue', desc: 'Currency pairs, pips, lot sizes, leverage and margin: the maths behind every forex trade.' },
  // Beginner path: these two come first (negative sort_order) without renumbering the tracks above.
  { id: 'mkt', title: 'Markets 101', color: 'cyan', sort_order: -20, desc: 'Start here: who you trade against, bid and ask, order types, sessions in Kenyan time, and what you can trade.' },
  { id: 'safe', title: 'Stay Safe', color: 'rose', sort_order: -10, desc: 'Check a broker is CMA-licensed and spot the scams that target Kenyan traders.' },
];

const FX_COURSE_VIDEO = 'https://youtu.be/Xb4KWuHmHBQ';
const FX_COURSE_SOURCES = [{ title: 'Forex Trading For Beginners (Full Course)', url: FX_COURSE_VIDEO, kind: 'youtube' }];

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

  // ---------------- FX ----------------
  // From the "Forex Trading For Beginners (Full Course)" crash course: pairs, pips, lots, pip value, leverage.
  { id: 'fx-1', sources: FX_COURSE_SOURCES, track: 'fx', title: 'Currency pairs & pips', minutes: 8, xp: 150, level: 'Beginner',
    summary: 'How to read a currency pair, the majors, and how to count pips on normal and yen pairs.',
    sections: [
      { h: 'The forex market', blocks: [
        { type: 'text', text: 'Forex (foreign exchange) is the **largest financial market in the world**. The Bank for International Settlements\' 2025 survey put average turnover at about **$9.5 trillion a day**.\n\nYou never buy a currency on its own. You trade one currency **against another**, as a **currency pair**. The price of a pair is the exchange rate between the two.' },
        { type: 'video', url: FX_COURSE_VIDEO, caption: 'Forex Trading For Beginners (Full Course): pairs, pips, lots and leverage. This track is built from it.' },
        { type: 'text', text: '- The first currency is the **base currency**. It is always worth exactly 1.\n- The second is the **quote currency**: how much of it you need to buy one unit of the base.' },
        { type: 'example', title: 'Reading EUR/USD at 1.0878', rows: [['Base currency', 'EUR (1 euro)'], ['Quote currency', 'USD'], ['Price', '1.0878']], result: 'It costs 1.0878 US dollars to buy 1 euro' },
        { type: 'text', text: '**Buying** a pair means buying the base and selling the quote: you profit if the base strengthens and the price rises. **Selling** a pair profits when the price falls.' },
      ] },
      { h: 'The major pairs', blocks: [
        { type: 'text', text: 'The majors are the most traded pairs. Every one of them includes the US dollar:\n\n- **EUR/USD**: Euro vs US Dollar\n- **GBP/USD**: British Pound vs US Dollar\n- **USD/JPY**: US Dollar vs Japanese Yen\n- **AUD/USD**: Australian Dollar vs US Dollar\n- **USD/CHF**: US Dollar vs Swiss Franc\n\nUSD/CAD and NZD/USD are usually counted as majors too.' },
        { type: 'example', title: 'Reading USD/JPY at 110.90', rows: [['Base currency', 'USD (1 dollar)'], ['Quote currency', 'JPY'], ['Price', '110.90']], result: '1 US dollar buys 110.90 Japanese yen' },
        { type: 'callout', tone: 'tip', title: 'Check where the USD sits', text: 'In EUR/USD the dollar is the quote currency; in USD/JPY it is the base. That position changes how pips turn into dollars, which you will use in the next lesson.' },
      ] },
      { h: 'What is a pip?', blocks: [
        { type: 'text', text: 'A **pip** is the standard unit for measuring how far a price moved.\n\n- **Most pairs:** 1 pip = the **4th decimal place** (0.0001).\n- **JPY pairs:** 1 pip = the **2nd decimal place** (0.01).\n\nTo count pips: price difference ÷ pip size.' },
        { type: 'example', title: 'EUR/USD (non-JPY pair)', rows: [['From', '1.0787'], ['To', '1.0786'], ['Difference', '0.0001'], ['Pip size', '0.0001']], result: '1 pip decrease' },
        { type: 'example', title: 'USD/JPY (JPY pair)', rows: [['From', '110.90'], ['To', '110.96'], ['Difference', '0.06'], ['Pip size', '0.01']], result: '6 pip increase' },
        { type: 'callout', tone: 'mistake', title: 'Pipettes are not pips', text: 'Most brokers show a 5th decimal (3rd on yen pairs). That digit is a **fractional pip** (a pipette), worth one tenth of a pip. EUR/USD moving from 1.08785 to 1.08795 is 1 pip, not 10.' },
        { type: 'takeaways', items: ['A pair shows how much quote currency buys 1 unit of base currency.', 'Buy a pair if you expect the base to strengthen; sell if you expect it to weaken.', 'Non-JPY pairs: 1 pip = 0.0001. JPY pairs: 1 pip = 0.01.', 'Ignore the 5th decimal when counting pips; it is a tenth of a pip.'] },
      ] },
    ],
    quiz: [
      { q: 'In GBP/USD, which is the base currency?', options: ['GBP', 'USD', 'Both equally', 'Whichever is stronger'], answer: 0, explanation: 'The first currency in a pair is always the base currency, valued at 1.' },
      { q: 'EUR/USD is quoted at 1.0878. What does that mean?', options: ['1 US dollar buys 1.0878 euros', 'It costs 1.0878 US dollars to buy 1 euro', 'The euro rose 1.0878% today', 'The spread is 1.0878 pips'], answer: 1, explanation: 'The price is how much of the quote currency (USD) buys one unit of the base (EUR).' },
      { q: 'USD/JPY moves from 110.90 to 110.96. How many pips is that?', options: ['0.06 pips', '60 pips', '6 pips', '600 pips'], answer: 2, explanation: 'On JPY pairs a pip is 0.01, so 0.06 ÷ 0.01 = 6 pips.' },
      { q: 'GBP/USD rises from 1.2650 to 1.2710. How many pips?', options: ['6 pips', '60 pips', '600 pips', '0.6 pips'], answer: 1, explanation: '1.2710 − 1.2650 = 0.0060, and 0.0060 ÷ 0.0001 = 60 pips.' },
      { q: 'For which pair is one pip equal to 0.01?', options: ['EUR/USD', 'GBP/USD', 'AUD/USD', 'USD/JPY'], answer: 3, explanation: 'Yen pairs are quoted to two decimals, so their pip is the 2nd decimal place.' },
      { q: 'You buy EUR/USD. When do you make money?', options: ['When the euro strengthens against the dollar', 'When the dollar strengthens against the euro', 'Whenever the market is volatile', 'Only if you hold overnight'], answer: 0, explanation: 'Buying a pair means buying the base (EUR). If the euro gains, the price rises and the trade profits.' },
    ] },
  { id: 'fx-2', sources: FX_COURSE_SOURCES, track: 'fx', title: 'Lot sizes & pip value', minutes: 8, xp: 150, level: 'Beginner',
    summary: 'Standard, mini, micro and nano lots, what each pip is worth, and how to turn pips into profit or loss.',
    sections: [
      { h: 'Lot sizes', blocks: [
        { type: 'text', text: 'Forex positions are measured in **lots**: set amounts of the base currency. The lot size decides how much each pip is worth, and so how much you make or lose.' },
        { type: 'example', title: 'Lots on USD-quoted pairs (EUR/USD, GBP/USD, AUD/USD)', rows: [['Standard lot · 100,000 units', '$10 per pip'], ['Mini lot · 10,000 units', '$1 per pip'], ['Micro lot · 1,000 units', '$0.10 per pip'], ['Nano lot · 100 units (rarely used)', '$0.01 per pip']], result: 'Pip value scales in step with the lot size' },
        { type: 'callout', tone: 'tip', title: 'Watch it worked through', text: 'The [course video](https://youtu.be/Xb4KWuHmHBQ) covers lot sizes and pip value straight after the pip section.' },
        { type: 'callout', tone: 'tip', title: 'Lots do not have to be round', text: 'Platforms accept sizes like 0.37 lots (37,000 units, about $3.70 a pip). The course instructor sizes each trade from their risk, not from a fixed standard, mini or micro lot.' },
      ] },
      { h: 'From pips to money', blocks: [
        { type: 'text', text: '**Profit or loss = pips moved × value per pip × number of lots.**' },
        { type: 'example', title: '1 standard lot, EUR/USD, +100 pips', rows: [['Value per pip', '$10'], ['Pips', '100'], ['Lots', '1']], result: '$1,000 profit' },
        { type: 'example', title: '2 mini lots, EUR/USD, +100 pips', rows: [['Value per pip', '$1'], ['Pips', '100'], ['Lots', '2']], result: '$200 profit' },
        { type: 'example', title: '1 micro lot, EUR/USD, +100 pips', rows: [['Value per pip', '$0.10'], ['Pips', '100'], ['Lots', '1']], result: '$10 profit' },
        { type: 'text', text: 'The same 100-pip move is worth $10 or $1,000 depending only on size. The market does not care how big you trade; your account does.' },
      ] },
      { h: 'Where the $10 comes from', blocks: [
        { type: 'text', text: 'Pip value = pip size × units, and the answer is in the **quote currency**.\n\n- EUR/USD: 0.0001 × 100,000 = **$10**. The quote is USD, so no conversion is needed.\n- USD/JPY: 0.01 × 100,000 = **¥1,000**. Convert to dollars by dividing by the price.' },
        { type: 'example', title: '1 standard lot of USD/JPY at 150.00', rows: [['Pip value in yen', '0.01 × 100,000 = ¥1,000'], ['Convert to USD', '¥1,000 ÷ 150.00']], result: 'about $6.67 per pip' },
        { type: 'callout', tone: 'warning', title: '"$10 a pip" is not universal', text: 'It is exact only when the USD is the quote currency. For USD/JPY, USD/CHF, crosses like EUR/GBP, or a non-USD account, the pip value changes with the exchange rate. Let your platform\'s calculator do the conversion.' },
        { type: 'callout', tone: 'kenya', title: 'Trading from a KES account', text: 'Your pip value is converted into shillings. At an illustrative KES 130 per dollar, a mini lot of EUR/USD ($1 a pip) is worth about KES 130 per pip. Use your broker\'s live rate.' },
        { type: 'takeaways', items: ['Standard 100,000 · mini 10,000 · micro 1,000 · nano 100 units.', 'On USD-quoted pairs: $10, $1, $0.10 and $0.01 per pip.', 'P/L = pips × pip value × lots.', 'Pip value is in the quote currency; convert it when the USD is not the quote.'] },
      ] },
    ],
    quiz: [
      { q: 'How many units of the base currency is one mini lot?', options: ['1,000', '10,000', '100,000', '100'], answer: 1, explanation: 'Standard 100,000, mini 10,000, micro 1,000, nano 100.' },
      { q: 'Roughly what is one pip worth on 1 standard lot of EUR/USD?', options: ['$0.10', '$1', '$10', '$100'], answer: 2, explanation: '0.0001 × 100,000 units = $10 per pip.' },
      { q: 'You buy 2 mini lots of EUR/USD and it rises 100 pips. Your profit?', options: ['$20', '$200', '$2,000', '$100'], answer: 1, explanation: '$1 per pip × 100 pips × 2 lots = $200.' },
      { q: 'You hold 3 micro lots of GBP/USD and your 50-pip stop is hit. Your loss?', options: ['$1.50', '$150', '$50', '$15'], answer: 3, explanation: '$0.10 per pip × 50 pips × 3 lots = $15.' },
      { q: 'You trade 0.5 lots of EUR/USD and it moves 40 pips in your favour. Your profit?', options: ['$200', '$20', '$400', '$2,000'], answer: 0, explanation: '0.5 standard lots = $5 per pip. $5 × 40 = $200.' },
      { q: 'Why is 1 standard lot of USD/JPY not worth exactly $10 a pip?', options: ['Yen pairs have no pips', 'Brokers charge more on yen pairs', 'The pip value is ¥1,000 and must be converted to dollars at the current rate', 'Standard lots are smaller on yen pairs'], answer: 2, explanation: '0.01 × 100,000 = ¥1,000. At 150 yen per dollar that is about $6.67.' },
    ] },
  { id: 'fx-3', sources: FX_COURSE_SOURCES, track: 'fx', title: 'Leverage, margin & risk per trade', minutes: 10, xp: 175, level: 'Beginner',
    summary: 'How leverage multiplies gains and losses, why over-leveraging blows accounts, and how to size from risk.',
    sections: [
      { h: 'What leverage does', blocks: [
        { type: 'text', text: '**Leverage** lets you control a large position with a small amount of your own money. It magnifies **both** gains and losses.\n\nThe course explains it with a house purchase:' },
        { type: 'callout', tone: 'tip', title: 'Watch it worked through', text: 'Leverage is the final part of the [course video](https://youtu.be/Xb4KWuHmHBQ), including the margin call example used below.' },
        { type: 'example', title: 'Buying a $100,000 property with $20,000 down', rows: [['Your money', '$20,000'], ['Position controlled', '$100,000'], ['Leverage', '5:1'], ['Price +50%', '+$50,000 (2.5× your deposit)'], ['Price −50%', '−$50,000 (more than your deposit)']], result: 'Leverage is a double-edged sword' },
      ] },
      { h: 'Leverage ratios & margin', blocks: [
        { type: 'text', text: 'Forex leverage is written as a ratio such as **1:10, 1:20, 1:50 or 1:100**. The money the broker sets aside from your account to open a position is called **margin**.\n\nMargin = position value ÷ leverage.' },
        { type: 'example', title: 'Buying power of a $1,000 account', rows: [['1:10', '$10,000'], ['1:20', '$20,000'], ['1:50', '$50,000'], ['1:100', '$100,000']], result: 'Account size × leverage = maximum position' },
        { type: 'example', title: 'Margin for 1 micro lot at 1:50', rows: [['Position', '1,000 units'], ['Leverage', '1:50']], result: 'about $20 of margin (a little more when the base currency is worth more than $1)' },
      ] },
      { h: 'How over-leveraging blows accounts', blocks: [
        { type: 'text', text: 'Leverage itself does not decide your risk: **the position size you choose with it does.** Compare two ways of trading the same $1,000 account:' },
        { type: 'example', title: '1 micro lot, no real leverage', rows: [['Pip value', '$0.10'], ['Pips to lose $1,000', '$1,000 ÷ $0.10']], result: 'about 10,000 pips of room' },
        { type: 'example', title: '5 mini lots (50,000 units) using 1:50', rows: [['Pip value', '$5'], ['Pips to lose $1,000', '$1,000 ÷ $5']], result: 'about 200 pips, and a margin call comes sooner' },
        { type: 'callout', tone: 'warning', title: 'Margin call', text: 'When losses eat your free margin, the broker warns you and then **closes your positions automatically**. In the course example that happened after roughly 160–170 pips, well before the full 200.' },
        { type: 'callout', tone: 'mistake', title: 'Maxing out leverage', text: 'Many beginners lose their accounts quickly by opening the biggest position the broker allows and risking too much on one trade.' },
      ] },
      { h: 'Size from risk, not from leverage', blocks: [
        { type: 'text', text: '1. **Always use a stop-loss** when trading with leverage.\n2. Risk only **1–2% of your account** per trade.\n3. Work out the pip value you need: **(account × risk %) ÷ stop distance in pips**.\n4. Convert that pip value into lots.' },
        { type: 'example', title: '$1,000 account, 1% risk, 100-pip stop on EUR/USD', rows: [['Risk amount', '1% × $1,000 = $10'], ['Pip value needed', '$10 ÷ 100 pips = $0.10 a pip'], ['Position', '1 micro lot (1,000 units)'], ['Margin at 1:50', 'about $20']], result: 'If the stop is hit you lose $10, not your account' },
        { type: 'text', text: 'Used this way, leverage is not for one big trade. It keeps each position\'s margin small, so you can hold **several small, properly sized trades** at once without tying up or overexposing your account.' },
        { type: 'callout', tone: 'tip', title: 'Let a tool do the maths', text: 'TradingView\'s long and short position tools (used in the course) and most broker calculators take your account size, risk % and stop, and give you the position size.' },
        { type: 'callout', tone: 'kenya', title: 'Pick a regulated broker', text: 'In Kenya, online forex brokers are licensed by the Capital Markets Authority (CMA). Check a broker is on the CMA list before you deposit.' },
        { type: 'apply', text: 'Practise sizing positions from risk % and stop distance.', drill: 'position-sizing' },
        { type: 'takeaways', items: ['Leverage magnifies both profits and losses.', 'Margin = position value ÷ leverage.', 'Over-leveraging shrinks how many pips your account can survive.', 'Always use a stop and risk 1–2% per trade.', 'Pip value needed = (account × risk %) ÷ stop pips.'] },
      ] },
    ],
    quiz: [
      { q: 'What does leverage do to your trading results?', options: ['It only increases profits', 'It magnifies both profits and losses', 'It reduces your risk', 'It removes the need for a stop-loss'], answer: 1, explanation: 'Leverage enlarges your position, so every pip, good or bad, is worth more.' },
      { q: 'You put $20,000 down on a $100,000 house. What leverage are you using?', options: ['2:1', '20:1', '5:1', '10:1'], answer: 2, explanation: '$100,000 ÷ $20,000 = 5, so 5:1.' },
      { q: 'A $1,000 account has 1:50 leverage. What is the largest position it can control?', options: ['$50,000', '$5,000', '$1,050', '$500,000'], answer: 0, explanation: '$1,000 × 50 = $50,000 of buying power.' },
      { q: 'A $1,000 account holds 50,000 units of EUR/USD ($5 a pip). About how many pips against it would wipe it out?', options: ['2,000', '200', '20', '10,000'], answer: 1, explanation: '$1,000 ÷ $5 = 200 pips, and a margin call would close it earlier.' },
      { q: '$2,000 account, 1% risk, 40-pip stop on EUR/USD. What position size?', options: ['0.5 lots', '5 lots', '0.02 lots', '0.05 lots (5 micro lots)'], answer: 3, explanation: 'Risk $20 ÷ 40 pips = $0.50 a pip = 5 micro lots (0.05 lots).' },
      { q: '$5,000 account, 2% risk, 25-pip stop on GBP/USD. What position size?', options: ['0.4 lots (4 mini lots)', '4 lots', '0.04 lots', '1 lot'], answer: 0, explanation: 'Risk $100 ÷ 25 pips = $4 a pip = 4 mini lots (0.4 lots).' },
      { q: 'What should decide how big your position is?', options: ['The maximum leverage your broker offers', 'How confident you feel', 'Your risk % and the distance to your stop', 'How much you lost on the last trade'], answer: 2, explanation: 'Size comes from risk and the stop. Leverage only sets the ceiling.' },
      { q: 'What happens at a margin call?', options: ['The broker adds money to your account', 'Your leverage is doubled', 'Your stop-loss is removed', 'The broker warns you and can close your positions as losses eat your margin'], answer: 3, explanation: 'When free margin runs out, the broker closes positions to stop your balance going negative.' },
    ] },
  { id: 'fx-4', sources: FX_COURSE_SOURCES, track: 'fx', title: 'Forex Foundations recap', minutes: 6, xp: 150, level: 'Beginner',
    summary: 'A one-page review of pairs, pips, lots, pip value and leverage, with a 10-question review quiz.',
    sections: [
      { h: 'The big picture', blocks: [
        { type: 'text', text: 'Everything in this track on one map. Each branch builds on the one before: you need pips to value a lot, and lot value to size a trade safely.' },
        { type: 'mindmap', title: 'Forex Foundations', caption: 'Summary of the Forex Trading For Beginners (Full Course) video, as taught in lessons 1 to 3.', branches: [
          { title: 'Forex & currency pairs', items: ['The largest financial market: about **$9.5 trillion a day** (BIS, 2025)', 'You trade one currency **against another**, as a pair', '**Base** currency first (always worth 1), **quote** currency second', 'EUR/USD at 1.0878: **$1.0878 buys €1**', 'Majors: EUR/USD, GBP/USD, USD/JPY, AUD/USD, USD/CHF'] },
          { title: 'Pips', items: ['The standard unit for measuring a price move', 'Most pairs: **4th decimal** (0.0001)', 'JPY pairs: **2nd decimal** (0.01)', 'A 5th decimal is a fractional pip, a tenth of a pip', 'EUR/USD 1.0787 → 1.0797 = **10 pips**; USD/JPY 110.90 → 110.96 = **6 pips**'] },
          { title: 'Lot sizes & pip value', items: ['Standard 100,000 · mini 10,000 · micro 1,000 · nano 100 units', '**$10 · $1 · $0.10 · $0.01** a pip on USD-quoted pairs', '**P/L = pips × pip value × lots**', '100 pips on 1 standard lot of EUR/USD = $1,000', 'Pip value changes when the USD is not the quote currency'] },
          { title: 'Leverage', items: ['Control a large position with a small **margin**', '$20,000 down on a $100,000 house = **5:1**', 'Common ratios: 1:10, 1:20, 1:50, 1:100', 'Magnifies **losses as well as gains**', 'Margin call: the broker closes positions when your equity runs low'] },
          { title: 'Risk management', items: ['**Always** use a stop-loss', 'Risk only **1–2%** of your account per trade', 'Pip value needed = (account × risk %) ÷ stop pips', 'Lots need not be round: 0.37 lots is fine', 'Use leverage to hold several small trades, not one big one', 'TradingView\'s position tools do the maths'] },
        ] },
      ] },
      { h: 'Pairs & pips', blocks: [
        { type: 'text', text: 'A **currency pair** is the exchange rate between two currencies. The first is the **base** (always worth 1); the second is the **quote**. EUR/USD at 1.0878 means one euro costs 1.0878 US dollars.\n\nA **pip** is the 4th decimal place (0.0001) on most pairs and the 2nd (0.01) on JPY pairs. A 5th decimal (3rd on yen pairs) is a fractional pip, a tenth of a pip.' },
        { type: 'callout', tone: 'tip', title: 'Need a refresher?', text: 'Pairs and pips are covered in full in **Currency pairs & pips**.' },
      ] },
      { h: 'Lots & pip value', blocks: [
        { type: 'example', title: 'Quick reference: USD-quoted pairs (EUR/USD, GBP/USD, AUD/USD)', rows: [['Standard lot · 100,000 units', '$10 per pip'], ['Mini lot · 10,000 units', '$1 per pip'], ['Micro lot · 1,000 units', '$0.10 per pip'], ['Nano lot · 100 units', '$0.01 per pip']], result: 'Profit or loss = pips × pip value × lots' },
        { type: 'text', text: 'On pairs where the USD is not the quote currency (USD/JPY, EUR/GBP...), pip value changes with the exchange rate, so let your platform convert it.' },
      ] },
      { h: 'Leverage & risk', blocks: [
        { type: 'text', text: '**Leverage** lets you control a larger position with less margin, and it magnifies **losses as well as gains**. The position size you choose, not the leverage on offer, decides your risk.\n\n1. Set a **stop-loss** before you enter.\n2. Risk **1–2%** of your account per trade.\n3. Size the position from that risk and the stop distance.' },
        { type: 'callout', tone: 'mistake', title: 'Maximum buying power on every trade', text: 'The quickest way to blow an account. A margin call can close your positions long before you planned to exit.' },
        { type: 'apply', text: 'Practise sizing positions from risk % and stop distance.', drill: 'position-sizing' },
        { type: 'takeaways', items: ['Base currency first, quote currency second; the price is quote units per 1 base.', 'Pip = 0.0001 on most pairs, 0.01 on JPY pairs.', 'Standard, mini, micro: $10, $1, $0.10 a pip on USD-quoted pairs.', 'Leverage magnifies both sides: use a stop and size from a fixed risk %.'] },
      ] },
    ],
    quiz: [
      { q: 'What is a currency pair in forex trading?', options: ['A contract to buy shares in two companies', 'The amount of leverage offered by a broker', 'A measure of how much a currency moves in one day', 'The exchange rate between two currencies'], answer: 3, explanation: 'A pair expresses the exchange rate between two currencies. Forex traders aim to profit from changes in that rate.' },
      { q: 'EUR/USD is quoted at 1.0878. What does this quote mean?', options: ['A trader must buy 1.0878 euros', 'One US dollar is worth 1.0878 euros', 'The euro has moved 1.0878 pips', 'One euro is worth 1.0878 US dollars'], answer: 3, explanation: 'EUR is the base and USD the quote, so the price is how many US dollars buy one euro.' },
      { q: 'In a pair such as USD/JPY, which currency is the base currency?', options: ['The currency that appears second', 'The currency with the higher exchange value', 'The currency that appears first', 'The currency selected by the broker'], answer: 2, explanation: 'The first currency is always the base. In USD/JPY, USD is the base and JPY the quote.' },
      { q: 'For most non-JPY pairs, which decimal place represents one pip?', options: ['The fourth digit after the decimal point', 'The first digit after the decimal point', 'The fifth digit after the decimal point', 'The second digit before the decimal point'], answer: 0, explanation: 'One pip is 0.0001 on most pairs. A 5th decimal, if shown, is a fractional pip.' },
      { q: 'For a JPY pair, which decimal place usually represents one pip?', options: ['The fourth digit after the decimal point', 'The first digit before the decimal point', 'The second digit after the decimal point', 'The fifth digit after the decimal point'], answer: 2, explanation: 'Yen pairs are quoted to fewer decimals, so a pip is 0.01, the 2nd decimal place.' },
      { q: 'On a USD-quoted pair such as EUR/USD, about how much is each pip worth on one standard lot?', options: ['$1', '$0.10', '$100', '$10'], answer: 3, explanation: 'A standard lot is 100,000 units: 0.0001 × 100,000 = $10 a pip.' },
      { q: 'About how much is each pip worth on one mini lot of a USD-quoted pair?', options: ['$10', '$0.10', '$100', '$1'], answer: 3, explanation: 'A mini lot is 10,000 units: 0.0001 × 10,000 = $1 a pip.' },
      { q: 'You hold two mini lots and the price moves 100 pips in your favour on a USD-quoted pair. About how much is the gain?', options: ['$20', '$1,000', '$200', '$2,000'], answer: 2, explanation: 'Two mini lots are about $2 a pip, so 100 pips is about $200.' },
      { q: 'What is a sensible way for a beginner to use leverage?', options: ['Set a stop-loss and size the position from a defined risk limit', 'Decide on a stop-loss only after the trade is open', 'Use the maximum buying power on every trade', 'Increase the position size after every losing trade'], answer: 0, explanation: 'Maxing out buying power blows accounts. Decide the stop first and size the trade so a loss stays within your risk limit (1–2%).' },
      { q: 'What does leverage let a forex trader do, and what is the key risk?', options: ['Control a larger position with less margin, while magnifying losses as well as gains', 'Guarantee a profit if the position is held long enough', 'Skip calculating position size', 'Never lose more than the initial margin, in every situation'], answer: 0, explanation: 'Leverage lets you control more than the margin you put up. Every pip is worth more, in both directions, so risk management is essential.' },
    ] },

  // ---------------- MARKETS 101 ----------------
  // Level 1 of the beginner path: what happens around a trade before any analysis.
  { id: 'mkt-1', track: 'mkt', title: 'What a market is, and who is on the other side', minutes: 7, xp: 150, level: 'Beginner',
    summary: 'Every trade needs a buyer and a seller. Who those other traders are, and how your broker fills your order.',
    sections: [
      { h: 'Buyers meet sellers', blocks: [
        { type: 'text', text: 'A **market** is anywhere buyers and sellers agree on a price. Every trade has two sides: for you to buy, someone has to sell to you, and the other way round.\n\nPrice moves when one side is more eager than the other. If more people want to buy at the current price than want to sell, buyers have to offer more, and the price rises. That is all a chart shows: the result of that tug of war, minute by minute.' },
        { type: 'callout', tone: 'tip', title: 'No one knows what happens next', text: 'For every buyer who thinks the price will rise, there is a seller who is happy to sell at that price. Both cannot be right. Trading is about managing that uncertainty, not removing it.' },
      ] },
      { h: 'Who you are trading against', blocks: [
        { type: 'text', text: 'Most of the money in markets does not belong to people like you. The main players are:\n\n- **Central banks**, such as the US Federal Reserve and the Central Bank of Kenya. They set interest rates and sometimes buy or sell their own currency.\n- **Commercial and investment banks**. They trade with each other in the interbank market, which carries most forex volume.\n- **Funds and institutions**: pension funds, hedge funds and asset managers moving very large amounts.\n- **Companies** that need foreign currency for real business, not for profit.\n- **Retail traders**: individuals trading through a broker. You are here.' },
        { type: 'callout', tone: 'kenya', title: 'A Kenyan example', text: 'A Nairobi importer paying a supplier in China needs US dollars, so it sells shillings and buys dollars. Many importers doing that in the same month is real demand for dollars, and it is one reason USD/KES moves.' },
        { type: 'text', text: 'Banks and funds have better data, faster systems and far more money. You will not beat them at speed or size. What you can do is be **patient, selective and disciplined about risk**, which large players often cannot be.' },
      ] },
      { h: 'How your order gets filled', blocks: [
        { type: 'text', text: 'You never reach the market directly. You trade through a **broker**, which fills your order in one of two ways:\n\n- **The broker takes the other side itself.** This is a dealing desk or market maker. If you win, the broker pays you out of its own money.\n- **The broker passes your order on** to banks and other liquidity providers, and earns from the spread or a commission.\n\nBoth models can be legitimate. What matters is that the broker is **licensed**, tells you how it fills orders, and pays out withdrawals.' },
        { type: 'callout', tone: 'warning', title: 'You usually do not own anything', text: 'Most retail forex, gold and index trading uses **CFDs** (contracts for difference). You hold a contract that pays the change in price. You do not own the currency, the gold or the shares. That is different from buying NSE shares, which sit in your own CDS account.' },
        { type: 'takeaways', items: ['A market is buyers and sellers agreeing a price; price moves when one side is more eager.', 'Banks, funds, central banks and companies move most of the money. Retail traders are small.', 'Your broker either takes the other side of your trade or passes it on to liquidity providers.', 'Most retail forex and index trading is in CFDs: you trade the price change, you do not own the asset.'] },
      ] },
    ],
    quiz: [
      { q: 'Why does a price rise?', options: ['More traders want to buy at the current price than want to sell', 'The broker decides to raise it', 'Because it fell yesterday', 'Prices rise at the start of each session'], answer: 0, explanation: 'When buyers are more eager than sellers, they have to pay more to get filled, which lifts the price.' },
      { q: 'Which group moves the most money in the forex market?', options: ['Retail traders', 'Signal groups', 'Banks trading in the interbank market', 'Stock exchanges'], answer: 2, explanation: 'Most forex volume is traded between banks. Retail traders are a small share.' },
      { q: 'A broker that takes the other side of your trade itself is called…', options: ['A market maker (dealing desk)', 'A central bank', 'A clearing house', 'A money manager'], answer: 0, explanation: 'A market maker fills your order from its own book. The alternative is passing it on to liquidity providers.' },
      { q: 'You buy a gold CFD. What do you own?', options: ['Physical gold stored for you', 'A share in a gold mine', 'A gold-backed bond', 'A contract that pays the change in the gold price'], answer: 3, explanation: 'A CFD is a contract on the price change. You never own the underlying gold.' },
    ] },
  { id: 'mkt-2', track: 'mkt', title: 'Bid, ask, spread & order types', minutes: 9, xp: 150, level: 'Beginner',
    summary: 'The two prices on every quote, what the spread costs you, and which order to use for each plan.',
    sections: [
      { h: 'Two prices, not one', blocks: [
        { type: 'text', text: 'Every quote has two prices:\n\n- The **bid** is the price you can **sell** at.\n- The **ask** (or offer) is the price you can **buy** at. It is always a little higher.\n\nThe gap between them is the **spread**. It is the broker\'s or market\'s fee for filling you immediately.' },
        { type: 'example', title: 'EUR/USD quoted 1.0850 / 1.0852', rows: [['Bid (you sell at)', '1.0850'], ['Ask (you buy at)', '1.0852'], ['Spread', '0.0002 = 2 pips']], result: 'A buy opened at 1.0852 starts 2 pips down, because it can only be sold at 1.0850' },
        { type: 'example', title: 'What a 2-pip spread costs', rows: [['1 micro lot ($0.10 a pip)', '$0.20 a trade'], ['1 mini lot ($1 a pip)', '$2 a trade'], ['1 standard lot ($10 a pip)', '$20 a trade'], ['20 mini-lot trades a week', 'about $40 a week']], result: 'Small on one trade, large if you trade often' },
        { type: 'callout', tone: 'warning', title: 'When spreads widen', text: 'Spreads get much wider around big news releases, in quiet hours, and at the daily rollover (around midnight to 1 a.m. Kenyan time). A stop placed close to price can be hit by the spread alone.' },
      ] },
      { h: 'The main order types', blocks: [
        { type: 'text', text: '- **Market order**: buy or sell **now** at the best price available.\n- **Limit order**: buy **below** or sell **above** the current price. It fills only at your price or better.\n- **Stop order**: buy **above** or sell **below** the current price. It triggers when price reaches your level, for example on a breakout.\n- **Stop-loss**: closes your trade at a set loss.\n- **Take-profit**: closes your trade at a set profit.' },
        { type: 'example', title: 'EUR/USD is at 1.0850. Which order?', rows: [['Buy right now', 'Market buy'], ['Buy only if price dips to 1.0800', 'Buy limit at 1.0800'], ['Buy only if price breaks above 1.0900', 'Buy stop at 1.0900'], ['Get out if wrong at 1.0780', 'Stop-loss at 1.0780'], ['Bank profit at 1.0990', 'Take-profit at 1.0990']], result: 'Limit = a better price. Stop = confirmation that price is moving your way.' },
        { type: 'callout', tone: 'mistake', title: 'A stop-loss is not a guaranteed price', text: 'When your stop is hit it becomes a market order. In a fast market, or when price gaps over the weekend, it can fill worse than your level. This is called **slippage**. Size your trades so a little slippage does not hurt.' },
        { type: 'apply', text: 'Plan a few practice trades with an entry, a stop and a target, and see each result in R.', drill: 'r-multiple' },
        { type: 'takeaways', items: ['You buy at the ask and sell at the bid.', 'Spread = ask − bid. Every trade starts down by the spread.', 'Limit orders get a better price; stop orders wait for price to move your way.', 'Always set a stop-loss, and expect some slippage in fast markets.'] },
      ] },
    ],
    quiz: [
      { q: 'GBP/USD is quoted 1.2700 / 1.2703. At which price do you buy?', options: ['1.2700', '1.2703', '1.27015', 'Whichever you choose'], answer: 1, explanation: 'You buy at the ask, the higher price: 1.2703.' },
      { q: 'What is the spread on that quote?', options: ['3 pips', '0.3 pips', '30 pips', '1.2703 pips'], answer: 0, explanation: '1.2703 − 1.2700 = 0.0003, which is 3 pips.' },
      { q: 'EUR/USD is at 1.0850 and you want to buy only if it falls to 1.0820. Which order?', options: ['Buy stop at 1.0820', 'Market buy', 'Buy limit at 1.0820', 'Sell limit at 1.0820'], answer: 2, explanation: 'Buying below the current price is a limit order.' },
      { q: 'You want to buy only if price breaks above resistance at 1.0900. Which order?', options: ['Buy limit at 1.0900', 'Sell stop at 1.0900', 'Take-profit at 1.0900', 'Buy stop at 1.0900'], answer: 3, explanation: 'Buying above the current price, once it gets there, is a stop order.' },
      { q: 'Your stop-loss is at 1.0780, but price gaps over the weekend and your trade closes at 1.0760. What happened?', options: ['The broker made an error', 'Slippage: a triggered stop fills at the next available price', 'Your stop was a limit order', 'The spread was negative'], answer: 1, explanation: 'A triggered stop becomes a market order and fills at the next price available, which can be worse in a gap.' },
    ] },
  { id: 'mkt-3', track: 'mkt', title: 'Trading sessions in Kenyan time', minutes: 8, xp: 150, level: 'Beginner',
    summary: 'When Tokyo, London and New York open in Kenya, which pairs move when, and how to pick a session that fits your day.',
    sections: [
      { h: 'A market that follows the sun', blocks: [
        { type: 'text', text: 'Forex trades 24 hours a day from Monday to Friday. Trading passes from one financial centre to the next: **Asia, then London, then New York**.\n\nKenya runs on **East Africa Time (EAT, UTC+3)** all year and never changes its clocks. London and New York do change theirs, so their opening times **move by an hour** in Kenyan time between summer and winter.' },
        { type: 'example', title: 'Session times in Kenya (EAT), approximate', rows: [['Forex week opens', 'about midnight to 1 a.m., Monday'], ['Tokyo', 'about 03:00 to 12:00'], ['London opens', '10:00 in UK summer time (late Mar to late Oct) · 11:00 the rest of the year'], ['New York opens (forex)', '15:00 in US summer time (mid-Mar to early Nov) · 16:00 the rest of the year'], ['US stock market opens', '16:30 in US summer time · 17:30 the rest of the year'], ['London closes', 'about 18:00 in UK summer time · 19:00 the rest of the year'], ['NSE, for comparison', '09:00 to 15:00']], result: 'In December: London from 11:00, New York from 16:00 Kenyan time' },
        { type: 'callout', tone: 'tip', title: 'The clock-change weeks', text: 'The US changes its clocks two to three weeks before the UK in March, and about a week after it in autumn. In those weeks the gap between London and New York is an hour shorter. Check a session clock or your platform during those weeks.' },
      ] },
      { h: 'Which pairs move when', blocks: [
        { type: 'example', title: 'What usually moves in each session', rows: [['Asian session', 'JPY, AUD and NZD pairs; often quiet ranges'], ['London', 'EUR, GBP and CHF pairs; the most volume, often sets the day\'s direction'], ['New York', 'USD pairs, gold and US indices; major US data at 15:30 or 16:30 Kenyan time'], ['London and New York overlap', 'the busiest, most liquid window of the day']], result: 'Most big moves come in the London session and the London–New York overlap' },
        { type: 'text', text: 'The **London–New York overlap** runs from about **15:00 to 18:00** Kenyan time in summer and **16:00 to 19:00** in winter. Volume is highest then, spreads are usually tightest, and price moves the most.\n\nLate in the New York afternoon and before Tokyo opens, the market thins out. Spreads widen and moves are often random.' },
      ] },
      { h: 'Pick a session that fits your day', blocks: [
        { type: 'callout', tone: 'kenya', title: 'Kenya\'s time zone is an advantage', text: 'The London open lands in your late morning and the New York open in your afternoon. You do not need to trade at 3 a.m. Pick one session that fits around work or school, and learn how your pairs behave in it.' },
        { type: 'callout', tone: 'mistake', title: 'Trading the quiet hours', text: 'Late-night trades after New York closes face wide spreads and little movement. Being awake is not a reason to trade.' },
        { type: 'apply', text: 'Write down the one session you will trade and the pairs you will watch in it.', link: '/Checklist' },
        { type: 'takeaways', items: ['Kenya is on EAT (UTC+3) all year; London and New York open an hour later in Kenyan time in winter.', 'London opens at 10:00 or 11:00 EAT; New York forex opens at 15:00 or 16:00 EAT.', 'The London–New York overlap is the busiest window of the day.', 'Choose one session that fits your day and stick to it.'] },
      ] },
    ],
    quiz: [
      { q: 'In December, about what time in Kenya does the London session open?', options: ['08:00', '10:00', '11:00', '14:00'], answer: 2, explanation: 'In winter London is on UTC+0, three hours behind Kenya, so its 08:00 open is 11:00 EAT.' },
      { q: 'Why does the London open move between 10:00 and 11:00 Kenyan time during the year?', options: ['The UK changes its clocks and Kenya does not', 'Kenya changes its clocks', 'Brokers choose different hours each month', 'It depends on the pair'], answer: 0, explanation: 'Kenya stays on UTC+3. The UK moves to summer time in March and back in October.' },
      { q: 'Which window is usually the busiest and most liquid?', options: ['The London–New York overlap', 'Just after the New York close', 'Sunday evening', 'The middle of the Asian session'], answer: 0, explanation: 'Two of the largest centres are open at once, so volume is highest and spreads are tightest.' },
      { q: 'Which pairs are usually most active in the Asian session?', options: ['EUR/GBP and EUR/CHF', 'USD/CAD only', 'None: forex is closed then', 'JPY, AUD and NZD pairs'], answer: 3, explanation: 'Japanese, Australian and New Zealand markets are open then, so their currencies move most.' },
      { q: 'A US data release is at 08:30 New York time in January. When is that in Kenya?', options: ['14:30', '15:30', '16:30', '17:30'], answer: 2, explanation: 'In winter New York is UTC−5, eight hours behind Kenya: 08:30 + 8 = 16:30 EAT.' },
    ] },
  { id: 'mkt-4', track: 'mkt', title: 'What you can trade: forex, gold, indices & stocks', minutes: 9, xp: 150, level: 'Beginner',
    summary: 'How gold, stock indices and shares differ from currency pairs, and why you must read the contract specification first.',
    sections: [
      { h: 'Forex and gold', blocks: [
        { type: 'text', text: '**Forex** is covered in full in the Forex Foundations track: pairs, pips, lots and leverage.\n\n**Gold** is quoted as **XAU/USD**: US dollars per troy ounce. Many brokers set one lot at **100 ounces**, so a $1 move in the gold price is worth $100 on one lot. Gold moves many dollars a day, so it can win or lose money much faster than EUR/USD at the same lot size.' },
        { type: 'example', title: '0.10 lots of gold (10 ounces on a 100-ounce contract)', rows: [['Gold moves', '$15'], ['Ounces held', '10'], ['Profit or loss', '$15 × 10']], result: '$150 on a move that can happen within hours' },
        { type: 'callout', tone: 'warning', title: '"Pips" on gold mean different things', text: 'Brokers do not agree on what a pip is for gold. Measure gold moves in **dollars**, and check your broker\'s contract size before you size a trade.' },
      ] },
      { h: 'Stock indices', blocks: [
        { type: 'text', text: 'An **index** tracks a basket of large companies. Common ones on retail platforms:\n\n- **US30**: the Dow Jones (30 large US companies)\n- **US500**: the S&P 500\n- **NAS100**: the Nasdaq 100 (mostly technology)\n- **GER40**: Germany\'s DAX\n\nYou trade them as CFDs, priced in **points**. The money per point depends on your broker\'s contract size. They move most when their home market is open: US indices from the US stock open (16:30 or 17:30 Kenyan time).' },
      ] },
      { h: 'Shares: owning versus trading the price', blocks: [
        { type: 'example', title: 'NSE shares compared with a CFD on a US stock', rows: [['Do you own the shares?', 'NSE: yes, in your CDS account · CFD: no'], ['Dividends', 'NSE: paid to you · CFD: a cash adjustment, if any'], ['Leverage', 'NSE: none · CFD: yes, so losses are magnified'], ['Holding costs', 'NSE: none after buying · CFD: overnight financing charges'], ['Trading hours', 'NSE: 09:00–15:00 · US stocks: 16:30 or 17:30 to 23:00 or 00:00']], result: 'Owning a share is investing; a CFD is a leveraged bet on its price' },
        { type: 'callout', tone: 'mistake', title: 'Trading before reading the specification', text: 'Every instrument has a **contract specification**: contract size, value per point, trading hours, spread and overnight swap. Read it before your first trade. The same 0.10 lots can be worth a few cents or many dollars per point.' },
        { type: 'text', text: 'The same rule applies to every instrument: decide where you are wrong, work out what that costs in money, and size the trade so that loss is 1–2% of your account.' },
        { type: 'apply', text: 'Practise sizing a trade from your account, risk % and stop distance.', drill: 'position-sizing' },
        { type: 'takeaways', items: ['Gold is quoted in dollars per ounce; on a 100-ounce lot, $1 is $100.', 'Indices like US30 and NAS100 are traded as CFDs in points.', 'NSE shares are owned in your CDS account; stock CFDs are leveraged contracts on the price.', 'Read the contract specification before trading anything new.'] },
      ] },
    ],
    quiz: [
      { q: 'One lot of gold is 100 ounces. Gold rises $8. What is the profit on 0.5 lots?', options: ['$4', '$40', '$400', '$800'], answer: 2, explanation: '0.5 lots = 50 ounces. 50 × $8 = $400.' },
      { q: 'What does NAS100 track?', options: ['100 Kenyan companies', 'The Nasdaq 100, mostly US technology companies', 'The 100 largest currency pairs', 'A basket of 100 commodities'], answer: 1, explanation: 'NAS100 is the Nasdaq 100 index of large US companies, weighted towards technology.' },
      { q: 'You buy Safaricom shares through a CDS account. What do you have?', options: ['Ownership of the shares, with dividends paid to you', 'A CFD on Safaricom', 'A leveraged contract with overnight charges', 'An option to buy later'], answer: 0, explanation: 'NSE shares in your CDS account are yours, with shareholder rights and dividends.' },
      { q: 'Before trading a new instrument, what should you read first?', options: ['A signal group', 'Yesterday\'s news headlines', 'Its all-time high', 'Its contract specification'], answer: 3, explanation: 'The specification tells you contract size, value per point, hours and costs, which you need to size the trade.' },
      { q: 'Why can gold lose money faster than EUR/USD at the same lot size?', options: ['Gold has no spread', 'Gold moves many dollars a day, and each dollar is worth a lot per lot', 'Gold only trades at night', 'Gold cannot have a stop-loss'], answer: 1, explanation: 'A typical gold day is many dollars of movement, and on a 100-ounce lot each dollar is $100.' },
    ] },

  // ---------------- STAY SAFE ----------------
  { id: 'safe-1', track: 'safe', title: 'Is your broker licensed? Checking with the CMA', minutes: 6, xp: 150, level: 'Beginner',
    summary: 'Why a licence matters, how to check a broker on the Capital Markets Authority register, and the warning signs.',
    sections: [
      { h: 'Why the licence matters', blocks: [
        { type: 'text', text: 'In Kenya, the **Capital Markets Authority (CMA)** licenses online forex brokers, stockbrokers, investment advisers and fund managers. A licensed firm is supervised: it must meet rules on capital, how it holds client money, and how it handles complaints.\n\nAn unlicensed firm answers to no one in Kenya. If it refuses a withdrawal or disappears, you have very little you can do.' },
        { type: 'callout', tone: 'warning', title: '"Regulated" is not the same as "licensed in Kenya"', text: 'Many brokers advertise a registration in a small offshore jurisdiction. That can offer far less protection than a CMA licence. Check **who** regulates the company, not just that the word "regulated" appears.' },
      ] },
      { h: 'How to check a broker', blocks: [
        { type: 'text', text: '1. Find the broker\'s **full legal company name**. It is usually at the bottom of the website or in the client agreement.\n2. Go to the **CMA website (cma.or.ke)** and open the list of licensed market intermediaries. Online forex brokers have their own category.\n3. Match the **exact company name**, not just the brand or logo. Fraudsters copy the names and logos of real firms ("clone firms").\n4. Search the CMA site for **investor alerts and warnings** about the name.\n5. Contact the broker using the details on the **CMA register**, not the phone number or link in the message you received.' },
        { type: 'callout', tone: 'kenya', title: 'If something goes wrong', text: 'You can complain to the CMA about a licensed firm through its website. For fraud, report to the police as well. Keep every receipt, screenshot and message.' },
        { type: 'apply', text: 'Look up the broker you use, or plan to use, on the CMA register today. Write down its exact licensed name.' },
        { type: 'takeaways', items: ['The CMA licenses online forex brokers in Kenya.', 'Check the exact legal company name on cma.or.ke, not the brand.', 'An offshore registration is not a CMA licence.', 'Contact a firm only through the details on the official register.'] },
      ] },
    ],
    quiz: [
      { q: 'Which body licenses online forex brokers in Kenya?', options: ['The Capital Markets Authority (CMA)', 'The Central Bank of Kenya', 'The Nairobi Securities Exchange', 'Kenya Revenue Authority'], answer: 0, explanation: 'Online forex brokers are licensed and supervised by the CMA.' },
      { q: 'When checking a broker on the CMA register, what should you match?', options: ['Its logo', 'Its Instagram follower count', 'Its advertised returns', 'Its exact legal company name'], answer: 3, explanation: 'Clone firms copy brands and logos. The legal company name on the register is what counts.' },
      { q: 'A broker says it is "fully regulated" by an offshore authority. What does that tell you?', options: ['It holds a CMA licence', 'Your money is guaranteed', 'Not much: check who the regulator is and what protection it gives', 'It cannot be a scam'], answer: 2, explanation: 'An offshore registration can give far less protection than a CMA licence.' },
      { q: 'You get a call from someone claiming to be from a licensed broker. How should you reply?', options: ['Call back on the number they gave you', 'Contact the broker using the details on the CMA register', 'Send your login so they can check your account', 'Pay a fee to verify'], answer: 1, explanation: 'Use only the contact details on the official register, so you know you are talking to the real firm.' },
    ] },
  { id: 'safe-2', track: 'safe', title: 'Common scams: account managers, signal groups & guaranteed returns', minutes: 8, xp: 150, level: 'Beginner',
    summary: 'The scams that target new traders in Kenya, the maths that exposes them, and what to do if you are approached.',
    sections: [
      { h: 'The "account manager"', blocks: [
        { type: 'text', text: 'Someone on WhatsApp, Telegram or Instagram offers to **trade your account for you** and share the profits. They ask for your login and password, or for money sent to them directly, often to a personal M-Pesa number.\n\nOnce they have it, the money is gone, or they "trade" it to zero and ask for a top-up.' },
        { type: 'callout', tone: 'mistake', title: 'Never share your trading password', text: 'No legitimate broker, educator or adviser needs your password. People who manage other people\'s money in Kenya must be licensed by the CMA, and they work under a written agreement. They do not take deposits to a personal phone number.' },
      ] },
      { h: 'Paid signal groups', blocks: [
        { type: 'text', text: '"VIP signal" groups sell trade calls for a monthly fee. What you usually see:\n\n- Screenshots of winning trades, never the losing ones.\n- Pressure to join now ("only 5 slots left").\n- Links to open an account with a particular broker.\n\nMany group owners earn a **commission from the broker on every trade you place**. They get paid when you trade more, whether you win or lose.' },
        { type: 'callout', tone: 'tip', title: 'Ask for the full record', text: 'Ask for every trade over the past six months, losses included, independently verified. Genuine traders can show one. Scammers change the subject.' },
      ] },
      { h: 'Guaranteed returns', blocks: [
        { type: 'text', text: 'Any offer of a **fixed or guaranteed return** from trading is a red flag. Markets do not pay a fixed amount. Run the numbers on a typical promise:' },
        { type: 'example', title: '"10% a week, guaranteed"', rows: [['After 1 month', 'KES 10,000 → about KES 14,600'], ['After 6 months', 'about KES 119,000'], ['After 1 year', 'about KES 1.4 million (142×)']], result: 'No fund in the world does this. The returns are paid from new victims\' deposits until it collapses.' },
        { type: 'text', text: 'Other variations to watch for:\n\n- **Fake platforms or apps** that show large profits but block withdrawals until you pay a "tax" or "release fee".\n- **Recovery scams**: after you lose money, someone offers to get it back for a fee. It is the same scam twice.\n- **Investment clubs** that pay early members from later members\' money.' },
      ] },
      { h: 'What to do', blocks: [
        { type: 'text', text: '1. **Stop sending money.** Paying more never unlocks a withdrawal.\n2. **Keep the evidence**: messages, numbers, receipts, M-Pesa codes.\n3. **Report it**: to the police, to the CMA if a firm claims to be licensed, and to the platform where you were contacted.\n4. **Warn others** you know. These schemes spread through friends and family.' },
        { type: 'callout', tone: 'kenya', title: 'What this course is for', text: 'Trading University teaches you to make your own decisions. It does not tell you what to buy or sell. If someone tells you exactly what to trade and promises the result, treat it as a warning sign.' },
        { type: 'takeaways', items: ['Never share your trading password or send money to a personal number.', 'Signal sellers often earn from your trading volume, not your profits.', 'Guaranteed returns from trading do not exist: 10% a week is 142× in a year.', 'If a platform blocks withdrawals until you pay a fee, stop paying and report it.'] },
      ] },
    ],
    quiz: [
      { q: 'An "account manager" asks for your trading login to grow your account. What should you do?', options: ['Share it if they show good results', 'Share it but change the password later', 'Refuse: no legitimate manager needs your password', 'Send a small deposit first to test them'], answer: 2, explanation: 'Your password gives full control of your account. Legitimate managers are CMA-licensed and work under a written agreement.' },
      { q: 'How do many signal group owners make money?', options: ['Subscriptions and broker commissions on the trades you place', 'Only from winning trades', 'From the Central Bank', 'They do it for free'], answer: 0, explanation: 'Fees plus broker commissions mean they earn when you trade more, whatever your results.' },
      { q: '"10% a week, guaranteed." Roughly what would KES 10,000 become in a year?', options: ['KES 15,200', 'KES 62,000', 'About KES 1.4 million', 'KES 10,520'], answer: 2, explanation: '1.10 to the power of 52 is about 142, so KES 10,000 would become about KES 1.4 million, which no real investment does.' },
      { q: 'A platform shows big profits but asks for a "release fee" before you can withdraw. What is the right move?', options: ['Pay it: the profits are bigger', 'Stop paying, keep the evidence and report it', 'Ask a recovery service to help for a fee', 'Deposit more to raise your limit'], answer: 1, explanation: 'Withdrawal fees on a fake platform never end. Stop, keep records and report it.' },
      { q: 'After losing money to a scam, someone offers to recover it for an upfront fee. This is most likely…', options: ['A government service', 'Your broker\'s insurance', 'A lawyer', 'A recovery scam'], answer: 3, explanation: 'Recovery scams target people who have already lost money. It is the same scam a second time.' },
    ] },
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
