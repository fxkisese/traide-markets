import {
  Radio, Database, GitBranch, ShieldAlert, Zap,
  TrendingUp, Calendar, BarChart3, Activity, LineChart
} from 'lucide-react';

// Panel type definitions
export const PANEL_TYPES = {
  market_wire:   { label: 'Market Wire',        icon: Radio,       defaultW: 6, defaultH: 4, description: 'Live market-moving news wire' },
  fundamentals:  { label: 'Fundamentals',       icon: Database,    defaultW: 4, defaultH: 4, description: 'Equity & macro fundamental data' },
  correlation:   { label: 'Correlation Matrix', icon: GitBranch,   defaultW: 5, defaultH: 4, description: 'Asset correlation heatmap' },
  risk_monitor:  { label: 'Risk Monitor',       icon: ShieldAlert, defaultW: 4, defaultH: 3, description: 'Drawdown & risk metrics' },
  ai_insights:   { label: 'AI Insights',        icon: Zap,         defaultW: 4, defaultH: 4, description: 'AI-powered trade insights' },
  performance:   { label: 'Performance',        icon: TrendingUp,  defaultW: 5, defaultH: 3, description: 'P&L, win rate, expectancy' },
  equity_curve:  { label: 'Equity Curve',       icon: LineChart,   defaultW: 6, defaultH: 3, description: 'Running equity & drawdown chart' },
  calendar:      { label: 'Economic Calendar',  icon: Calendar,    defaultW: 5, defaultH: 4, description: 'Upcoming macro events' },
  positions:     { label: 'Open Positions',     icon: Activity,    defaultW: 5, defaultH: 3, description: 'Current open trades' },
  watchlist:     { label: 'Watchlist',          icon: BarChart3,   defaultW: 4, defaultH: 3, description: 'Symbol ticker tape' },
};

// Default settings per panel type
export const DEFAULT_SETTINGS = {
  market_wire:  { window: 60, category: 'All', impact: 'High', compact: false },
  fundamentals: { symbol: '', asset_type: 'stocks', explain: false },
  correlation:  { timeframe: '1M', symbols: [] },
  risk_monitor: { account_id: null, display_mode: 'pct' },
  ai_insights:  { categories: 'all', evidence_required: false },
  performance:  { time_range: '30d' },
  equity_curve: { time_range: '30d' },
  calendar:     { lookahead_hours: 12, impact_filter: 'High' },
  positions:    { account_id: null },
  watchlist:    { symbols: ['EURUSD', 'XAUUSD', 'NQ', 'US30', 'BTCUSD'] },
};

// Starter layout used when no layout exists
export const STARTER_LAYOUT = {
  name: 'Starter Terminal',
  is_default: true,
  panels: [
    { id: 'p1', type: 'market_wire',  col: 0, row: 0, w: 6, h: 4, is_locked: false, settings: {} },
    { id: 'p2', type: 'risk_monitor', col: 6, row: 0, w: 6, h: 3, is_locked: false, settings: {} },
    { id: 'p3', type: 'performance',  col: 0, row: 4, w: 6, h: 3, is_locked: false, settings: {} },
    { id: 'p4', type: 'ai_insights',  col: 6, row: 3, w: 6, h: 4, is_locked: false, settings: {} },
    { id: 'p5', type: 'watchlist',    col: 0, row: 7, w: 12, h: 2, is_locked: false, settings: {} },
  ]
};

export const GRID_COLS = 12;