// App entity -> Postgres table and access group. Must match db/schema.sql.
export default {
  "NSETrade": {
    "table": "nse_trade",
    "access": "owner"
  },
  "NSEWatchlist": {
    "table": "nse_watchlist",
    "access": "owner"
  },
  "Trade": {
    "table": "trade",
    "access": "owner"
  },
  "Account": {
    "table": "account",
    "access": "owner"
  },
  "ChecklistItem": {
    "table": "checklist_item",
    "access": "owner"
  },
  "EmotionLog": {
    "table": "emotion_log",
    "access": "owner"
  },
  "Note": {
    "table": "note",
    "access": "owner"
  },
  "LearningProgress": {
    "table": "learning_progress",
    "access": "owner"
  },
  "LearningProfile": {
    "table": "learning_profile",
    "access": "owner"
  },
  "SocialLike": {
    "table": "social_like",
    "access": "owner"
  },
  "SocialBookmark": {
    "table": "social_bookmark",
    "access": "owner"
  },
  "SocialNotification": {
    "table": "social_notification",
    "access": "owner"
  },
  "Follow": {
    "table": "follow",
    "access": "owner"
  },
  "Alert": {
    "table": "alert",
    "access": "owner"
  },
  "SignalRating": {
    "table": "signal_rating",
    "access": "owner"
  },
  "NoteRating": {
    "table": "note_rating",
    "access": "owner"
  },
  "MutedUser": {
    "table": "muted_user",
    "access": "owner"
  },
  "MutedTopic": {
    "table": "muted_topic",
    "access": "owner"
  },
  "DashboardLayout": {
    "table": "dashboard_layout",
    "access": "owner"
  },
  "SupplyDemandZone": {
    "table": "supply_demand_zone",
    "access": "owner"
  },
  "SocialPost": {
    "table": "social_post",
    "access": "open"
  },
  "SocialComment": {
    "table": "social_comment",
    "access": "open"
  },
  "SocialRoom": {
    "table": "social_room",
    "access": "open"
  },
  "ResearchSource": {
    "table": "research_source",
    "access": "open"
  },
  "Report": {
    "table": "report",
    "access": "open"
  },
  "StrategySignal": {
    "table": "strategy_signal",
    "access": "admin"
  },
  "StrategyConfig": {
    "table": "strategy_config",
    "access": "admin"
  },
  "BotRun": {
    "table": "bot_run",
    "access": "admin"
  },
  "BotOrder": {
    "table": "bot_order",
    "access": "admin"
  },
  "BotPosition": {
    "table": "bot_position",
    "access": "admin"
  },
  "BotAuditLog": {
    "table": "bot_audit_log",
    "access": "admin"
  }
};
