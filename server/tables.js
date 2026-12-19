// App entity -> Postgres table and access group. Must match db/migrations/.
const owner = {
  NSETrade: 'nse_trade', NSEWatchlist: 'nse_watchlist', WatchlistItem: 'watchlist_item', Trade: 'trade', Account: 'account',
  ChecklistItem: 'checklist_item', EmotionLog: 'emotion_log', Note: 'note', LearningProgress: 'learning_progress',
  LearningProfile: 'learning_profile', SocialLike: 'social_like', SocialBookmark: 'social_bookmark',
  SocialNotification: 'social_notification', Follow: 'follow', Alert: 'alert', SignalRating: 'signal_rating',
  NoteRating: 'note_rating', MutedUser: 'muted_user', MutedTopic: 'muted_topic', DashboardLayout: 'dashboard_layout',
  SupplyDemandZone: 'supply_demand_zone',
  // Help Center: which guided tours this user finished (db/migrations/0005_user_onboarding.sql).
  UserOnboarding: 'user_onboarding',
};
const open = {
  SocialPost: 'social_post', SocialComment: 'social_comment', SocialRoom: 'social_room',
  ResearchSource: 'research_source', Report: 'report',
  // Trading University content: admin-only writes, and non-admins only see published rows (core.js).
  CourseTrack: 'course_track', Lesson: 'lesson',
};
const admin = {
  StrategySignal: 'strategy_signal', StrategyConfig: 'strategy_config', BotRun: 'bot_run',
  BotOrder: 'bot_order', BotPosition: 'bot_position', BotAuditLog: 'bot_audit_log',
};

const TABLES = {};
for (const [access, group] of Object.entries({ owner, open, admin })) {
  for (const [name, table] of Object.entries(group)) TABLES[name] = { table, access };
}
export default TABLES;
