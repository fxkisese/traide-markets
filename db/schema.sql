-- Traide Markets: database structure for Neon (PostgreSQL 15+). Works on any Postgres.
-- Creates 31 empty tables matching the app's data model (src/api/base44Client.js), plus app_user.
-- Safe to run more than once. In Neon: open your project, go to SQL Editor, paste this whole file, and click Run.

create extension if not exists pgcrypto;

-- Access groups (enforced by the backend API, not by the browser):
--   owner : each row is private to the user in created_by
--   open  : readable by every signed-in user; writable by its creator or an admin
--   admin : admins only

create table if not exists app_user (
  id text primary key default gen_random_uuid()::text,
  email text not null unique,
  full_name text,
  role text not null default 'user' check (role in ('user','admin')),
  username text unique,
  bio text,
  profile_picture text,
  settings jsonb not null default '{}',
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);

-- NSETrade (owner)
create table if not exists nse_trade (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade not null,
  ticker text,
  company_name text,
  action text,
  quantity integer,
  price_kes numeric(18,4),
  total_value_kes numeric(18,4),
  brokerage_fee_kes numeric(18,4),
  executed_via text,
  trade_date date,
  reasoning text,
  emotion_tag text,
  lesson_learned text,
  status text,
  exit_price_kes numeric(18,4),
  pnl_kes numeric(18,4)
);
create index if not exists nse_trade_created_by_idx on nse_trade (created_by, created_date desc);

-- NSEWatchlist (owner)
create table if not exists nse_watchlist (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade not null,
  ticker text,
  company_name text,
  alert_price_kes numeric(18,4),
  notes text
);
create index if not exists nse_watchlist_created_by_idx on nse_watchlist (created_by, created_date desc);

-- Trade (owner)
create table if not exists trade (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade not null,
  account_id text,
  symbol text,
  asset_type text,
  direction text,
  status text,
  trade_type text,
  entry_price numeric(18,4),
  exit_price numeric(18,4),
  quantity integer,
  stop_loss numeric(18,4),
  take_profit numeric(18,4),
  pnl numeric(18,4),
  unrealized_pnl numeric(18,4),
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
  rr_ratio numeric(18,4),
  trade_quality text,
  checklist_completed boolean not null default false
);
create index if not exists trade_created_by_idx on trade (created_by, created_date desc);
create index if not exists trade_account_id_idx on trade (account_id);

-- Account (owner)
create table if not exists account (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade not null,
  name text,
  type text,
  size numeric(18,4),
  demo_type text,
  current_phase text,
  is_funded boolean not null default false,
  profit_target_phase1 numeric(18,4),
  profit_target_phase2 numeric(18,4),
  max_drawdown_percent numeric(18,4),
  daily_drawdown_percent numeric(18,4),
  trailing_drawdown boolean not null default false,
  status text,
  highest_balance numeric(18,4)
);
create index if not exists account_created_by_idx on account (created_by, created_date desc);

-- ChecklistItem (owner)
create table if not exists checklist_item (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade not null,
  label text,
  category text,
  "order" integer,
  is_active boolean not null default false
);
create index if not exists checklist_item_created_by_idx on checklist_item (created_by, created_date desc);

-- EmotionLog (owner)
create table if not exists emotion_log (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade not null,
  "date" date,
  pre_trade_emotion text,
  during_trade_emotion text,
  post_trade_emotion text,
  intensity integer,
  notes text,
  triggers text[] not null default '{}',
  physical_symptoms text[] not null default '{}'
);
create index if not exists emotion_log_created_by_idx on emotion_log (created_by, created_date desc);

-- Note (owner)
create table if not exists note (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade not null,
  title text,
  content text,
  tags text[] not null default '{}',
  type text,
  rating numeric(18,4),
  rating_count integer,
  reference_count integer,
  keywords text[] not null default '{}'
);
create index if not exists note_created_by_idx on note (created_by, created_date desc);

-- LearningProgress (owner)
create table if not exists learning_progress (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade not null,
  lesson_id text,
  track text,
  status text,
  xp integer,
  quiz_score integer
);
create index if not exists learning_progress_created_by_idx on learning_progress (created_by, created_date desc);

-- LearningProfile (owner)
create table if not exists learning_profile (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade not null,
  market text,
  region text,
  goal text,
  difficulty text,
  streak integer,
  total_xp integer
);
create index if not exists learning_profile_created_by_idx on learning_profile (created_by, created_date desc);

-- SocialLike (owner)
create table if not exists social_like (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade not null,
  user_email text,
  post_id text
);
create index if not exists social_like_created_by_idx on social_like (created_by, created_date desc);
create index if not exists social_like_post_id_idx on social_like (post_id);

-- SocialBookmark (owner)
create table if not exists social_bookmark (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade not null,
  user_email text,
  post_id text
);
create index if not exists social_bookmark_created_by_idx on social_bookmark (created_by, created_date desc);
create index if not exists social_bookmark_post_id_idx on social_bookmark (post_id);

-- SocialNotification (owner)
create table if not exists social_notification (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade not null,
  user_email text,
  type text,
  actor_email text,
  content text,
  "read" boolean not null default false
);
create index if not exists social_notification_created_by_idx on social_notification (created_by, created_date desc);

-- Follow (owner)
create table if not exists follow (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade not null,
  follower_email text,
  following_email text
);
create index if not exists follow_created_by_idx on follow (created_by, created_date desc);

-- Alert (owner)
create table if not exists alert (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade not null,
  user_email text,
  alert_type text,
  symbol text,
  condition text,
  threshold numeric(18,4),
  is_active boolean not null default false,
  notification_type text,
  confidence_min integer
);
create index if not exists alert_created_by_idx on alert (created_by, created_date desc);

-- SignalRating (owner)
create table if not exists signal_rating (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade not null,
  user_email text,
  signal_id text,
  rating numeric(18,4)
);
create index if not exists signal_rating_created_by_idx on signal_rating (created_by, created_date desc);
create index if not exists signal_rating_signal_id_idx on signal_rating (signal_id);

-- NoteRating (owner)
create table if not exists note_rating (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade not null,
  user_email text,
  note_id text,
  rating numeric(18,4)
);
create index if not exists note_rating_created_by_idx on note_rating (created_by, created_date desc);
create index if not exists note_rating_note_id_idx on note_rating (note_id);

-- MutedUser (owner)
create table if not exists muted_user (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade not null,
  user_email text,
  muted_email text
);
create index if not exists muted_user_created_by_idx on muted_user (created_by, created_date desc);

-- MutedTopic (owner)
create table if not exists muted_topic (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade not null,
  user_email text,
  topic text
);
create index if not exists muted_topic_created_by_idx on muted_topic (created_by, created_date desc);

-- DashboardLayout (owner)
create table if not exists dashboard_layout (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade not null,
  user_email text,
  name text,
  panels text[] not null default '{}',
  is_default boolean not null default false
);
create index if not exists dashboard_layout_created_by_idx on dashboard_layout (created_by, created_date desc);

-- SupplyDemandZone (owner)
create table if not exists supply_demand_zone (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade not null,
  symbol text,
  type text,
  price_low numeric(18,4),
  price_high numeric(18,4),
  "date" date,
  timeframe text,
  status text,
  source text
);
create index if not exists supply_demand_zone_created_by_idx on supply_demand_zone (created_by, created_date desc);

-- SocialPost (open)
create table if not exists social_post (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade not null,
  user_email text,
  content text,
  type text,
  trade_data jsonb,
  hashtags text[] not null default '{}',
  likes_count integer,
  reposts_count integer,
  comments_count integer,
  bookmarks_count integer,
  views_count integer,
  ai_labels text[] not null default '{}'
);
create index if not exists social_post_created_by_idx on social_post (created_by, created_date desc);

-- SocialComment (open)
create table if not exists social_comment (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade not null,
  post_id text,
  user_email text,
  content text,
  likes_count integer,
  is_pinned boolean not null default false
);
create index if not exists social_comment_created_by_idx on social_comment (created_by, created_date desc);
create index if not exists social_comment_post_id_idx on social_comment (post_id);

-- SocialRoom (open)
create table if not exists social_room (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade not null,
  name text,
  description text,
  type text,
  creator_email text,
  members_count integer
);
create index if not exists social_room_created_by_idx on social_room (created_by, created_date desc);

-- ResearchSource (open)
create table if not exists research_source (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade not null,
  title text,
  url text,
  publisher text,
  topic text,
  credibility text
);
create index if not exists research_source_created_by_idx on research_source (created_by, created_date desc);

-- Report (open)
create table if not exists report (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade not null,
  reporter_email text,
  post_id text,
  reason text,
  details text,
  status text
);
create index if not exists report_created_by_idx on report (created_by, created_date desc);
create index if not exists report_post_id_idx on report (post_id);

-- StrategySignal (admin)
create table if not exists strategy_signal (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade,
  symbol text,
  direction text,
  strategy text,
  confidence integer,
  price numeric(18,4),
  timeframe text,
  status text,
  reason text
);
create index if not exists strategy_signal_created_by_idx on strategy_signal (created_by, created_date desc);

-- StrategyConfig (admin)
create table if not exists strategy_config (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade,
  name text,
  enabled boolean not null default false,
  symbols text[] not null default '{}',
  risk_percent numeric(18,4),
  max_positions integer,
  params jsonb
);
create index if not exists strategy_config_created_by_idx on strategy_config (created_by, created_date desc);

-- BotRun (admin)
create table if not exists bot_run (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade,
  status text,
  started_at timestamptz,
  ended_at timestamptz,
  mode text,
  summary text
);
create index if not exists bot_run_created_by_idx on bot_run (created_by, created_date desc);

-- BotOrder (admin)
create table if not exists bot_order (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade,
  run_id text,
  symbol text,
  side text,
  quantity integer,
  price numeric(18,4),
  status text,
  filled_at timestamptz
);
create index if not exists bot_order_created_by_idx on bot_order (created_by, created_date desc);
create index if not exists bot_order_run_id_idx on bot_order (run_id);

-- BotPosition (admin)
create table if not exists bot_position (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade,
  symbol text,
  side text,
  quantity integer,
  entry_price numeric(18,4),
  current_price numeric(18,4),
  unrealized_pnl numeric(18,4),
  status text
);
create index if not exists bot_position_created_by_idx on bot_position (created_by, created_date desc);

-- BotAuditLog (admin)
create table if not exists bot_audit_log (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete cascade,
  run_id text,
  action text,
  level text,
  payload jsonb,
  "timestamp" timestamptz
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

-- Least-privilege role for the backend API. Set its password separately:
--   alter role traide_api password '...';   (keep it secret: never commit it)
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'traide_api') then
    create role traide_api login;
  end if;
end $$;
grant usage on schema public to traide_api;
grant select, insert, update, delete on all tables in schema public to traide_api;
