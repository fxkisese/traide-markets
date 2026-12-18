/** Built-in curriculum. Educational content. Verify regulatory specifics with CMA/NSE. */
export const TRACKS = [
  { id: 'nse', title: 'NSE Foundations', color: 'emerald', desc: 'How the Nairobi Securities Exchange works, from CDS account to settlement.' },
  { id: 'risk', title: 'Risk Management', color: 'rose', desc: 'Position sizing, stops, drawdown, and surviving long enough to win.' },
  { id: 'ta', title: 'Technical Analysis', color: 'blue', desc: 'Trend, structure, indicators, and reading price action.' },
  { id: 'sd', title: 'Supply & Demand', color: 'amber', desc: 'Institutional zones, fresh levels, and precision entries.' },
  { id: 'fund', title: 'Fundamentals', color: 'cyan', desc: 'Valuing Kenyan companies: earnings, dividends, banks, and macro.' },
  { id: 'psy', title: 'Trading Psychology', color: 'purple', desc: 'FOMO, tilt, discipline, and building a process mindset.' },
  { id: 'fx', title: 'Forex Foundations', color: 'blue', desc: 'Currency pairs, pips, lot sizes, leverage and margin: the maths behind every forex trade.' },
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
