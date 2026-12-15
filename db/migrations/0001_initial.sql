-- Traide Markets: database structure for Neon (PostgreSQL 15+). Works on any Postgres.
-- Creates the 31 app tables, plus accounts (app_user) and sign-in sessions (app_session).
-- Written with "if not exists", so it is also safe on a database that already has these tables.
-- Applied by "npm run migrate" (server/migrate.js), which records it in schema_migrations.
--
-- Access groups (enforced by the API server, never by the browser):
--   owner : each row is private to the user in created_by
--   open  : readable by every signed-in user; changed only by its creator or an admin
--   admin : admins only
--
-- Every app table has an "extra" column: fields the app saves that have no column of their own
-- are kept there, so nothing the app writes is lost.

create table if not exists app_user (
  id text primary key default gen_random_uuid()::text,
  email text not null unique check (email = lower(email)),
  password_hash text not null,
  full_name text,
  role text not null default 'user' check (role in ('user','admin')),
  username text unique,
  bio text,
  profile_picture text,
  settings jsonb not null default '{}',
  failed_logins integer not null default 0,
  locked_until timestamptz,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);

-- Sign-in sessions. Only a SHA-256 hash of each session token is stored.
create table if not exists app_session (
  token_hash text primary key,
  user_id text not null references app_user(id) on delete cascade,
  created_date timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists app_session_user_idx on app_session (user_id);
create index if not exists app_session_expires_idx on app_session (expires_at);

-- NSETrade (owner)
create table if not exists nse_trade (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  ticker text,
  company_name text,
  action text,
  quantity double precision,
  price_kes double precision,
  total_value_kes double precision,
  brokerage_fee_kes double precision,
  executed_via text,
  trade_date date,
  reasoning text,
  emotion_tag text,
  lesson_learned text,
  status text,
  exit_price_kes double precision,
  pnl_kes double precision,
  extra jsonb not null default '{}'
);
create index if not exists nse_trade_created_by_idx on nse_trade (created_by, created_date desc);

-- NSEWatchlist (owner)
create table if not exists nse_watchlist (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  ticker text,
  company_name text,
  alert_price_kes double precision,
  notes text,
  extra jsonb not null default '{}'
);
create index if not exists nse_watchlist_created_by_idx on nse_watchlist (created_by, created_date desc);

-- Trade (owner)
create table if not exists trade (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  account_id text,
  symbol text,
  asset_type text,
  direction text,
  status text,
  trade_type text,
  entry_price double precision,
  exit_price double precision,
  quantity double precision,
  stop_loss double precision,
  take_profit double precision,
  pnl double precision,
  unrealized_pnl double precision,
  setup_type text,
  timeframe text,
  session text,
  reason_for_entry text,
  entry_date timestamptz,
  exit_date timestamptz,
  notes text,
  mistakes text,
  emotions text,
  tags text[] not null default '{}',
  rr_ratio double precision,
  trade_quality text,
  checklist_completed boolean not null default false,
  extra jsonb not null default '{}'
);
create index if not exists trade_created_by_idx on trade (created_by, created_date desc);
create index if not exists trade_account_id_idx on trade (account_id);

-- Account (owner)
create table if not exists account (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  name text,
  type text,
  size double precision,
  demo_type text,
  current_phase text,
  is_funded boolean not null default false,
  profit_target_phase1 double precision,
  profit_target_phase2 double precision,
  max_drawdown_percent double precision,
  daily_drawdown_percent double precision,
  trailing_drawdown boolean not null default false,
  status text,
  highest_balance double precision,
  extra jsonb not null default '{}'
);
create index if not exists account_created_by_idx on account (created_by, created_date desc);

-- ChecklistItem (owner)
create table if not exists checklist_item (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  label text,
  category text,
  "order" double precision,
  is_active boolean not null default false,
  extra jsonb not null default '{}'
);
create index if not exists checklist_item_created_by_idx on checklist_item (created_by, created_date desc);

-- EmotionLog (owner)
create table if not exists emotion_log (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  "date" date,
  pre_trade_emotion text,
  during_trade_emotion text,
  post_trade_emotion text,
  intensity double precision,
  notes text,
  triggers text[] not null default '{}',
  physical_symptoms text[] not null default '{}',
  extra jsonb not null default '{}'
);
create index if not exists emotion_log_created_by_idx on emotion_log (created_by, created_date desc);

-- Note (owner)
create table if not exists note (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  title text,
  content text,
  tags text[] not null default '{}',
  type text,
  rating double precision,
  rating_count double precision,
  reference_count double precision,
  keywords text[] not null default '{}',
  extra jsonb not null default '{}'
);
create index if not exists note_created_by_idx on note (created_by, created_date desc);

-- LearningProgress (owner)
create table if not exists learning_progress (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  lesson_id text,
  track text,
  status text,
  xp double precision,
  quiz_score double precision,
  extra jsonb not null default '{}'
);
create index if not exists learning_progress_created_by_idx on learning_progress (created_by, created_date desc);

-- LearningProfile (owner)
create table if not exists learning_profile (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  market text,
  region text,
  goal text,
  difficulty text,
  streak double precision,
  total_xp double precision,
  extra jsonb not null default '{}'
);
create index if not exists learning_profile_created_by_idx on learning_profile (created_by, created_date desc);

-- SocialLike (owner)
create table if not exists social_like (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  user_email text,
  post_id text,
  extra jsonb not null default '{}'
);
create index if not exists social_like_created_by_idx on social_like (created_by, created_date desc);
create index if not exists social_like_post_id_idx on social_like (post_id);

-- SocialBookmark (owner)
create table if not exists social_bookmark (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  user_email text,
  post_id text,
  extra jsonb not null default '{}'
);
create index if not exists social_bookmark_created_by_idx on social_bookmark (created_by, created_date desc);
create index if not exists social_bookmark_post_id_idx on social_bookmark (post_id);

-- SocialNotification (owner)
create table if not exists social_notification (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  user_email text,
  type text,
  actor_email text,
  content text,
  "read" boolean not null default false,
  extra jsonb not null default '{}'
);
create index if not exists social_notification_created_by_idx on social_notification (created_by, created_date desc);

-- Follow (owner)
create table if not exists follow (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  follower_email text,
  following_email text,
  extra jsonb not null default '{}'
);
create index if not exists follow_created_by_idx on follow (created_by, created_date desc);

-- Alert (owner)
create table if not exists alert (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  user_email text,
  alert_type text,
  symbol text,
  condition text,
  threshold double precision,
  is_active boolean not null default false,
  notification_type text,
  confidence_min double precision,
  extra jsonb not null default '{}'
);
create index if not exists alert_created_by_idx on alert (created_by, created_date desc);

-- SignalRating (owner)
create table if not exists signal_rating (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  user_email text,
  signal_id text,
  rating double precision,
  extra jsonb not null default '{}'
);
create index if not exists signal_rating_created_by_idx on signal_rating (created_by, created_date desc);
create index if not exists signal_rating_signal_id_idx on signal_rating (signal_id);

-- NoteRating (owner)
create table if not exists note_rating (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  user_email text,
  note_id text,
  rating double precision,
  extra jsonb not null default '{}'
);
create index if not exists note_rating_created_by_idx on note_rating (created_by, created_date desc);
create index if not exists note_rating_note_id_idx on note_rating (note_id);

-- MutedUser (owner)
create table if not exists muted_user (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  user_email text,
  muted_email text,
  extra jsonb not null default '{}'
);
create index if not exists muted_user_created_by_idx on muted_user (created_by, created_date desc);

-- MutedTopic (owner)
create table if not exists muted_topic (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  user_email text,
  topic text,
  extra jsonb not null default '{}'
);
create index if not exists muted_topic_created_by_idx on muted_topic (created_by, created_date desc);

-- DashboardLayout (owner)
create table if not exists dashboard_layout (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  user_email text,
  name text,
  panels text[] not null default '{}',
  is_default boolean not null default false,
  extra jsonb not null default '{}'
);
create index if not exists dashboard_layout_created_by_idx on dashboard_layout (created_by, created_date desc);

-- SupplyDemandZone (owner)
create table if not exists supply_demand_zone (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  symbol text,
  type text,
  price_low double precision,
  price_high double precision,
  "date" date,
  timeframe text,
  status text,
  source text,
  extra jsonb not null default '{}'
);
create index if not exists supply_demand_zone_created_by_idx on supply_demand_zone (created_by, created_date desc);

-- SocialPost (open)
create table if not exists social_post (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  user_email text,
  content text,
  type text,
  trade_data jsonb,
  hashtags text[] not null default '{}',
  likes_count double precision,
  reposts_count double precision,
  comments_count double precision,
  bookmarks_count double precision,
  views_count double precision,
  ai_labels text[] not null default '{}',
  extra jsonb not null default '{}'
);
create index if not exists social_post_created_by_idx on social_post (created_by, created_date desc);

-- SocialComment (open)
create table if not exists social_comment (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  post_id text,
  user_email text,
  content text,
  likes_count double precision,
  is_pinned boolean not null default false,
  extra jsonb not null default '{}'
);
create index if not exists social_comment_created_by_idx on social_comment (created_by, created_date desc);
create index if not exists social_comment_post_id_idx on social_comment (post_id);

-- SocialRoom (open)
create table if not exists social_room (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  name text,
  description text,
  type text,
  creator_email text,
  members_count double precision,
  extra jsonb not null default '{}'
);
create index if not exists social_room_created_by_idx on social_room (created_by, created_date desc);

-- ResearchSource (open)
create table if not exists research_source (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  title text,
  url text,
  publisher text,
  topic text,
  credibility text,
  extra jsonb not null default '{}'
);
create index if not exists research_source_created_by_idx on research_source (created_by, created_date desc);

-- Report (open)
create table if not exists report (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  reporter_email text,
  post_id text,
  reason text,
  details text,
  status text,
  extra jsonb not null default '{}'
);
create index if not exists report_created_by_idx on report (created_by, created_date desc);
create index if not exists report_post_id_idx on report (post_id);

-- StrategySignal (admin)
create table if not exists strategy_signal (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  symbol text,
  direction text,
  strategy text,
  confidence double precision,
  price double precision,
  timeframe text,
  status text,
  reason text,
  extra jsonb not null default '{}'
);
create index if not exists strategy_signal_created_by_idx on strategy_signal (created_by, created_date desc);

-- StrategyConfig (admin)
create table if not exists strategy_config (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  name text,
  enabled boolean not null default false,
  symbols text[] not null default '{}',
  risk_percent double precision,
  max_positions double precision,
  params jsonb,
  extra jsonb not null default '{}'
);
create index if not exists strategy_config_created_by_idx on strategy_config (created_by, created_date desc);

-- BotRun (admin)
create table if not exists bot_run (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  status text,
  started_at timestamptz,
  ended_at timestamptz,
  mode text,
  summary text,
  extra jsonb not null default '{}'
);
create index if not exists bot_run_created_by_idx on bot_run (created_by, created_date desc);

-- BotOrder (admin)
create table if not exists bot_order (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  run_id text,
  symbol text,
  side text,
  quantity double precision,
  price double precision,
  status text,
  filled_at timestamptz,
  extra jsonb not null default '{}'
);
create index if not exists bot_order_created_by_idx on bot_order (created_by, created_date desc);
create index if not exists bot_order_run_id_idx on bot_order (run_id);

-- BotPosition (admin)
create table if not exists bot_position (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  symbol text,
  side text,
  quantity double precision,
  entry_price double precision,
  current_price double precision,
  unrealized_pnl double precision,
  status text,
  extra jsonb not null default '{}'
);
create index if not exists bot_position_created_by_idx on bot_position (created_by, created_date desc);

-- BotAuditLog (admin)
create table if not exists bot_audit_log (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  run_id text,
  action text,
  level text,
  payload jsonb,
  "timestamp" timestamptz,
  extra jsonb not null default '{}'
);
create index if not exists bot_audit_log_created_by_idx on bot_audit_log (created_by, created_date desc);
create index if not exists bot_audit_log_run_id_idx on bot_audit_log (run_id);

-- Keep updated_date current on every change.
create or replace function touch_updated_date() returns trigger language plpgsql as $$
begin new.updated_date := now(); return new; end $$;

do $$ declare t text; begin
  for t in select table_name from information_schema.columns
           where table_schema = 'public' and column_name = 'updated_date' loop
    execute format('drop trigger if exists %I_touch on %I', t, t);
    execute format('create trigger %I_touch before update on %I for each row execute function touch_updated_date()', t, t);
  end loop;
end $$;

-- Last market prices fetched from EODHD (server/market.js), so restarts do not spend API calls.
-- The server also creates this table by itself if it is missing.
create table if not exists market_cache (
  key text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
