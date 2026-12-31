export const TRADE_DIRECTIONS = ['Long', 'Short'];
export const TRADE_STATUSES = ['open', 'closed'];
export const TRADE_SETUPS = ['Demand Zone Bounce', 'Supply Rejection', 'Breakout Retest', 'Liquidity Sweep', 'Trend Continuation', 'Range Fade', 'Other'];
export const TRADE_SESSIONS = ['Asian', 'London', 'New York', 'London/NY Overlap', 'Pre-Market', 'After-Hours'];
export const TRADE_TIMEFRAMES = ['M1', 'M5', 'M15', 'H1', 'H4', 'D1'];
export const TRADE_TYPES = ['Scalp', 'Day Trade', 'Intraday', 'Position'];
export const TRADE_EMOTIONS = ['calm', 'confident', 'focused', 'anxious', 'fomo', 'revenge', 'bored', 'tired'];

export const TRADE_PARSE_FIELDS = [
  'symbol', 'direction', 'account_name', 'status', 'entry_price', 'stop_loss', 'take_profit', 'quantity',
  'exit_price', 'pnl', 'setup_type', 'session', 'timeframe', 'trade_type', 'entry_date', 'exit_date',
  'emotions', 'reason_for_entry', 'mistakes', 'tags', 'notes',
];

export const TRADE_DROPDOWNS = {
  direction: TRADE_DIRECTIONS,
  status: TRADE_STATUSES,
  setup_type: TRADE_SETUPS,
  session: TRADE_SESSIONS,
  timeframe: TRADE_TIMEFRAMES,
  trade_type: TRADE_TYPES,
  emotions: TRADE_EMOTIONS,
};
