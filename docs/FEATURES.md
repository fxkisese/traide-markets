# Traide Markets: feature audit

This is the list of every user-facing feature, the basis for the in-app guide. It was written from the code on 19 December 2026 (routes in `src/App.jsx` and `src/nav.js`, pages in `src/pages/`, components in `src/components/`).

Each feature lists:

- **Where:** the route and the place on the page.
- **What:** one plain sentence.
- **Why:** the reason a user would open it.
- **Steps:** the clicks and inputs, in order.
- **Result:** what the user sees afterwards.
- **Beginner traps:** jargon, empty states, errors, and anything misleading.
- **Tour notes:** whether a "try it" step would save real data (`writes data`), and whether the feature depends on the AI service (`needs AI`). The guide must never save real data, so every `writes data` step needs a safe version.

Two facts shape almost every tour, so they come first:

1. **There are two journals.** The *global journal* (`/Journal`) is for forex, indices, crypto and commodities, in US dollars. The *NSE journal* (NSE Hub → Journal) is for Nairobi shares, in Kenyan shillings. Home, Coach and the sidebar combine both. Analytics, Compliance's risk budget and most Psychology charts use the global journal only.
2. **Some screens use simulated data.** In demo mode every price is simulated. In the live app, prices come from Pyth (real-time) and EODHD (delayed or daily close). The top bar shows which is in use. Some panels are always partly illustrative, whatever the mode: the Terminal's "Wire", Intelligence Lab, the Markets Insight calendar, fundamentals in Stock Analyzer, and charts for any instrument without real price history. The guide has to say so honestly.

---

## Suggested learning order

| Stage | Goal | Features |
|---|---|---|
| 1. Get started | Sign in, find your way, set yourself up | 1–4 |
| 2. The core loop | Plan a trade, log it, review it | 5–12 |
| 3. Kenya and the NSE | Trade and track Nairobi shares | 13–19 |
| 4. Your mind | Track emotions, talk to the coach | 20–21 |
| 5. Learn | Lessons, drills, playbooks, notes | 22–25 |
| 6. Market intelligence (advanced) | Read markets in depth | 26–30 |
| 7. Community | Share and follow | 31–32 |
| 8. Your data and your record | Import, export, profile, account | 33–36 |

The **welcome tour** should cover only stage 1 plus one look at stage 2: the sidebar, search, the Home dashboard, the "Log trade" button, the checklist, Trading University, and the "?" Help button.

Not included in the guide (see "Left out" at the end): Share Code, Moderation, Strategy Engine, and the public Privacy and Terms pages.

---

## Stage 1: Get started

### 1. Sign in and create an account
- **Where:** the sign-in screen, shown to anyone who is signed out (every route).
- **What:** Opens your personal trading desk with an email and password, or with Google.
- **Why:** Your trades, notes and progress are saved to your account and follow you between devices.
- **Steps:** 1) To create an account, tap "Sign up" at the bottom. 2) Enter your name, email and a password of at least 10 characters. 3) Tap "Create account". To sign in instead, enter your email and password, tick "remember me" if you like, and tap "Sign in". Or use the Google button.
- **Result:** The app shows "Opening your desk…", then loads market prices and opens Home.
- **Beginner traps:**
  - The first screen is a sign-in form, so new users have to find "Sign up" themselves.
  - Signing in with Google using an email that already has a password asks for that password once, to link the accounts ("Link your Google account").
  - A "Loading market prices…" screen can last up to 20 seconds.
- **Tour notes:** The welcome tour starts *after* this, on first sign-in. Nothing to tour here.

### 2. Finding your way: menu, search, and the top bar
- **Where:** every page.
  - Sidebar on desktop, which can be collapsed.
  - The "Open menu" button and a bottom tab bar on phones (Home, Journal, NSE, Community, More).
  - Top bar: market clock, price-source badge, Search (Ctrl K), Settings, Notifications, and your avatar.
  - A price ticker strip under the top bar.
- **What:** How you move around the app and see whether markets are open.
- **Why:** The app has more than 20 pages; search and the menu groups get you to the right one fast.
- **Steps:**
  1. Open a page from the sidebar groups (Command, Kenya, Execution, Intelligence, Mind, Learn, Social, Account).
  2. Press Ctrl K, or tap Search, and type a page name, a ticker such as "SCOM", or "log", then press Enter.
  3. Tap the bell for notifications and "Mark all read".
- **Result:** The page opens. Search results include pages, Nairobi stocks and quick actions ("Log a new trade", "Log an NSE trade", "Ask the coach").
- **Beginner traps:**
  - Group names such as "Command" and "Execution" are jargon.
  - The price badge ("Pyth · live", "EODHD · delayed", "Simulated feed") is easy to miss, but it tells you whether prices are real.
  - The market clock shows sessions in your own time zone.
  - The sidebar widgets (Trader status, Market pulse, quick buttons Log, Check, Coach) are shortcuts to other pages.
- **Tour notes:** Read-only. Good welcome-tour material. Phones and desktops need different steps: the menu button versus the sidebar.

### 3. Home dashboard
- **Where:** `/`
- **What:** A one-page summary of your trading, the markets and today's briefing.
- **Why:** It's the place to start each day: see your results, what moved, and what to do next.
- **Steps:**
  1. Read the greeting line, which covers open positions, discipline score and any winning or losing streak.
  2. Use the buttons "Log trade", "Pre-trade check" and "Ask coach".
  3. Read the four numbers: Net P&L, Win rate, Profit factor and Portfolio.
  4. Change the equity curve range.
  5. Read "Today's briefing".
  6. Scroll to the Economic calendar, News, Watchlist, Top movers, AI signals and Recent trades.
- **Result:** Figures update as prices and trades change, re-checked every 30 seconds.
- **Beginner traps:**
  - Jargon: P&L, win rate, profit factor, expectancy, equity curve, R, "unrl." (unrealised), "net of fees".
  - Totals are in US dollars; NSE trades are converted at the live USD/KES rate, and are left out of the totals when no rate is available.
  - Empty states: "Log your first trade to start your equity curve" and "Your watchlist is empty".
  - In demo mode, the calendar and news are off.
  - AI signals and the briefing are labelled "AI" or "Auto".
- **Tour notes:** Read-only, apart from the watchlist (feature 10). The briefing `needs AI`; it falls back to an automatic summary.

### 4. Profile settings and appearance
- **Where:** `/Profile?tab=settings`, also reached from the Settings button in the top bar.
- **What:** Your trader details, your risk limits, and the app's light or dark theme.
- **Why:** Several features read these settings: the coach, the checklist calculator, Compliance, Discovery matches and NSE fee estimates.
- **Steps:**
  1. Edit your name, username, bio, trading style, experience, primary markets and holding period.
  2. Set your NSE capital, NSE fee rate, max risk per trade, target R:R, max daily loss and max weekly loss.
  3. Tap "Save".
  4. Under Appearance, choose Light, Dark or System.
- **Result:** A "Profile saved" message. The theme changes straight away and is saved in this browser only.
- **Beginner traps:**
  - Jargon: R:R, max risk per trade (%), fee rate per side.
  - "Primary markets" is a comma-separated text box.
  - The theme setting doesn't follow you to other devices.
- **Tour notes:** Saving `writes data` (your profile). Changing the theme only affects this browser, and the tour can restore it afterwards.

---

## Stage 2: The core loop (plan, log, review)

### 5. Trading accounts
- **Where:** Journal → the "Accounts" button, or Analytics → the "Accounts" tab → "Manage accounts".
- **What:** The accounts you trade on (live, demo, or a prop-firm challenge), with their balances and limits.
- **Why:** Every global trade belongs to an account, so you can track each account's balance, profit target and drawdown separately.
- **Steps:**
  1. Open Accounts and tap "Add account".
  2. Enter a name, type (Live, Demo or Prop), starting balance, status, max drawdown % and daily loss limit %.
  3. For a two-phase prop challenge, also enter the current phase and the target for each phase. Optionally switch on "Trailing drawdown" or "Funded".
  4. Tap "Add account".
- **Result:** The account appears in the list and in every account filter. Analytics → Accounts shows its balance, profit-target progress and how much of its drawdown has been used.
- **Beginner traps:**
  - Jargon: prop firm, drawdown, trailing drawdown, phase, funded.
  - Deleting an account asks for confirmation.
- **Tour notes:** Adding an account `writes data`.

### 6. Pre-trade checklist
- **Where:** `/Checklist`, the left column.
- **What:** Your personal rules, ticked off before each trade, ending in a verdict: "Cleared to trade", "Proceed with caution" or "No trade".
- **Why:** It stops impulse trades. A critical rule (risk or psychology) left unticked means no trade.
- **Steps:**
  1. Tick each rule that is true for the trade you're considering.
  2. Watch the Readiness score and the verdict.
  3. At 100%, tap "Log this trade".
  4. "Reset" clears the ticks.
  5. "Edit rules" lets you add a rule (text and category), delete one, or disable one.
- **Result:** The score ring and verdict update with every tick. Ticks are not saved; they reset when you leave the page.
- **Beginner traps:**
  - "Critical" means the risk and psychology categories.
  - A disabled rule disappears, and the page has no way to switch it back on.
  - Empty state: "No rules yet".
- **Tour notes:** Ticking rules is safe because nothing is saved. Adding, deleting or disabling a rule `writes data`.

### 7. Position size calculator
- **Where:** `/Checklist`, the right column ("Position size calculator").
- **What:** Works out how many shares to buy so a losing trade costs only the amount you chose to risk.
- **Why:** Sizing is the most important risk-control habit.
- **Steps:** Enter your capital (KES), risk %, entry, stop and target.
- **Result:** Shares to buy, the amount at risk in KES, and the trade's R:R (green at 2R or more). Also the position's value and its share of your capital.
- **Beginner traps:**
  - Jargon: stop, R:R.
  - It works in shares and KES, so it fits NSE trades. It doesn't calculate forex lot sizes.
- **Tour notes:** Read-only; a good "try it" step.

### 8. Log a trade (global journal)
- **Where:** `/Journal` → "Log trade". Also from Home, the sidebar "Log" button, search, or `/Journal?new=1`.
- **What:** Records a forex, index, crypto or commodity trade with your reasons, emotions and a chart picture.
- **Why:** Your journal is what Analytics, Compliance, Psychology and the coach learn from.
- **Steps:**
  1. Fill in symbol, direction, account and status (open or closed).
  2. Fill in entry, stop loss, take profit and size (lots). Tap the live price to fill in the entry.
  3. For a closed trade, add the exit price, realised P&L and exit time.
  4. Choose a setup, session, timeframe and type, and set the entry time.
  5. Pick your emotion at entry and write your reason for entry.
  6. Optionally add mistakes and tags, choose a trade quality (A+ to D), and switch on "Pre-trade checklist completed".
  7. Optionally attach a chart screenshot and notes.
  8. Save.
- **Result:** A "Trade logged" message. The trade appears in the journal and updates every statistic.
- **Beginner traps:**
  - Many fields and a lot of jargon: lots, R:R, session, timeframe codes (M15, H4, D1), setup names ("Liquidity Sweep", "Breakout Retest").
  - Realised P&L is typed in by you, not calculated.
  - Times are in your local time.
- **Tour notes:** Saving `writes data`. This is the main "try it" candidate, so it needs a sandbox.

### 9. Review your journal
- **Where:** `/Journal`, below the stats.
- **What:** Search, filter and open the trades you've logged.
- **Why:** Reviewing past trades is how you find repeated mistakes.
- **Steps:**
  1. Search by symbol, setup, notes or tags.
  2. Filter by status, outcome (winners or losers), asset class and account.
  3. Switch between table and card views.
  4. Tap a trade to open its details: levels, reason, mistakes, chart, and an AI analysis.
  5. Edit (pencil) or Delete (bin) from the details panel.
- **Result:** The five numbers at the top (filtered trades, net P&L, win rate, average win to average loss, checklist rate) follow your filters.
- **Beginner traps:**
  - Phones start in card view.
  - Open trades show an approximate "~" P&L.
  - "Checklist rate" means how often you ticked the checklist switch, not the Checklist page.
  - Delete can't be undone.
  - Empty state: "No trades match".
- **Tour notes:** Filtering is read-only. Edit and delete `write data`. The AI analysis `needs AI`.

### 10. Watchlist
- **Where:** Home → the "Watchlist" card.
- **What:** The instruments you want to keep an eye on, with live prices.
- **Why:** You see the markets you care about at a glance, and the news feed is ranked by them.
- **Steps:**
  1. Tap "Add" and search (for example "AAPL", "EUR/USD", "gold", "Safaricom").
  2. Pick a result.
  3. Tap a row to open its analysis.
  4. Tap the × to remove it.
- **Result:** The row shows the price, a mini chart and the day's change. Labels "delayed" or "close" appear when the price isn't real-time.
- **Beginner traps:**
  - "No data" means your data plan has no price for that instrument.
  - Nairobi shares open the Stock Analyzer; everything else opens the Market Analyzer.
  - The NSE Hub portfolio has a separate list ("Stocks on your radar"), and its stocks also appear here.
- **Tour notes:** Adding and removing `writes data`.

### 11. Analytics
- **Where:** `/Analytics`, with tabs Overview, P&L Calendar, Strategy, AI Insights and Accounts, plus an account picker.
- **What:** Charts that show where your profit comes from and where it leaks.
- **Why:** To find which setups, sessions, instruments, emotions, days and hours make or lose you money.
- **Steps:**
  1. Pick an account or "All accounts".
  2. Overview: key numbers, equity and drawdown, R-multiple scatter, daily P&L.
  3. P&L Calendar: results day by day.
  4. Strategy: breakdowns by setup, session, instrument, emotion, day of week and entry hour.
  5. AI Insights: written findings plus a next-week projection.
  6. Accounts: per-account progress.
- **Result:** Charts for the chosen account.
- **Beginner traps:**
  - Heavy jargon: expectancy, profit factor, max drawdown "on 100K base", R-multiple, risk of ruin, "80% band".
  - It uses the global journal only; NSE trades are not included.
  - With few trades, the charts are empty or misleading.
  - The projection is "not a promise".
- **Tour notes:** Read-only. AI Insights `needs AI`.

### 12. Compliance (discipline score and your rules)
- **Where:** `/Compliance`
- **What:** Scores how well you follow your own rules, and lists every breach.
- **Why:** Discipline is measurable; this shows which rule costs you most.
- **Steps:**
  1. Read your health score and status.
  2. Check today's risk budget (loss so far against your daily limit).
  3. Read the Risk, Process and Discipline rules and how often you followed each.
  4. Filter the violation log by severity.
  5. Change your rules (max risk %, max daily loss, max weekly loss, minimum R:R) and tap "Save rules".
- **Result:** The score and log recalculate over your whole history.
- **Beginner traps:**
  - "Health score", "adherence", "breach".
  - These rules are the same settings as in Profile.
  - Saving re-scores your past trades too.
  - "Limit hit: stop trading" appears once you pass your daily loss limit.
- **Tour notes:** Reading is safe. "Save rules" `writes data`.

---

## Stage 3: Kenya and the NSE

### 13. NSE Hub: Intelligence
- **Where:** `/NSEHub` (the Intelligence tab, which is the default). The hub has seven tabs.
- **What:** A summary of today's Nairobi market session, then **Investor intelligence** (what drives a return on the NSE), then sector performance and Kenyan macro drivers (including the election cycle).
  - Four key reads: the best covered dividend yield, the shilling's 1-year move against the dollar, your round-trip trading cost and the days to Kenya's next general election. Each opens its lens.
  - Lenses:
    - **Dividends:** every tracked stock's yield at today's price, how many times earnings cover the payout, and a verdict (Covered, Watch, At risk, No dividend). High yields on thin or shrinking earnings are flagged as possible yield traps. Gross or after the 5% resident withholding tax.
    - **Returns & FX:** each stock's 3-month, 6-month or 1-year return split into share price, dividends and the shilling, in KES and in USD, with the 2024 rebound as the worked example.
    - **Your goal:** a ranked shortlist for income, growth or balanced investing, what to watch for each, and the three financial statements to read.
    - **Costs:** consideration, charges, break-even sell price and odd-lot note for any order; the yearly cost of trading often against the dividend yield.
    - **Risk & flows:** the election countdown and phase, the shilling's 3-month move, and how concentrated today's trading is.
    - **Passive & diversify:** the ETFs and REITs listed on the NSE, whether any tracks the whole market, and how spread out your own NSE holdings are.
    - **Getting started:** the four market bodies (NSE, broker, CDSC, CMA) and the steps to a first trade.
- **Why:** To understand the Kenyan market, and where your return would come from, before choosing a stock.
- **Steps:** Open NSE Hub and read the AI session summary. Tap a key read or a lens tab under Investor intelligence. Then read sector performance and macro drivers.
- **Result:** An overview that keeps updating with prices.
- **Beginner traps:**
  - NSE, NASI, sector rotation, dividend cover, yield trap, odd lot.
  - Dividend per share and earnings are the app's reference full-year figures, not a live feed; yield and P/E use today's price (the feed, else the exchange's snapshot close). Verify against company announcements.
  - Returns & FX needs real daily closes; without them it says so instead of estimating.
  - The 2024 figures, the typical 1.35–2% charges and the ~50% foreign share are reported figures, labelled as such.
  - The other tabs are separate features (14–17, 22, 21, 31).
- **Tour notes:** Read-only. The AI brief `needs AI` or is generated automatically. Investor intelligence is computed in the browser and needs no AI.

### 14. Log an NSE trade (with a trade score)
- **Where:** NSE Hub → "Log NSE trade". Also from search, or Stock Analyzer → "Log trade".
- **What:** Records a buy or sell of Nairobi shares (for example from Ziidi Trader or your broker) and scores the decision.
- **Why:** It builds your NSE record, and the score tells you how sound the trade was.
- **Steps:**
  1. Choose the stock and the action (buy or sell).
  2. Enter the date, quantity (shares) and price (KES); the live price is shown as a hint.
  3. Choose how it was executed.
  4. Pick how you're feeling and write your reasoning.
  5. Read the "Pre-trade check" warnings.
  6. Tap "Log & analyse".
- **Result:** An "AI trade analysis" screen with a trade score, a grade and a verdict. Tap "Done".
- **Beginner traps:**
  - "Ziidi Trader" is a broker app; not everyone knows it.
  - Fees are estimated, not taken from your broker.
  - Prices are in KES, not dollars.
- **Tour notes:** `writes data`. The analysis `needs AI` or uses an automatic fallback.

### 15. NSE Journal
- **Where:** NSE Hub → the "Journal" tab.
- **What:** Your Nairobi trades, where you can close an open position or delete a trade.
- **Why:** To track which shares you still hold and lock in results when you sell.
- **Steps:**
  1. Read the list of trades.
  2. On an open trade, tap the close button, enter the exit price, and tap "Close position".
  3. To delete a trade, tap "Delete" and confirm.
- **Result:** The trade becomes closed with a KES P&L, which flows into Home and Coach.
- **Beginner traps:**
  - This is separate from the global journal (feature 8).
  - Empty state with a "Log trade" button.
- **Tour notes:** Closing and deleting `write data`.

### 16. NSE Portfolio and watchlist
- **Where:** NSE Hub → the "Portfolio" tab.
- **What:** Your open NSE holdings, your allocation by sector, and a stock watchlist.
- **Why:** To see how concentrated your portfolio is and keep track of stocks you might buy.
- **Steps:**
  1. Review your holdings and the sector allocation.
  2. Under "Stocks on your radar", pick a stock and tap "Add"; remove one with its remove button.
- **Result:** Holdings show live values. Watchlist stocks also appear on Home.
- **Beginner traps:**
  - Sector concentration.
  - Empty if you have no open NSE trades.
- **Tour notes:** Adding and removing watchlist stocks `writes data`.

### 17. NSE Signals
- **Where:** NSE Hub → the "Signals" tab.
- **What:** Buy, sell or hold signals for Nairobi shares, from technical indicators.
- **Why:** As ideas to research further, not instructions.
- **Steps:** Read the signals, filter them, and tap refresh.
- **Result:** A list with direction, confidence and the reasoning.
- **Beginner traps:**
  - "Confidence" is not a probability of profit.
  - Signals are educational, not advice.
- **Tour notes:** Read-only.

### 18. Stock Analyzer
- **Where:** `/StockAnalyzer?t=SCOM`, with a stock picker in the page header.
- **What:** Scores a Nairobi stock out of 100 across six pillars: valuation, income, quality, safety, growth and momentum.
- **Why:** To compare a company with its sector peers before buying.
- **Steps:**
  1. Pick a stock.
  2. Read the TRAIDE score, key figures, the six-pillar chart, the price chart with supply and demand zones, "What stands out", and the peer table.
  3. Tap a peer to switch to it.
  4. Tap "Add to watchlist" or "Log trade".
- **Result:** A full profile of the stock.
- **Beginner traps:**
  - Jargon: P/E, EPS, dividend yield, ROE, debt/equity, beta, 52-week range, RSI, ATR, supply and demand zones.
  - Fundamentals are reference values, which the page itself says.
  - "AI analysis" here is rule-based ("auto").
- **Tour notes:** "Add to watchlist" `writes data`; everything else is read-only.

### 19. Terminal (live NSE market)
- **Where:** `/Terminal`
- **What:** A live table and heatmap of Nairobi shares, the index levels, a chart of the selected stock, and a stream of market events.
- **Why:** To watch the whole market move during the session.
- **Steps:**
  1. Read NASI, NSE20, NSE25, breadth, turnover and market cap.
  2. Switch between Grid and Heatmap.
  3. Filter by sector or symbol, and sort by any column.
  4. Tap a stock to chart it, then "Full analysis →".
  5. Watch "The Wire" and Global markets.
- **Result:** Prices flash as they change.
- **Beginner traps:**
  - Breadth, turnover, heatmap colours, O/H/L/PC.
  - **"The Wire" is generated from price moves and includes made-up "block trade" events.** The guide should say so, or the feature should be reviewed (see "Issues found").
  - The "Streaming · 2s" badge shows even when prices are delayed.
- **Tour notes:** Read-only.

---

## Stage 4: Your mind

### 20. Psychology: emotion check-ins and tilt
- **Where:** `/Psychology`
- **What:** Tracks your emotions and shows how they relate to your results, including a "tilt" meter.
- **Why:** Emotional trading (FOMO, revenge trading) is a common reason traders lose money.
- **Steps:**
  1. Tap "Log emotion".
  2. Pick how you felt before, during and after the trade, and set the intensity (1–10).
  3. Add triggers (comma separated) and notes, then tap "Save check-in".
  4. Read the tilt meter and curve, win rate by emotion, the P&L heatmap, top triggers and recent check-ins.
  5. When on tilt, work through the 5-step "Recovery protocol".
- **Result:** "Emotion logged." The charts update.
- **Beginner traps:**
  - Jargon: tilt, FOMO, revenge trade.
  - The tilt meter comes from your trade results, not from check-ins.
  - "Win rate by emotion" uses the NSE journal; the other charts use the global journal.
  - Recovery protocol ticks are not saved.
- **Tour notes:** "Save check-in" `writes data`. The recovery protocol is safe.

### 21. Coach AI
- **Where:** `/Coach`, and NSE Hub → the "Coach" tab (Kenya-focused).
- **What:** A chat with an AI trading mentor that knows your journal, your rules and the markets.
- **Why:** To ask questions, size a position, or talk through a mistake.
- **Steps:**
  1. Type a question, or tap a "Try asking" prompt.
  2. Choose a coach style: Supportive, Balanced or Tough love.
  3. Check "What I know about you".
- **Result:** The coach replies in the chat.
- **Beginner traps:**
  - The style is saved to your profile.
  - The coach is educational, not financial advice.
  - **The AI service currently has no credit, so replies come from a simpler fallback** (see "Issues found").
- **Beginner trap (cont.):** Chat history is kept in this browser only (the last 60 messages). It doesn't follow you to another device.
- **Tour notes:** Sending a message `needs AI` and saves only to this browser's chat history, so it's a fairly safe "try it" step. Changing the style `writes data` (your profile).

---

## Stage 5: Learn

### 22. Trading University: curriculum
- **Where:** `/TradingUniversity` (the Curriculum tab), and NSE Hub → the "Academy" tab.
- **What:** Short lessons in tracks (Markets 101, Stay Safe, NSE, Risk, Technical Analysis and more), each ending with a quiz.
- **Why:** To learn the basics in order, from someone who knows nothing to someone with a plan.
- **Steps:**
  1. Read "Up next" and tap "Start lesson" or "Continue learning".
  2. Read each section and tap "Continue"; jump between sections with the bars at the top.
  3. Answer the quiz and tap "Complete lesson".
  4. Expand other tracks, pin favourite tracks, filter by progress, and edit your goal and level.
- **Result:** XP, the day streak and a quiz score are saved. The next lesson unlocks.
- **Beginner traps:**
  - Lessons unlock in order.
  - XP is awarded once per lesson.
  - A score below 70% offers "Review and retake".
- **Tour notes:** "Complete lesson" `writes data` (progress), and so do pinning and goal edits. Opening and reading lessons is safe. Quiz explanations `need AI` and fall back to the written explanation.

### 23. Trading University: practice drills
- **Where:** `/TradingUniversity?tab=practice`
- **What:** A chart replay where you judge the market, then reveal what happened next. Drills: Position sizing, Market structure, Mark the zone, R-multiple and expectancy, Read the trend.
- **Why:** Deliberate practice on charts without risking money.
- **Steps:**
  1. Pick a drill, or "Free practice".
  2. Read the chart and choose Bullish, Range or Bearish.
  3. Optionally draw levels, trendlines or zones, and place a practice trade.
  4. Tap "Reveal next…", and use Play, +1 candle or Skip.
  5. Read the verdict.
- **Result:** "Bias correct" or "Bias missed", and the practice trade's result in R.
- **Beginner traps:**
  - Many chart tools and chart types (Heikin Ashi, OHLC).
  - Drill results are saved in this browser only.
- **Tour notes:** Safe; it's already a sandbox. A good "try it" feature.

### 24. Trading University: playbooks and research
- **Where:** `/TradingUniversity?tab=playbooks` and `?tab=research`
- **What:** Ready-made strategy rulebooks, and a list of research sources.
- **Why:** To see what a complete written strategy looks like, and where to read further.
- **Steps:** Read a playbook's rules. In Research, tap a source to open it in a new tab.
- **Result:** The playbook rules, or the external site.
- **Beginner traps:**
  - Win rates are illustrative, which the page says.
  - "Primary" and "secondary" source labels.
- **Tour notes:** Read-only. (Admins can add research sources.)

### 25. Knowledge Base (notes)
- **Where:** `/KnowledgeBase`
- **What:** Your own notes on strategies, rules and lessons, with tags, attachments and ratings.
- **Why:** A "second brain" so you don't relearn the same lesson twice.
- **Steps:**
  1. Tap "New note".
  2. Enter a title, content and tags (comma separated), and optionally attach an image or PDF (max 1.5 MB).
  3. Tap "Save note".
  4. Search, sort and filter by tag; edit, delete or rate a note.
- **Result:** The note appears in the list.
- **Beginner traps:**
  - Ratings and "referenced" counts on personal notes are confusing.
  - The 1.5 MB upload limit.
- **Tour notes:** Saving, editing, deleting and rating `write data`.

---

## Stage 6: Market intelligence (advanced)

### 26. Market Analyzer
- **Where:** `/MarketAnalyzer?s=EQTY`, with a symbol picker in the page header.
- **What:** A technical read of any instrument: chart, RSI, MACD, an overall verdict, daily pivots, volatility and supply and demand zones.
- **Why:** A quick, structured second opinion on a chart.
- **Steps:** Pick an instrument, then read the chart, the RSI and MACD panels, the technical consensus, the indicator checklist, pivots, risk metrics and zones.
- **Result:** A verdict from "Strong bearish" to "Strong bullish" ("4 of 6 signals bullish").
- **Beginner traps:**
  - Heavy jargon: SMA, EMA, MACD, RSI, ATR, Bollinger bands, pivots (P, R1, S1).
  - The verdict just counts indicators.
  - For instruments without real price history, the chart and indicators are simulated.
- **Tour notes:** Read-only.

### 27. Markets Insight and price alerts
- **Where:** `/MarketsInsight`
- **What:** Global prices by asset class, AI-written market narratives, price alerts, and a calendar of economic events.
- **Why:** To understand the big stories driving markets, and to be told when a price hits your level.
- **Steps:**
  1. Read the prices and narratives, and tap "Refresh narratives".
  2. Under Price alerts, pick a symbol, choose above or below, enter a price (it starts at the current price), then tap +.
  3. Delete alerts with the bin.
- **Result:** Narrative cards. Armed alerts show a pop-up message when the price crosses the level, and are then switched off.
- **Beginner traps:**
  - Bullish, bearish, "strength".
  - The calendar is "illustrative", not live.
  - **Alerts only fire while this page is open in your browser.** There is no push notification or email, and a beginner will expect one.
- **Tour notes:** Narratives `need AI`. Adding and deleting alerts `writes data`.

### 28. Intelligence Lab
- **Where:** `/IntelligenceLab`
- **What:** How markets move together, the global risk mood, a "what if" simulator for Kenyan shocks, and which sectors are strongest.
- **Why:** Advanced macro thinking: diversification and scenario planning.
- **Steps:**
  1. Read the correlation matrix and the risk regime.
  2. Drag the sliders (KES depreciation, oil price, CBK rate) and watch the sector impacts change.
  3. Read sector relative strength.
- **Result:** A bar chart of the estimated impact on each sector.
- **Beginner traps:**
  - Correlation, regime, risk-on and risk-off, relative strength.
  - The simulator is an "illustrative model", and the matrix may use simulated series.
- **Tour notes:** Read-only; the sliders are not saved, so it's a safe "try it".

### 29. Trading OS (custom dashboards)
- **Where:** `/TradingOS`
- **What:** Build your own dashboards from panels.
- **Why:** To put the views you use most on one screen.
- **Steps:**
  1. Pick a layout.
  2. Tap "Add panel" and choose from the panel library.
  3. Hover a panel to move, widen or remove it.
  4. Tap "Save".
  5. To start a new layout, type a name under "New layout" and tap "Create".
- **Result:** Your arrangement is saved.
- **Beginner traps:**
  - The move, widen and remove controls only appear on hover, so they're hard to reach on phones.
  - "Save" is only active after a change.
- **Tour notes:** Save and Create `write data`.

### 30. Home: calendar, news and AI signals
- **Where:** `/`, the lower cards.
- **What:** Upcoming economic events, news ranked by your watchlist and trades, and the highest-conviction setups.
- **Why:** To know what could move your markets today.
- **Steps:**
  1. Filter the calendar and news tabs.
  2. Tap a signal to open it in the Market Analyzer.
- **Result:** Events, headlines and signal cards.
- **Beginner traps:**
  - Impact levels.
  - Signals are not advice.
  - Calendar and news are off in demo mode.
- **Tour notes:** Read-only. This could be folded into the Home tour (feature 3).

---

## Stage 7: Community

### 31. Community feed
- **Where:** `/Community`, and NSE Hub → the "Community" tab (Kenya posts).
- **What:** A social feed of trade ideas, executions and reviews from other traders.
- **Why:** To learn from others and share your own thinking.
- **Steps:**
  1. Switch between the tabs For you, Following, Trade ideas and Saved.
  2. Tap a trending hashtag to filter by it.
  3. Tap "Create post" and choose Post, Trade idea, Execution or Review.
  4. Write it, using #hashtags; for trade posts, add the instrument, side, entry, stop and target. Tap "Post".
  5. On any post: like, comment, bookmark or report it.
- **Result:** The post appears in the feed.
- **Beginner traps:**
  - Posts are public to other users.
  - Hype words such as "guarantee" get a "hype-warning" label.
  - A trade idea without a stop gets less reach.
  - "Rooms" are listed but can't be joined.
- **Tour notes:** **Posting, liking, commenting, bookmarking and reporting all `write data`, and others can see them.** These steps need the strongest sandboxing of any feature.

### 32. Discovery
- **Where:** `/Discovery`
- **What:** Traders and rooms matched to your markets and trading style.
- **Why:** To find people worth following.
- **Steps:** Check "Matching on" (taken from your profile), read the trader cards and their match %, and tap "Follow" or "Following".
- **Result:** Followed traders' posts appear in Community → Following.
- **Beginner traps:**
  - Matching depends on Profile settings (feature 4).
  - The trader list is a fixed set of sample profiles.
- **Tour notes:** Follow and unfollow `write data`.

---

## Stage 8: Your data and your record

### 33. Profile dossier
- **Where:** `/Profile` (the Dossier tab).
- **What:** A portrait of you as a trader: an AI summary with strengths and growth areas, your "Trading DNA" chart, achievements, and your setups.
- **Why:** To see your progress and what to work on next.
- **Steps:**
  1. Read the sections.
  2. Tap your avatar to upload a photo.
- **Result:** Badges unlock as you hit milestones, for example "Scholar" after 5 lessons.
- **Beginner traps:** "Archetype" and "Trading DNA" are scores the app calculates, not facts.
- **Tour notes:** Read-only, apart from the avatar upload (`writes data`). The AI insight `needs AI`.

### 34. Import from another journal
- **Where:** `/Migration`
- **What:** Brings in trades from a CSV (any journal or broker statement) or a Traide JSON backup.
- **Why:** So you don't start from zero.
- **Steps:**
  1. Choose "Into: Global journal" or "Into: NSE journal".
  2. Drop or choose a .csv or .json file.
  3. For a CSV, check how each column is mapped (unmapped columns show "— skip —").
  4. Tap "Import N rows".
- **Result:** "Imported N records."
- **Beginner traps:**
  - Column mapping.
  - A JSON import restores a full backup.
  - Data from the older browser-only version can be moved in with "Import into my account".
- **Tour notes:** Importing `writes data` in bulk, so the tour should stop before it.

### 35. Export your data
- **Where:** `/Profile?tab=settings` → Export.
- **What:** Downloads all your data as JSON, or your NSE trades as CSV.
- **Why:** For a backup, or to use in a spreadsheet.
- **Steps:** Tap "Full account export (JSON)" or "NSE trades (CSV)".
- **Result:** The file downloads to your device.
- **Beginner traps:** The JSON file is the one that can be restored through Import (feature 34).
- **Tour notes:** Safe; it only reads.

### 36. Account: sign out, reset, delete
- **Where:** `/Profile?tab=settings` → the Account card.
- **What:** Sign out; replace your data with demo data; or delete your account permanently.
- **Why:** Account control, which the app stores require.
- **Steps:**
  - "Sign out".
  - "Reset to demo data", then confirm.
  - "Delete my account", then type DELETE and enter your password (or confirm with Google).
- **Result:** You're signed out; your data is replaced; or your account and everything in it are removed.
- **Beginner traps:**
  - **"Reset to demo data" overwrites your real journal.** Users should export first.
  - Deleting can't be undone.
- **Tour notes:** **The tour must only point at these buttons, never press them or ask the user to.**

---

## Left out of the guide

- **Share Code (`/ShareCode`):** a developer blueprint of the app's routes and data model. It's not useful to traders, and could be hidden from the menu.
- **Moderation (`/Moderation`) and Strategy Engine (`/StrategyEngine`):** admin-only. If wanted, they can get a separate admin section later.
- **Privacy and Terms (`/privacy`, `/terms`):** public text pages, linked from the Help Center rather than toured.

## Issues found during the audit

These are noted here only; the guide won't change any of them.

1. **Terminal "Wire":** it shows generated events, including random "block trade" messages, next to real prices. A beginner may take them as real.
2. **Checklist:** "disable" hides a rule, and nothing on the page can bring it back.
3. **AI features:** the AI service is currently out of credit. The coach, briefing, narratives and insights quietly use fallbacks, so tours would show fallback text.
4. **Journal table:** open trades' "~" P&L uses a rough estimate and is labelled with a shilling format on a dollar journal.
5. **Community rooms:** they're listed, but there's no way to join or open one.
6. **Price alerts:** they're checked only while Markets Insight is open, so an alert set and left won't fire.
