/**
 * Every word and step of the built-in user guide lives in this one file.
 *
 * A tour is a list of steps. Each step points at an element marked with data-tour="…" in the app.
 *
 * Step fields:
 *   target    data-tour name, or a list of names (the first one visible on screen is used).
 *             null, or null at the end of a list, shows the step in the middle of the screen.
 *   route     page to open first (only needed when the step is on a different page from the step before).
 *   title     short heading.
 *   body      1–2 short sentences. **bold** is allowed.
 *   variants  { [target name]: { title?, body? } }: different text when a fallback target was used.
 *   action    'click': waits for the user to tap the target.
 *             'input': waits for the user to type or choose something in the target.
 *   practice  true: the click is a Save-type button. It is caught, nothing is saved, and `after` explains.
 *   opens     true: clicking the target opens a dialog or panel. Next presses it for the user.
 *   inside    true: the step is inside a dialog opened earlier. After a refresh, the tour resumes at the
 *             step that opens it.
 *   after     text shown once the action is done.
 *   interactive true: the user may use the highlighted element, but the tour doesn't wait for it.
 *   missing   text shown if the target isn't on screen (empty list, small screen…).
 *   only      'desktop' or 'mobile': the step is left out on other screens.
 *
 * Nothing in a tour may create, change or delete real data, or place a trade. The engine blocks every
 * write while a tour runs (sandbox.js), and also catches taps on the buttons listed in BLOCK.
 */

export const PRACTICE_AFTER = 'Practice only: nothing was saved. Close the tour when you want to do this for real.';

/** Buttons that would save, post or delete. Taps on them are caught during every tour. */
export const BLOCK = [
  'trade-form-save', 'account-form-save', 'nse-form-submit', 'psych-form-save', 'settings-save', 'compliance-save',
  'coach-send', 'coach-suggestions', 'coach-style', 'kb-form-save', 'kb-rate', 'post-submit', 'post-actions',
  'mi-alert-add', 'nse-watchlist-add', 'stock-watch', 'home-watchlist-results', 'os-save', 'os-new-layout',
  'discovery-follow', 'import-drop', 'import-run', 'import-saved', 'uni-pin', 'lesson-complete', 'settings-account',
];

/** Text fields where Enter would send something. */
export const BLOCK_ENTER = ['coach-input'];

export const STAGES = [
  { id: 1, title: 'Get started', blurb: 'Sign in, find your way around, set yourself up.' },
  { id: 2, title: 'The core loop', blurb: 'Plan a trade, log it, review it.' },
  { id: 3, title: 'Kenya and the NSE', blurb: 'Trade and track shares on the Nairobi Securities Exchange.' },
  { id: 4, title: 'Your mind', blurb: 'Track your emotions and talk to the coach.' },
  { id: 5, title: 'Learn', blurb: 'Lessons, practice drills, playbooks and your notes.' },
  { id: 6, title: 'Market intelligence', blurb: 'Read the markets in more depth. For when you are ready.' },
  { id: 7, title: 'Community', blurb: 'Share ideas and follow other traders.' },
  { id: 8, title: 'Your data', blurb: 'Your record, imports, exports and account.' },
];

export const DEFAULT_MISSING = 'This part isn’t on screen right now. It may need some data first, a wider screen, or a moment to load.';

/* ------------------------------------------------------------------ welcome */
export const WELCOME = {
  id: 'welcome',
  title: 'Welcome tour',
  page: '/',
  steps: [
    { target: null, title: 'Welcome to Traide Markets',
      body: 'This is your trading desk: a journal, a coach and lessons in one place. This one-minute tour shows you around, and you can skip it any time.' },
    { target: ['nav-sidebar', 'nav-menu-button'], title: 'Every page is in this menu',
      body: 'Pages are grouped by what you are doing: Execution for trading, Mind for psychology, Learn for lessons.',
      variants: { 'nav-menu-button': { body: 'Tap here to open the menu. Pages are grouped by what you are doing: Execution for trading, Mind for psychology, Learn for lessons.' } } },
    { target: ['nav-search', 'nav-tabbar'], title: 'Jump anywhere',
      body: 'Press **Ctrl K** or tap Search, then type a page, a share like SCOM, or “log”.',
      variants: { 'nav-tabbar': { title: 'Your shortcuts', body: 'The bottom bar takes you to Home, your Journal, the NSE Hub and Community. “More” opens the full menu.' } } },
    { target: 'home-briefing', title: 'Today’s briefing',
      body: 'Home is for the markets: today’s mood and what drives it, the economic calendar and the news.' },
    { target: 'float-log-trade', title: 'Log every trade',
      body: 'Writing down each trade, and why you took it, is how you learn from it. This button is on every page and opens the trade form.' },
    { target: 'float-sessions', title: 'Market hours',
      body: 'Shows which markets are open right now, on every page. Tap it for the full session clock.' },
    { target: 'journal-kpis', route: '/Journal', title: 'Your numbers', side: 'bottom',
      body: 'Your results live in the Journal. **P&L** means profit and loss. **Win rate** is the share of your closed trades that made money.' },
    { target: 'journal-precheck', title: 'Check before you trade',
      body: 'The pre-trade checklist makes you confirm your own rules before risking money. It stops impulse trades.' },
    { target: ['nav-university', null], title: 'New to trading? Start here',
      body: 'Trading University has short lessons with quizzes, from the very basics up. Find it under Learn in the menu.' },
    { target: 'topbar-help', title: 'Help is always here',
      body: 'Tap **?** any time to open the Help Center, or get a tour of the page you are on. Enjoy!' },
  ],
};

/* ------------------------------------------------------------------ features */
export const TOURS = [
  /* ---------------- Stage 1: Get started ---------------- */
  {
    id: 'account', stage: 1, title: 'Sign in and your account', page: '/',
    what: 'Your account keeps your trades, notes and progress, on every device.',
    why: 'Sign in with the same email (or Google) on your phone and computer, and everything follows you.',
    how: ['New here? On the sign-in screen, tap “Sign up” at the bottom.', 'Enter your name, email and a password of at least 10 characters, then tap “Create account”.', 'Or tap the Google button to use your Google account.', 'To sign out, open Settings and tap “Sign out”.'],
    tips: ['Tick “remember me” on your own devices only.', 'The first load can show “Loading market prices…” for a few seconds.'],
    mistakes: ['Signing in with Google on an email that already has a password asks for that password once, to link the two.'],
    steps: [
      { target: null, title: 'You are signed in', body: 'Everything you save is stored in your account, so it follows you to your other devices.' },
      { target: 'topbar-profile', title: 'This is you', body: 'Your avatar shows which account you are using. Tap it to open your profile.' },
      { target: 'settings-account', route: '/Profile?tab=settings', title: 'Signing out', body: 'Sign out here on shared devices. To come back, sign in with the same email or Google account.' },
    ],
  },
  {
    id: 'navigation', stage: 1, title: 'Finding your way', page: '/',
    what: 'The menu, search and top bar: how you move around and see if markets are open.',
    why: 'There are more than 20 pages. Search and the menu groups get you to the right one fast.',
    how: ['Open a page from the menu groups (on a phone, tap the menu button first).', 'Press Ctrl K or tap Search, type a page or a share such as SCOM, and press Enter.', 'Tap the bell for notifications.'],
    tips: ['The Log, Check and Coach buttons in the sidebar are shortcuts.', 'The “Log trade” button in the bottom corner works on every page.', 'Search also does actions: try typing “log”.'],
    mistakes: ['Missing the price badge: “Simulated” means practice prices, not real ones.'],
    steps: [
      { target: ['nav-sidebar', 'nav-menu-button'], title: 'The menu', body: 'Pages are grouped by task. “Execution” is for placing and reviewing trades; “Mind” is for your psychology.',
        variants: { 'nav-menu-button': { body: 'Tap here to open the menu. Pages are grouped by task: “Execution” is for trading, “Mind” for your psychology.' } } },
      { target: ['sidebar-quick', 'nav-tabbar'], title: 'Shortcuts', body: 'Log, Check and Coach jump straight to the three things you will do most.',
        variants: { 'nav-tabbar': { body: 'The bottom bar takes you to Home, Journal, NSE and Community. “More” opens the full menu.' } } },
      { target: ['nav-search', null], title: 'Search', body: 'Press **Ctrl K** or tap here, then type a page, a share like SCOM, or “log” to log a trade.',
        variants: { null: { body: 'Open the menu and tap “Search or jump to…” at the top. Type a page, a share like SCOM, or “log”.' } } },
      { target: 'float-sessions', title: 'Market hours', body: 'Shows which markets are open right now, in your own time zone. Tap it for the full session clock.' },
      { target: ['topbar-price-badge', 'ticker-strip'], title: 'Are prices real?', body: 'This badge says where prices come from. Pyth is live, EODHD is delayed, and “Simulated” means practice prices.',
        variants: { 'ticker-strip': { body: 'Live prices scroll here. A clock icon or the word “delayed” means a price isn’t real-time.' } } },
      { target: 'topbar-notifications', title: 'Notifications', body: 'Likes, comments and new followers show up under the bell.' },
      { target: 'topbar-help', title: 'Help', body: 'Tap **?** any time to come back to this guide.' },
    ],
  },
  {
    id: 'home', stage: 1, title: 'Home dashboard', page: '/',
    what: 'The markets today: your briefing, the economic calendar, market news, and news about your own instruments.',
    why: 'Start each day here: what is moving and what is coming up. Your own results are in the Journal.',
    how: ['Read today’s briefing.', 'Check the economic calendar for high-impact events.', 'Under “Your instruments”, read the latest news on what you watch and trade.', 'Scan the market news.', 'Use the “Log trade” button in the corner to log a trade from here.'],
    tips: ['The market sessions pill in the corner shows which markets are open, on every page.'],
    mistakes: ['Looking for your P&L here: it moved to the Journal page.'],
    steps: [
      { target: 'home-briefing', title: 'Today’s briefing', body: 'The market mood today (risk-on or risk-off), the markets behind it, what to watch and your main instrument. “Auto” means the words were written by rules instead of AI.' },
      { target: 'econ-calendar', title: 'Economic calendar', body: 'Scheduled releases such as interest-rate decisions. High-impact ones can move prices sharply.' },
      { target: 'home-watchlist', title: 'Your instruments', body: 'News about what you watch or have traded, with a short summary. Tap a [1] in a summary to open that source.' },
      { target: 'news-feed', title: 'Market news', body: 'All headlines, with the ones about your markets first.' },
      { target: 'float-sessions', title: 'Market sessions', body: 'Which markets are open now. Tap it for the session clock.' },
      { target: 'float-log-trade', title: 'Log a trade from anywhere', body: 'Opens the Journal’s trade form without leaving the page.' },
    ],
  },
  {
    id: 'settings', stage: 1, title: 'Profile settings and appearance', page: '/Profile?tab=settings',
    what: 'Your trader details, your risk limits, and light or dark mode.',
    why: 'The coach, the checklist calculator, Compliance and Discovery all read these settings.',
    how: ['Open Settings (the cog in the top bar).', 'Fill in your style, experience and markets.', 'Set your NSE capital, fee rate and risk limits.', 'Tap “Save”.', 'Under Appearance, choose Light, Dark or System.'],
    tips: ['1% max risk per trade is a common starting point.', 'The theme is saved in this browser only.'],
    mistakes: ['Forgetting to tap Save after editing.', '“Primary markets” needs commas between markets.'],
    steps: [
      { target: 'settings-profile', title: 'Your trader profile', body: 'The coach and Discovery use these details. Be honest about your style and experience.' },
      { target: 'settings-risk', title: 'Your risk limit', body: '**Max risk per trade** is the most you will lose on one trade, as a % of your account. 1% is a common start.' },
      { target: 'settings-save', title: 'Save your changes', action: 'click', practice: true, body: 'This saves your profile. Tap it to see what happens.', after: PRACTICE_AFTER },
      { target: 'settings-appearance', title: 'Light or dark', body: 'Choose Light, Dark or System. This only changes this browser.' },
    ],
  },

  /* ---------------- Stage 2: The core loop ---------------- */
  {
    id: 'accounts', stage: 2, title: 'Trading accounts', page: '/Journal', writes: true,
    what: 'The accounts you trade on: live, demo, or a prop-firm challenge.',
    why: 'Every trade belongs to an account, so you can track each one’s balance and limits separately.',
    how: ['Open the Journal and tap “Accounts”.', 'Tap “Add account”.', 'Enter a name, type, starting balance and your loss limits.', 'Tap “Add account” at the bottom of the form to save it.'],
    tips: ['A prop firm funds traders who pass a challenge. Choose “Prop” to track its targets.'],
    mistakes: ['Drawdown is how far an account has fallen from its peak. Set the limit your broker or prop firm uses.'],
    steps: [
      { target: 'journal-accounts', title: 'Your accounts', action: 'click', opens: true, body: 'Each trade belongs to an account. Tap “Accounts” to see yours.' },
      { target: 'accounts-list', inside: true, title: 'Account list', body: 'Your accounts and their starting balances. The pencil edits one.' },
      { target: 'accounts-add', inside: true, action: 'click', opens: true, title: 'Add an account', body: 'Tap “Add account” to open the form.' },
      { target: 'account-form-name', inside: true, action: 'input', title: 'Name it', body: 'Use a name you will recognise, like “Demo USD”. Try typing one.', after: 'Nice. This name will show up in every account filter.' },
      { target: 'account-form-size', inside: true, action: 'input', title: 'Starting balance', body: 'The money in the account at the start, in US dollars.' },
      { target: 'account-form-save', inside: true, action: 'click', practice: true, title: 'Add the account', body: 'This would create the account. Tap it to try.', after: 'Practice only: no account was created. Add your real account after the tour.' },
    ],
  },
  {
    id: 'checklist', stage: 2, title: 'Pre-trade checklist', page: '/Checklist',
    what: 'Your own rules, ticked off before each trade, ending in a clear verdict.',
    why: 'It stops impulse trades: any critical rule left unticked means no trade.',
    how: ['Tick each rule that is true for the trade you are planning.', 'Watch the Readiness score and the verdict.', 'At 100%, tap “Log this trade”.', 'Tap “Reset” to start again.'],
    tips: ['Keep the list short enough that you actually use it.', 'Ticks are never saved, so each trade starts fresh.'],
    mistakes: ['“disable” hides a rule and there is no way to show it again yet. Delete it instead if you are sure.'],
    steps: [
      { target: 'checklist-rules', title: 'Your rules', body: 'The conditions every trade must meet. “Critical” rules cover risk and your state of mind.' },
      { target: 'checklist-tick', action: 'click', title: 'Tick a rule', body: 'Tap a rule that is true for the trade you have in mind.', missing: 'You have no rules yet. Tap “Edit rules” after the tour to add some.' },
      { target: 'checklist-verdict', title: 'The verdict', body: 'The ring shows how ready you are. Any critical rule left unticked means **No trade**.' },
      { target: 'checklist-reset', title: 'Start over', body: '“Reset” clears your ticks for the next trade.' },
      { target: 'checklist-edit', title: 'Make the rules yours', body: '“Edit rules” lets you add or remove rules.' },
    ],
  },
  {
    id: 'position-size', stage: 2, title: 'Position size calculator', page: '/Checklist',
    what: 'Works out how many shares to buy so a loss costs only what you chose to risk.',
    why: 'Sizing each trade correctly is the most important habit for protecting your money.',
    how: ['Enter your capital in KES and the % you are willing to risk.', 'Enter your entry, stop and target prices.', 'Read the number of shares, the KES at risk and the R:R.'],
    tips: ['R:R (reward to risk) of 2 or more means you can win less than half the time and still make money.'],
    mistakes: ['It works in shares and shillings, for NSE trades. It does not work out forex lot sizes.'],
    steps: [
      { target: 'risk-calc', title: 'Position size calculator', body: 'It tells you how many shares to buy so a losing trade costs only what you chose to risk.' },
      { target: 'risk-calc-stop', action: 'input', title: 'Move your stop', body: 'The **stop** is the price where you would sell to cut a loss. Try changing it.', after: 'See the share count change? A wider stop means fewer shares, so your risk stays the same.' },
      { target: 'risk-calc-results', title: 'Read the answer', body: 'Shares to buy, the shillings you would lose at the stop, and **R:R**: reward ÷ risk. 2R or more turns green.' },
    ],
  },
  {
    id: 'log-trade', stage: 2, title: 'Log a trade', page: '/Journal', writes: true,
    what: 'Records a forex, index, crypto or commodity trade with your reasons and emotions.',
    why: 'Your journal is what Analytics, Compliance, Psychology and the coach learn from.',
    how: ['Tap “Log trade”.', 'Pick the symbol, direction and account.', 'Enter your entry, stop loss, take profit and size.', 'Pick your emotion and write why you took the trade.', 'Tap “Log trade” to save.'],
    tips: ['Tap the live price under Entry to fill it in.', 'Add a chart screenshot: it makes reviews much easier.'],
    mistakes: ['Realised P&L for closed trades is typed in by you, not calculated.', 'M15, H1, H4 and D1 are chart timeframes: 15 minutes, 1 hour, 4 hours, 1 day.'],
    steps: [
      { target: 'journal-log-trade', action: 'click', opens: true, title: 'Log a trade', body: 'Tap “Log trade” to open the form. Nothing you type during this tour is saved.' },
      { target: 'trade-form-symbol', inside: true, action: 'input', title: 'What did you trade?', body: 'Pick the instrument, for example EURUSD: the euro against the US dollar.' },
      { target: 'trade-form-levels', inside: true, action: 'input', title: 'Your price levels', body: '**Entry** is where you got in, **stop loss** where you accept you were wrong, **take profit** your target. Try typing a stop.', after: 'Planned R:R (reward ÷ risk) works itself out. Aim for 2R or more.' },
      { target: 'trade-form-emotion', inside: true, title: 'How did you feel?', body: 'Be honest. Psychology uses this to show which moods cost you money.' },
      { target: 'trade-form-reason', inside: true, action: 'input', title: 'Why this trade?', body: 'One or two sentences on what you saw. Future you will want to know.' },
      { target: 'trade-form-save', inside: true, action: 'click', practice: true, title: 'Save it', body: 'In real use you would tap “Log trade” now. Try it.', after: 'Practice only: nothing was saved. Log your real trades the same way after the tour.' },
    ],
  },
  {
    id: 'journal-review', stage: 2, title: 'Review your journal', page: '/Journal',
    what: 'Your results, discipline and equity curve, and every trade you have logged.',
    why: 'Looking back over past trades is how you spot mistakes you keep repeating.',
    how: ['Read your discipline score, key numbers and equity curve at the top.', 'Search by symbol, setup, notes or tags.', 'Filter by status, winners or losers, asset class and account.', 'Switch between table and card view.', 'Tap a trade for its details and an AI review.'],
    tips: ['Filter to “Losers” once a week and look for a pattern.'],
    mistakes: ['Deleting a trade cannot be undone.', '“Checklist rate” counts trades where you switched on “Pre-trade checklist completed”.', 'Reading “Profit factor” as profit. It is money won divided by money lost: above 1 is good.'],
    steps: [
      { target: 'journal-discipline', title: 'Discipline score', body: 'How well you follow your own rules, out of 100, with your open positions and any streak. Below 75? Compliance shows which rule slipped.' },
      { target: 'journal-equity', title: 'Equity curve', body: 'Your running total of profit from closed trades. Use the range buttons to zoom in.' },
      { target: 'journal-kpis', title: 'Your four key numbers', body: 'All-time, both journals, in US dollars. **Profit factor** is money won ÷ money lost: above 1 means you are making money.' },
      { target: 'journal-stats', title: 'Filtered numbers', body: 'These follow your filters. **Avg win / loss** compares your average winner with your average loser.' },
      { target: 'journal-search', action: 'input', title: 'Search', body: 'Type a symbol, setup or tag to find past trades. Try it.', after: 'The list and the numbers above update as you type.' },
      { target: 'journal-filters', title: 'Filters', body: 'Show only winners, losers, one account or one asset class.' },
      { target: 'journal-view-toggle', title: 'Table or cards', body: 'Switch views. Phones start with cards.' },
      { target: 'journal-list', title: 'Open a trade', body: 'Tap any trade (after the tour) to see its levels, your reasons and an AI review.' },
    ],
  },
  {
    id: 'watchlist', stage: 2, title: 'Watchlist', page: '/', writes: true,
    what: 'Instruments you want to keep an eye on, with live prices and their latest news.',
    why: 'See the markets you care about at a glance. The news feed is ranked by them too.',
    how: ['On Home, find “Your instruments” and tap “Add”.', 'Search, for example “gold”, “AAPL” or “Safaricom”.', 'Tap a result to add it.', 'Tap a row to analyse it, or × to remove it.'],
    tips: ['Nairobi shares open the Stock Analyzer; everything else opens the Market Analyzer.'],
    mistakes: ['“No data” means your data plan has no price for that instrument.'],
    steps: [
      { target: 'home-watchlist', title: 'Your instruments', body: 'Your watchlist and the instruments you have traded, with their latest news. Tap a name for its full analysis.' },
      { target: 'home-watchlist-add', action: 'click', opens: true, title: 'Add an instrument', body: 'Tap “Add” to search.' },
      { target: 'home-watchlist-search', inside: true, action: 'input', title: 'Search', body: 'Type a name or ticker, like gold or AAPL.', after: 'Matching instruments appear below.' },
      { target: 'home-watchlist-results', inside: true, action: 'click', practice: true, title: 'Pick one', body: 'Tapping a result adds it to your list. Try it.', after: 'Practice only: nothing was added.', missing: 'Type a search first, then results appear here.' },
    ],
  },
  {
    id: 'analytics', stage: 2, title: 'Analytics', page: '/Analytics',
    what: 'Charts showing where your profit comes from and where it leaks.',
    why: 'Find which setups, sessions, instruments and moods make or lose you money.',
    how: ['Pick an account, or All accounts.', 'Overview: key numbers and your equity curve.', 'P&L Calendar: results day by day.', 'Strategy: results by setup, session, instrument and time.', 'AI Insights: written findings.'],
    tips: ['You need about 20 closed trades before the charts mean much.'],
    mistakes: ['Analytics uses the global journal only. NSE trades are not included.', 'The projection is an estimate, not a promise.'],
    steps: [
      { target: 'analytics-account', title: 'Pick an account', body: 'See all your accounts together, or one at a time.' },
      { target: 'analytics-tabs', title: 'Five views', body: '**Strategy** shows which setups make or lose money. **P&L Calendar** shows each day’s result.' },
      { target: 'analytics-kpis', title: 'Key numbers', body: '**Expectancy** is what an average trade makes. **Max drawdown** is your biggest drop from a peak.' },
      { target: 'analytics-equity', title: 'Equity and drawdown', body: 'The line is your running profit; dips are drawdowns. NSE trades are not included here.' },
    ],
  },
  {
    id: 'compliance', stage: 2, title: 'Compliance: your discipline score', page: '/Compliance',
    what: 'Scores how well you follow your own rules, and lists every breach.',
    why: 'Discipline is measurable. This shows which rule costs you the most.',
    how: ['Read your health score.', 'Check today’s risk budget.', 'Read how often you kept each rule.', 'Filter the violation log.', 'Change your limits and tap “Save rules”.'],
    tips: ['Fix the red rule first; it usually costs the most.'],
    mistakes: ['Saving re-scores your whole history, not just new trades.', 'These limits are the same ones as in Profile settings.'],
    steps: [
      { target: 'compliance-score', title: 'Health score', body: 'How well you follow your rules, out of 100. A **breach** is a broken rule.' },
      { target: 'compliance-budget', title: 'Today’s risk budget', body: 'Today’s losses against your daily limit. At 100% it tells you to stop for the day.' },
      { target: 'compliance-rules', title: 'Rule by rule', body: 'Each bar shows how often you kept that rule.' },
      { target: 'compliance-log', title: 'Violation log', body: 'Every breach, newest first. Filter by High, Med or Low.' },
      { target: 'compliance-config', title: 'Your limits', body: 'Change your limits here. Saving re-scores your whole history.' },
      { target: 'compliance-save', action: 'click', practice: true, title: 'Save rules', body: 'Tap to try it.', after: PRACTICE_AFTER },
    ],
  },

  /* ---------------- Stage 3: Kenya and the NSE ---------------- */
  {
    id: 'nse-intel', stage: 3, title: 'NSE Hub: market intelligence', page: '/NSEHub?tab=intel', ai: true,
    what: 'A summary of today’s Nairobi market, what drives a return on the NSE, sector moves and Kenyan economic drivers.',
    why: 'Understand the Kenyan market, and where your return would come from, before you pick a stock.',
    how: ['Open NSE Hub.', 'Read the session summary.', 'Open the Investor intelligence lenses: dividends, returns and the shilling, your goal, costs, risk, passive options.', 'Read sector performance and macro drivers.'],
    tips: ['The other tabs (Journal, Portfolio, Signals, Academy, Coach, Community) each have their own tour.'],
    mistakes: ['NASI is the index of all Nairobi shares; NSE20 tracks 20 large companies.'],
    steps: [
      { target: 'nse-tabs', title: 'NSE Hub', body: 'Everything for the Nairobi Securities Exchange (NSE) sits in these eight tabs.' },
      { target: 'nse-intel-brief', title: 'Session summary', body: 'A plain-language summary of today’s Nairobi session.' },
      { target: 'nse-investor-intel', title: 'Investor intelligence', body: 'Where an NSE return comes from: share price, dividends and, if you count in dollars, the shilling. Check whether a dividend is **covered** by earnings, what trading costs, how close the election is, and which funds are listed. Tap a tile to open its lens.' },
      { target: 'nse-sectors', title: 'Sectors', body: 'Which industries are rising or falling. Money moving between sectors is called **rotation**.' },
    ],
  },
  {
    id: 'nse-log', stage: 3, title: 'Log an NSE trade', page: '/NSEHub', writes: true, ai: true,
    what: 'Records a buy or sell of Nairobi shares and scores the decision.',
    why: 'It builds your NSE record, and the score shows how sound the trade was.',
    how: ['In NSE Hub, tap “Log NSE trade”.', 'Choose the stock, buy or sell, the date, shares and price.', 'Pick how you feel and write your reasoning.', 'Read the pre-trade check, then tap “Log & analyse”.'],
    tips: ['Ziidi Trader is a mobile app for buying NSE shares; any broker works.', 'Keep a trade under 25% of your capital.'],
    mistakes: ['Fees are estimates from your fee rate, not your broker’s exact charge.', 'Prices are in Kenyan shillings (KES), not dollars.'],
    steps: [
      { target: 'nse-log', action: 'click', opens: true, title: 'Log an NSE trade', body: 'Use this after you buy or sell Nairobi shares. Tap it to open the form.' },
      { target: 'nse-form-stock', inside: true, action: 'input', title: 'Which stock?', body: 'Pick the company. SCOM is Safaricom.' },
      { target: 'nse-form-qty', inside: true, action: 'input', title: 'How many shares?', body: 'Enter the number of shares. Prices are in shillings (KES).' },
      { target: 'nse-form-costs', inside: true, title: 'Your costs', body: 'Fees are estimated for you. **Break-even** is the price you need just to cover them.' },
      { target: 'nse-form-feeling', inside: true, action: 'click', title: 'How are you feeling?', body: 'Tap the mood closest to yours right now.' },
      { target: 'nse-form-reasoning', inside: true, action: 'input', title: 'Your reasoning', body: 'Why this stock, why now? The pre-trade check below warns you if something looks off.' },
      { target: 'nse-form-submit', inside: true, action: 'click', practice: true, title: 'Log & analyse', body: 'This saves the trade and scores it. Tap to try.', after: 'Practice only: nothing was saved. Traide never places real orders; it records trades you made elsewhere.' },
    ],
  },
  {
    id: 'nse-journal', stage: 3, title: 'NSE journal', page: '/NSEHub?tab=journal', writes: true,
    what: 'Your Nairobi trades, where you close positions when you sell.',
    why: 'Track which shares you still hold, and lock in the result when you sell.',
    how: ['Open NSE Hub → Journal.', 'On an open trade, tap “Close position”.', 'Enter the price you sold at and confirm.'],
    tips: ['Closed results flow into Home and the coach automatically.'],
    mistakes: ['This is separate from the global journal (forex, indices, crypto).'],
    steps: [
      { target: 'nse-tab-journal', title: 'Your NSE trades', body: 'Nairobi trades, in shillings. This is separate from the global journal.' },
      { target: 'nse-journal-filter', title: 'Open or closed', body: '**Open** trades are shares you still hold. **Closed** trades have a final result.' },
      { target: null, title: 'When you sell', body: 'Tap “Close position” on that trade and enter the price you sold at. Its profit or loss then counts everywhere.' },
    ],
  },
  {
    id: 'nse-portfolio', stage: 3, title: 'NSE portfolio and watchlist', page: '/NSEHub?tab=portfolio', writes: true,
    what: 'Your open NSE holdings, your mix of sectors, and a stock watchlist.',
    why: 'See how concentrated your money is, and keep track of stocks you might buy.',
    how: ['Open NSE Hub → Portfolio.', 'Review your holdings and sector allocation.', 'Under “Stocks on your radar”, pick a stock and tap “Add”.'],
    tips: ['Too much in one sector means one bad news day hurts a lot.'],
    mistakes: ['The portfolio is empty until you log an NSE buy.'],
    steps: [
      { target: 'nse-holdings', title: 'Holdings', body: 'Shares you still hold, at today’s prices.', missing: 'You have no open NSE positions yet.' },
      { target: 'nse-allocation', title: 'Allocation', body: 'How your money is split across sectors. Spreading it out lowers your risk.' },
      { target: 'nse-watchlist', title: 'Stocks on your radar', body: 'Stocks you are watching. They also appear on Home.' },
      { target: 'nse-watchlist-add', title: 'Add a stock', body: 'Pick a stock and an optional alert price, then tap “Add” (after the tour).' },
    ],
  },
  {
    id: 'nse-signals', stage: 3, title: 'NSE signals', page: '/NSEHub?tab=signals',
    what: 'Buy, sell or hold ideas for Nairobi shares, worked out from price indicators.',
    why: 'As starting points for your own research, never as instructions.',
    how: ['Open NSE Hub → Signals.', 'Filter by Active, Buy, Sell or All.', 'Read the reasons behind each signal.'],
    tips: ['Check a signal in the Stock Analyzer before acting on it.'],
    mistakes: ['Confidence is how strongly the indicators agree, not the chance of making money.'],
    steps: [
      { target: 'nse-tab-signals', title: 'Signals', body: 'Buy, sell or hold ideas worked out from price indicators.' },
      { target: 'nse-signals-filter', title: 'Filter', body: 'Show active, buy, sell or all signals.' },
      { target: null, title: 'Use with care', body: '**Confidence** is how strongly the indicators agree, not your chance of profit. Treat signals as ideas to research.' },
    ],
  },
  {
    id: 'stock-analyzer', stage: 3, title: 'Stock Analyzer', page: '/StockAnalyzer', writes: true,
    what: 'Scores a Nairobi stock out of 100 across six areas, and compares it with its peers.',
    why: 'Check a company properly before you buy it.',
    how: ['Pick a stock at the top.', 'Read the TRAIDE score and the six pillars.', 'Check the chart and the peer table.', 'Tap “Add to watchlist” or “Log trade”.'],
    tips: ['Compare with peers: a P/E of 8 is cheap in some sectors and expensive in others.'],
    mistakes: ['Fundamentals are reference values, not live company filings.', 'P/E is price ÷ earnings per share: lower can mean cheaper.'],
    steps: [
      { target: 'stock-picker', action: 'input', title: 'Pick a stock', body: 'Choose any Nairobi company. Try one.', after: 'The whole page now shows that company.' },
      { target: 'stock-score', title: 'TRAIDE score', body: 'An overall score out of 100. A starting point for research, not a buy signal.' },
      { target: 'stock-pillars', title: 'Six pillars', body: 'Valuation (is it cheap?), income (dividends), quality, safety, growth and momentum.' },
      { target: 'stock-chart', title: 'Chart and zones', body: 'Shaded zones are prices where buyers (**demand**) or sellers (**supply**) stepped in before.' },
      { target: 'stock-peers', title: 'Compare peers', body: 'How it stacks up against companies in the same sector.' },
      { target: 'stock-watch', action: 'click', practice: true, title: 'Watch it', body: 'Adds the stock to your watchlist. Tap to try.', after: 'Practice only: nothing was added.' },
    ],
  },
  {
    id: 'terminal', stage: 3, title: 'NSE Hub: the live terminal', page: '/NSEHub?tab=terminal',
    what: 'The NSE Hub’s Terminal tab: a live board of all Nairobi listings, a heatmap, index levels, a chart and a stream of events.',
    why: 'Watch the whole market move during the trading session.',
    how: ['Read the index levels and breadth.', 'Switch between Board and Heatmap.', 'Tap a stock to chart it.', 'Watch The Wire for events.'],
    tips: ['Tap a column name in the grid to sort by it.'],
    mistakes: ['Some events in The Wire, such as block trades, are generated for illustration. Don’t treat them as real news.'],
    steps: [
      { target: 'terminal-indices', title: 'Market at a glance', body: '**NASI** and **NSE20** track the whole market. **Breadth** counts rising against falling shares.' },
      { target: 'terminal-view-toggle', action: 'click', title: 'Board or heatmap', body: 'Tap to switch views. In the heatmap, green is up and red is down.' },
      { target: 'terminal-grid', title: 'The board', body: 'Every NSE listing. Tap a tagged stock to chart it, or a column name to sort.' },
      { target: 'terminal-chart', title: 'Selected stock', body: 'A chart of the stock you tapped, with a link to its full analysis.' },
      { target: 'terminal-wire', title: 'The Wire', body: 'A stream of market events. Some are generated for illustration, so don’t treat them as real news.' },
    ],
  },

  /* ---------------- Stage 4: Your mind ---------------- */
  {
    id: 'psychology', stage: 4, title: 'Psychology and tilt', page: '/Psychology', writes: true,
    what: 'Tracks your emotions and shows how they affect your results.',
    why: 'Emotional trading, like chasing losses, is one of the most common reasons traders lose money.',
    how: ['Tap “Log emotion”.', 'Pick how you felt before, during and after, and how strongly.', 'Add triggers and notes, then tap “Save check-in”.', 'On a bad day, work through the Recovery protocol.'],
    tips: ['Check in right after a loss: that is when it matters most.'],
    mistakes: ['The tilt meter comes from your trade results, not from check-ins.', '“Win rate by emotion” uses NSE trades; the other charts use the global journal.'],
    steps: [
      { target: 'psych-stats', title: 'Your mind in numbers', body: '**Tilt** is when emotions take over after losses. **Revenge trades** are quick trades to win a loss back.' },
      { target: 'psych-tilt', title: 'Tilt curve', body: 'Rises after losses and emotional entries, and cools off with calm trades. Above 60, trade smaller.' },
      { target: 'psych-heatmap', title: 'Emotion and session', body: 'Profit or loss by how you felt and when you traded. Red squares are your costly combinations.' },
      { target: 'psych-log', action: 'click', opens: true, title: 'Check in', body: 'Tap “Log emotion”. It takes 20 seconds.' },
      { target: 'psych-form-before', inside: true, action: 'input', title: 'Before the trade', body: 'How did you feel before trading? **FOMO** means fear of missing out.' },
      { target: 'psych-form-intensity', inside: true, action: 'input', title: 'How strong?', body: '1 is barely there, 10 is overwhelming. Try moving the slider.' },
      { target: 'psych-form-save', inside: true, action: 'click', practice: true, title: 'Save check-in', body: 'This would save it. Tap to try.', after: PRACTICE_AFTER },
      { target: 'psych-recovery', title: 'Recovery protocol', body: 'On a bad day, work through these five steps before trading again.' },
    ],
  },
  {
    id: 'coach', stage: 4, title: 'Coach AI', page: '/Coach', ai: true,
    what: 'A chat with an AI trading mentor that knows your journal, your rules and the markets.',
    why: 'Ask questions, size a position, or talk through a mistake.',
    how: ['Type a question, or tap a “Try asking” prompt.', 'Press Enter to send.', 'Choose a coach style: Supportive, Balanced or Tough love.'],
    tips: ['Ask about your own trades: “What is my worst setup?”'],
    mistakes: ['The coach teaches; it is not financial advice.', 'Chat history stays in this browser only.'],
    steps: [
      { target: 'coach-chat', title: 'Your coach', body: 'Ask anything about trading, your journal or the markets. It teaches; it doesn’t give financial advice.' },
      { target: 'coach-prompts', action: 'click', title: 'Try a question', body: 'Tap any prompt. It fills in the message box for you.', only: 'desktop' },
      { target: 'coach-input', title: 'Send it', body: 'Press Enter or the send button to ask. Sending is paused during this tour.' },
      { target: 'coach-style', title: 'Coach style', body: 'Supportive, Balanced or Tough love. Your choice is saved to your profile.' },
      { target: 'coach-context', title: 'What it knows', body: 'The coach reads these numbers from your journal and settings.' },
    ],
  },

  /* ---------------- Stage 5: Learn ---------------- */
  {
    id: 'university', stage: 5, title: 'Trading University', page: '/TradingUniversity',
    what: 'Short lessons in tracks, each ending with a quiz.',
    why: 'Learn the basics in the right order, from zero to having a plan.',
    how: ['Tap “Start lesson” under Up next.', 'Read each section and tap “Continue”.', 'Answer the quiz and tap “Complete lesson”.', 'Expand other tracks, pin favourites, or filter by progress.'],
    tips: ['One lesson a day keeps your streak going.'],
    mistakes: ['Lessons unlock in order: finish one to open the next.', 'Below 70% on the quiz? Use “Review and retake”.'],
    steps: [
      { target: 'uni-overview', title: 'Up next', body: 'The next lesson that fits you, with your overall progress.' },
      { target: 'uni-start', action: 'click', opens: true, title: 'Start a lesson', body: 'Tap to open it. Reading is safe; nothing is saved until you finish.', missing: 'You have finished every lesson. Well done!' },
      { target: 'lesson-steps', inside: true, title: 'Sections', body: 'Lessons are split into short sections. These bars show where you are.' },
      { target: 'lesson-continue', inside: true, action: 'click', title: 'Keep going', body: 'Tap “Continue” to read the next section.' },
      { target: 'uni-tracks', title: 'Tracks', body: 'Lessons are grouped in tracks. Tap a track to open its lessons.' },
      { target: 'uni-filter', title: 'Filter', body: 'Show the tracks you have started, not started, or finished.' },
      { target: 'uni-pin', title: 'Pin a track', body: 'The pin keeps a track at the top of your list.' },
    ],
  },
  {
    id: 'practice', stage: 5, title: 'Practice drills', page: '/TradingUniversity?tab=practice',
    what: 'Chart replays: judge the market, then reveal what happened next.',
    why: 'Practise reading charts without risking any money.',
    how: ['Pick a drill or Free practice.', 'Read the chart and choose Bullish, Range or Bearish.', 'Optionally draw levels and place a practice trade.', 'Tap “Reveal next” and read the verdict.'],
    tips: ['Decide before you reveal, and be honest with yourself.'],
    mistakes: ['Drill results are kept in this browser only.'],
    steps: [
      { target: 'practice-drills', title: 'Pick a drill', body: 'Each drill trains one skill, like sizing a position or reading a trend.' },
      { target: 'uni-tab-practice', title: 'Read the chart', body: 'Decide if the market looks **bullish** (rising), in a range, or **bearish** (falling). Then reveal what came next.' },
      { target: null, title: 'Practise freely', body: 'Drills use past prices and pretend money, so mistakes cost nothing.' },
    ],
  },
  {
    id: 'playbooks', stage: 5, title: 'Playbooks and research', page: '/TradingUniversity?tab=playbooks',
    what: 'Ready-made strategy rulebooks, and trusted sources to read further.',
    why: 'See what a complete written strategy looks like, and where to learn more.',
    how: ['Open University → Playbooks and read a playbook’s rules.', 'Open Research and tap a source to read it.'],
    tips: ['Write your own playbook in the Knowledge Base using the same format.'],
    mistakes: ['Playbook win rates are illustrative targets, not guarantees.'],
    steps: [
      { target: 'uni-tab-playbooks', title: 'Playbooks', body: 'Complete written strategies: where they work and the exact rules. Win rates are illustrative.' },
      { target: 'uni-tab-research', route: '/TradingUniversity?tab=research', title: 'Research', body: 'Sources to read further. **Primary** means straight from the source, like the exchange or central bank.' },
    ],
  },
  {
    id: 'knowledge', stage: 5, title: 'Knowledge Base', page: '/KnowledgeBase', writes: true,
    what: 'Your own notes on strategies, rules and lessons.',
    why: 'A second brain, so you never have to relearn the same lesson.',
    how: ['Tap “New note”.', 'Add a title, the content and a few tags.', 'Optionally attach an image or PDF (up to 1.5 MB).', 'Tap “Save note”.'],
    tips: ['Write a note after every big win or loss: what happened and what you learned.'],
    mistakes: ['Tags need commas between them.'],
    steps: [
      { target: 'kb-list', title: 'Your notes', body: 'Notes on strategies, rules and lessons, newest first.' },
      { target: 'kb-search', action: 'input', title: 'Search', body: 'Find a note by any word in it. Try typing one.', after: 'The list filters as you type.' },
      { target: 'kb-tags', title: 'Tags', body: 'Tap a tag to show only those notes.' },
      { target: 'kb-new', action: 'click', opens: true, title: 'New note', body: 'Tap “New note”.' },
      { target: 'kb-form-title', inside: true, action: 'input', title: 'Title', body: 'A short title, like “My London breakout rules”.' },
      { target: 'kb-form-tags', inside: true, action: 'input', title: 'Tags', body: 'A few words separated by commas, so you can find it later.' },
      { target: 'kb-form-save', inside: true, action: 'click', practice: true, title: 'Save note', body: 'Tap to try (it needs a title first).', after: PRACTICE_AFTER },
    ],
  },

  /* ---------------- Stage 6: Market intelligence ---------------- */
  {
    id: 'market-analyzer', stage: 6, title: 'Market Analyzer', page: '/MarketAnalyzer',
    what: 'A technical read of any instrument: chart, indicators, a verdict and key price levels.',
    why: 'A quick, structured second opinion on a chart.',
    how: ['Pick an instrument at the top.', 'Read the chart, RSI and MACD.', 'Check the consensus, the indicator checklist and the pivots.'],
    tips: ['Use it to double-check your own idea, not to find one.'],
    mistakes: ['The verdict only counts indicators; it isn’t a prediction.', 'Without real price history, charts are simulated.'],
    steps: [
      { target: 'ma-picker', action: 'input', title: 'Pick an instrument', body: 'Choose anything: a share, a currency pair, gold. Try one.', after: 'Everything below now shows that instrument.' },
      { target: 'ma-chart', title: 'Chart and indicators', body: '**RSI** shows if a move is stretched: above 70 is hot, below 30 is cold. **MACD** shows momentum.' },
      { target: 'ma-consensus', title: 'The verdict', body: 'It counts how many indicators point up. A summary, not a prediction.' },
      { target: 'ma-pivots', title: 'Pivots', body: 'Price levels traders watch today. **R1** is a ceiling (resistance), **S1** a floor (support).' },
    ],
  },
  {
    id: 'markets-insight', stage: 6, title: 'Markets Insight and price alerts', page: '/MarketsInsight', writes: true, ai: true,
    what: 'Global prices, the stories driving markets, price alerts and an events calendar.',
    why: 'Understand the big picture, and get told when a price reaches your level.',
    how: ['Read the prices and the narratives.', 'Under Price alerts, pick a symbol, above or below, and a price.', 'Tap + to arm the alert.'],
    tips: ['Set alerts at your planned entry so you don’t have to watch the screen.'],
    mistakes: ['Alerts only fire while this page is open in your browser. There is no email or push message yet.', 'The calendar here is illustrative.'],
    steps: [
      { target: 'mi-prices', title: 'Global prices', body: 'Indices, currencies, commodities and crypto, grouped by type.' },
      { target: 'mi-narratives', title: 'What’s driving markets', body: 'The stories behind the moves. **Bullish** means likely to rise, **bearish** likely to fall.' },
      { target: 'mi-alerts', title: 'Price alerts', body: 'Get a pop-up when a price crosses your level.' },
      { target: 'mi-alert-level', action: 'input', title: 'Set the level', body: 'Enter a price. Try one.', after: 'Next you would tap + to arm it.' },
      { target: 'mi-alert-add', action: 'click', practice: true, title: 'Arm it', body: 'Tap + to try.', after: 'Practice only: no alert was created. Remember, alerts only fire while this page is open.' },
      { target: 'mi-calendar', title: 'Calendar', body: 'Upcoming economic events. This one is illustrative.' },
    ],
  },
  {
    id: 'intel-lab', stage: 6, title: 'Intelligence Lab', page: '/IntelligenceLab',
    what: 'How markets move together, the global mood, and “what if” tests for Kenya.',
    why: 'Think about diversification and plan for big economic shocks.',
    how: ['Read the correlation matrix and the risk regime.', 'Drag the sliders and watch sector impacts change.', 'Read sector strength.'],
    tips: ['Holding things that don’t move together (low correlation) smooths your results.'],
    mistakes: ['The simulator is an illustrative model, not a forecast.'],
    steps: [
      { target: 'lab-matrix', title: 'Correlation', body: 'How markets move together: +1 always together, −1 always opposite. Low numbers mean better diversification.' },
      { target: 'lab-regime', title: 'Risk mood', body: '**Risk-on**: investors buy riskier assets. **Risk-off**: they hide in safer ones like gold or the dollar.' },
      { target: 'lab-sliders', action: 'input', title: 'What if?', body: 'Drag a slider, for example a weaker shilling.', after: 'Watch the bars below change.' },
      { target: 'lab-impact', title: 'The impact', body: 'Estimated effect on each sector. An illustrative model, not a forecast.' },
      { target: 'lab-strength', title: 'Sector strength', body: 'Which sectors have beaten the market recently.' },
    ],
  },
  {
    id: 'trading-os', stage: 6, title: 'Trading OS: your own dashboards', page: '/TradingOS', writes: true,
    what: 'Build your own dashboards from panels.',
    why: 'Put the views you use most on one screen.',
    how: ['Pick a layout.', 'Tap “Add panel” and choose from the library.', 'Hover a panel to move, widen or remove it.', 'Tap “Save”.'],
    tips: ['Make a “Morning prep” layout with the calendar, watchlist and briefing.'],
    mistakes: ['The move and remove buttons only show on hover, so they are hard to use on phones.', '“Save” only lights up after a change.'],
    steps: [
      { target: 'os-layout', title: 'Layouts', body: 'Switch between your saved dashboards.' },
      { target: 'os-grid', title: 'Your panels', body: 'Each card is a panel. Hover one to move, widen or remove it.' },
      { target: 'os-add', action: 'click', opens: true, title: 'Add a panel', body: 'Tap “Add panel” to open the library.' },
      { target: 'os-library', inside: true, title: 'Panel library', body: 'Every panel you can add. After the tour, tap one to add it.' },
      { target: 'os-save', title: 'Save', body: 'Saves your arrangement. It lights up after a change.' },
    ],
  },
  {
    id: 'home-intel', stage: 6, title: 'Calendar and news', page: '/', ai: true,
    what: 'Upcoming economic events, market news, and news about your own instruments with short summaries.',
    why: 'Know what could move your markets today.',
    how: ['Open Home.', 'Filter the calendar by impact or currency.', 'Read “Your instruments” for news on what you watch and trade.', 'Use the news tabs to filter by market.'],
    tips: ['Avoid opening new trades just before a high-impact event.', 'Each summary shows when it was written and links to its sources.'],
    mistakes: ['A summary only restates headlines. It is not advice.', '“Auto” summaries are written by rules when AI is unavailable.', 'The calendar and news are switched off in demo mode.'],
    steps: [
      { target: 'econ-calendar', title: 'Economic calendar', body: 'Scheduled events like interest-rate decisions. High-impact events can move prices sharply.' },
      { target: 'home-watchlist', title: 'Your instruments', body: 'The latest news on each instrument you watch or have traded, with a short summary, its time and its sources.' },
      { target: 'news-feed', title: 'News', body: 'Headlines ranked by what you watch and trade.' },
    ],
  },

  /* ---------------- Stage 7: Community ---------------- */
  {
    id: 'community', stage: 7, title: 'Community feed', page: '/Community', writes: true,
    what: 'A feed of trade ideas, executions and reviews from other traders.',
    why: 'Learn from others and share your own thinking.',
    how: ['Switch between For you, Following, Trade ideas and Saved.', 'Tap a trending hashtag to filter.', 'Tap “Create post”, choose a type, write it, and tap “Post”.'],
    tips: ['Trade ideas with a stop get the “risk-defined” label and more reach.'],
    mistakes: ['Posts, likes and comments are public to other users.', 'Words like “guaranteed” get a hype-warning label.'],
    steps: [
      { target: 'community-tabs', title: 'Your feed', body: 'For you, Following, Trade ideas and Saved.' },
      { target: 'post-actions', title: 'React to posts', body: 'Like, comment or save a post. Other people can see your likes and comments.', missing: 'No posts here yet.' },
      { target: 'community-trending', title: 'Trending', body: 'Tap a hashtag to filter the feed by it.' },
      { target: 'community-create', action: 'click', opens: true, title: 'Share something', body: 'Tap “Create post”.' },
      { target: 'post-types', inside: true, title: 'Post type', body: 'A trade idea adds fields for entry, stop and target.' },
      { target: 'post-text', inside: true, action: 'input', title: 'Write it', body: 'Use #hashtags so people can find it. Try typing something.' },
      { target: 'post-submit', inside: true, action: 'click', practice: true, title: 'Post', body: 'Posts are public. Tap to try.', after: 'Practice only: nothing was posted.' },
    ],
  },
  {
    id: 'discovery', stage: 7, title: 'Discovery', page: '/Discovery', writes: true,
    what: 'Traders and rooms matched to your markets and trading style.',
    why: 'Find people worth following.',
    how: ['Check “Matching on” (it comes from your profile).', 'Read the trader cards and match %.', 'Tap “Follow”.'],
    tips: ['Fill in your profile settings for better matches.'],
    mistakes: ['The trader list is a fixed set of sample profiles for now.'],
    steps: [
      { target: 'discovery-matching', title: 'How matching works', body: 'Based on the markets and style in your profile settings.' },
      { target: 'discovery-card', title: 'A trader', body: 'Their win rate, followers and how well they match you.' },
      { target: 'discovery-follow', action: 'click', practice: true, title: 'Follow', body: 'Following adds their posts to your Following feed. Tap to try.', after: 'Practice only: you didn’t follow anyone.' },
      { target: 'discovery-rooms', title: 'Rooms', body: 'Topic groups. Joining rooms isn’t available yet.' },
    ],
  },

  /* ---------------- Stage 8: Your data ---------------- */
  {
    id: 'dossier', stage: 8, title: 'Your trader profile', page: '/Profile', ai: true,
    what: 'A portrait of you as a trader: summary, Trading DNA, achievements and setups.',
    why: 'See your progress and what to work on next.',
    how: ['Open Profile.', 'Read your summary, strengths and growth areas.', 'Tap your photo to change it.'],
    tips: ['Re-read your growth areas before each trading week.'],
    mistakes: ['Archetype and Trading DNA are scores the app calculates, not facts about you.'],
    steps: [
      { target: 'profile-header', title: 'Your profile', body: 'Your name, style and headline numbers. Tap the photo to change it.' },
      { target: 'profile-insight', title: 'Who you are as a trader', body: 'Your strengths and what to work on, from your journal.' },
      { target: 'profile-dna', title: 'Trading DNA', body: 'Six scores from 0 to 100, calculated from your trades. Estimates, not facts.' },
      { target: 'profile-badges', title: 'Achievements', body: 'Badges unlock as you hit milestones, like 5 lessons for “Scholar”.' },
    ],
  },
  {
    id: 'import', stage: 8, title: 'Import from another journal', page: '/Migration', writes: true,
    what: 'Brings in trades from a spreadsheet (CSV) or a Traide backup (JSON).',
    why: 'So you don’t start from zero.',
    how: ['Choose the global journal or the NSE journal.', 'Drop or choose a .csv or .json file.', 'For a CSV, check how each column is matched.', 'Tap “Import”.'],
    tips: ['Most journals and brokers can export to CSV.'],
    mistakes: ['Check the column matching before importing; unmatched columns are skipped.'],
    steps: [
      { target: 'import-formats', title: 'What you can import', body: 'A CSV file from any journal or broker, or a Traide JSON backup.' },
      { target: 'import-target', title: 'Where it goes', body: 'The global journal (US dollars) or the NSE journal (shillings).' },
      { target: 'import-drop', title: 'Choose a file', body: 'After the tour, drop a file here. CSV columns are matched for you; check them before you import.' },
    ],
  },
  {
    id: 'export', stage: 8, title: 'Export your data', page: '/Profile?tab=settings',
    what: 'Downloads all your data as JSON, or your NSE trades as a CSV spreadsheet.',
    why: 'For a backup, or to work with your trades in a spreadsheet.',
    how: ['Open Settings.', 'Tap “Full account export (JSON)” or “NSE trades (CSV)”.'],
    tips: ['Export before using “Reset to demo data”.'],
    mistakes: ['Only the JSON file can be imported back into Traide.'],
    steps: [
      { target: 'settings-export', interactive: true, title: 'Export your data', body: 'JSON is a full backup you can import later. CSV opens in a spreadsheet. Downloading is safe to try.' },
      { target: null, title: 'Keep it private', body: 'Your export holds all your trades and notes. Store it somewhere safe.' },
    ],
  },
  {
    id: 'account-controls', stage: 8, title: 'Sign out, reset or delete', page: '/Profile?tab=settings',
    what: 'Sign out, replace your data with demo data, or delete your account.',
    why: 'You stay in control of your account and data.',
    how: ['Open Settings and find the Account card.', 'Tap “Sign out”, “Reset to demo data” or “Delete my account”.', 'Confirm when asked.'],
    tips: ['Export your data first if there is any chance you want it back.'],
    mistakes: ['“Reset to demo data” replaces your real journal.', 'Deleting your account cannot be undone.'],
    steps: [
      { target: 'settings-account', title: 'Account controls', body: 'Sign out, reset or delete your account here. This tour will never press these for you.' },
      { target: null, title: 'Before you reset', body: '**Reset to demo data** replaces your real journal with sample trades. Export first if you might want it back.' },
    ],
  },
];

export const ALL_TOURS = [WELCOME, ...TOURS];
export const TOUR_MAP = Object.fromEntries(ALL_TOURS.map((t) => [t.id, t]));
