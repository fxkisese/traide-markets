import {
  LayoutDashboard, MonitorDot, BookOpenText, BarChart3, ShieldCheck, Landmark, GraduationCap, Library, ListChecks,
  Brain, Bot, Globe2, ScanSearch, FlaskConical, Boxes, Gauge, Users, Compass, UserCircle2, Flag, Cpu, Import, Share2, LifeBuoy,
} from 'lucide-react';

export const NAV = [
  { group: 'Command', items: [
    { path: '/', label: 'Home', icon: LayoutDashboard, desc: 'Command centre dashboard' },
    { path: '/Terminal', label: 'Terminal', icon: MonitorDot, desc: 'Live market grid, movers, wire' },
  ] },
  { group: 'Kenya', items: [
    { path: '/NSEHub', label: 'NSE Hub', icon: Landmark, desc: 'Academy, signals, portfolio, community', badge: 'KE' },
    { path: '/StockAnalyzer', label: 'Stock Analyzer', icon: Gauge, desc: 'Fundamental scoring engine' },
  ] },
  { group: 'Execution', items: [
    { path: '/Journal', label: 'Journal', icon: BookOpenText, desc: 'Trade logging with AI analysis' },
    { path: '/Analytics', label: 'Analytics', icon: BarChart3, desc: 'Performance and strategy breakdown' },
    { path: '/Compliance', label: 'Compliance', icon: ShieldCheck, desc: 'Rule adherence and health score' },
    { path: '/Checklist', label: 'Checklist', icon: ListChecks, desc: 'Pre-trade checklist engine' },
  ] },
  { group: 'Intelligence', items: [
    { path: '/MarketsInsight', label: 'Markets Insight', icon: Globe2, desc: 'Global macro and narratives' },
    { path: '/MarketAnalyzer', label: 'Market Analyzer', icon: ScanSearch, desc: 'Deep symbol analysis' },
    { path: '/IntelligenceLab', label: 'Intelligence Lab', icon: FlaskConical, desc: 'Macro drivers and cross-asset panels' },
    { path: '/TradingOS', label: 'Trading OS', icon: Boxes, desc: 'Modular operating system panels' },
  ] },
  { group: 'Mind', items: [
    { path: '/Psychology', label: 'Psychology', icon: Brain, desc: 'Emotion tracking and tilt analysis' },
    { path: '/Coach', label: 'Coach AI', icon: Bot, desc: 'AI trading mentor chat', badge: 'AI' },
  ] },
  { group: 'Learn', items: [
    { path: '/TradingUniversity', label: 'University', icon: GraduationCap, desc: 'Curriculum, practice, playbooks, research' },
    { path: '/KnowledgeBase', label: 'Knowledge', icon: Library, desc: 'Notes and research library' },
    { path: '/guide', label: 'Help Center', icon: LifeBuoy, desc: 'Guided tours and how-to for every feature' },
  ] },
  { group: 'Social', items: [
    { path: '/Community', label: 'Community', icon: Users, desc: 'Social feed, signals, rooms' },
    { path: '/Discovery', label: 'Discovery', icon: Compass, desc: 'Trader and room recommendations' },
  ] },
  { group: 'Account', items: [
    { path: '/Profile', label: 'Profile', icon: UserCircle2, desc: 'Trader dossier, DNA, data export' },
    { path: '/Migration', label: 'Migration', icon: Import, desc: 'Import data from another journal' },
    { path: '/ShareCode', label: 'Share Code', icon: Share2, desc: 'Copy the app blueprint to share' },
  ] },
  { group: 'Admin', admin: true, items: [
    { path: '/Moderation', label: 'Moderation', icon: Flag, desc: 'Admin content moderation' },
    { path: '/StrategyEngine', label: 'Strategy Engine', icon: Cpu, desc: 'Admin automation and bot controls' },
  ] },
];

export const ALL_ROUTES = NAV.flatMap((g) => g.items.map((i) => ({ ...i, group: g.group, admin: g.admin })));
