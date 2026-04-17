-- ============================================
-- Traide Markets — Supabase Database Schema
-- ============================================
-- Run this in your Supabase SQL Editor
-- Project: ahmtkxybhvdwvxoioppy
-- ============================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- CORE TABLES
-- ============================================

-- Accounts (trading portfolios)
CREATE TABLE IF NOT EXISTS accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT DEFAULT 'Demo' CHECK (type IN ('Demo', 'Live', 'Paper')),
  size NUMERIC DEFAULT 0,
  demo_type TEXT CHECK (demo_type IN ('standard', 'prop', '2phase')),
  current_phase TEXT DEFAULT '1' CHECK (current_phase IN ('1', '2', 'funded')),
  is_funded BOOLEAN DEFAULT false,
  profit_target_phase1 NUMERIC,
  profit_target_phase2 NUMERIC,
  max_drawdown_percent NUMERIC,
  daily_drawdown_percent NUMERIC,
  trailing_drawdown BOOLEAN DEFAULT false,
  status TEXT DEFAULT 'Active' CHECK (status IN ('Active', 'Passed', 'Failed', 'Funded')),
  highest_balance NUMERIC,
  manual_breach BOOLEAN DEFAULT false,
  breach_reason TEXT,
  risk_per_trade NUMERIC,
  primary_market TEXT,
  timeframe TEXT,
  strategy TEXT
);

-- Trades
CREATE TABLE IF NOT EXISTS trades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id TEXT,
  symbol TEXT,
  asset_type TEXT CHECK (asset_type IN ('forex', 'indices', 'crypto', 'stocks', 'commodities')),
  direction TEXT CHECK (direction IN ('Long', 'Short')),
  status TEXT DEFAULT 'closed' CHECK (status IN ('open', 'closed')),
  trade_type TEXT CHECK (trade_type IN ('Scalp', 'Day Trade', 'Intraday', 'Position')),
  entry_price NUMERIC,
  exit_price NUMERIC,
  current_price NUMERIC,
  quantity NUMERIC,
  stop_loss NUMERIC,
  take_profit NUMERIC,
  pnl NUMERIC,
  unrealized_pnl NUMERIC,
  setup_type TEXT,
  timeframe TEXT,
  session TEXT CHECK (session IN ('Asian', 'London', 'New York', 'London/NY Overlap', 'Pre-Market', 'After-Hours')),
  reason_for_entry TEXT,
  entry_date TIMESTAMPTZ,
  exit_date TIMESTAMPTZ,
  notes TEXT,
  mistakes TEXT,
  emotions JSONB DEFAULT '[]',
  chart_image_url TEXT,
  tags JSONB DEFAULT '[]',
  rr_ratio NUMERIC,
  trade_quality TEXT CHECK (trade_quality IN ('A+', 'A', 'B', 'C', 'D')),
  checklist_completed JSONB DEFAULT '[]'
);

-- Checklist Items
CREATE TABLE IF NOT EXISTS checklist_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  category TEXT,
  "order" INTEGER DEFAULT 0,
  is_required BOOLEAN DEFAULT false,
  description TEXT
);

-- Emotion Logs
CREATE TABLE IF NOT EXISTS emotion_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  emotion TEXT,
  intensity INTEGER,
  trigger TEXT,
  context TEXT,
  notes TEXT,
  before_trade BOOLEAN DEFAULT false,
  trade_id TEXT,
  tags JSONB DEFAULT '[]'
);

-- Notes (Knowledge Base)
CREATE TABLE IF NOT EXISTS notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT,
  content TEXT,
  category TEXT,
  tags JSONB DEFAULT '[]',
  is_pinned BOOLEAN DEFAULT false,
  linked_trade_ids JSONB DEFAULT '[]',
  source TEXT,
  rating INTEGER
);

-- Learning Progress
CREATE TABLE IF NOT EXISTS learning_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  module_id TEXT,
  lesson_id TEXT,
  status TEXT DEFAULT 'not_started',
  score NUMERIC,
  completed_at TIMESTAMPTZ,
  notes TEXT
);

-- Learning Profiles
CREATE TABLE IF NOT EXISTS learning_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  skill_level TEXT,
  focus_areas JSONB DEFAULT '[]',
  strengths JSONB DEFAULT '[]',
  weaknesses JSONB DEFAULT '[]',
  goals JSONB DEFAULT '[]'
);

-- Dashboard Layouts
CREATE TABLE IF NOT EXISTS dashboard_layouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT,
  layout JSONB DEFAULT '{}',
  is_default BOOLEAN DEFAULT false
);

-- Alerts
CREATE TABLE IF NOT EXISTS alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT,
  symbol TEXT,
  condition TEXT,
  target_value NUMERIC,
  is_triggered BOOLEAN DEFAULT false,
  triggered_at TIMESTAMPTZ,
  message TEXT
);

-- ============================================
-- SOCIAL / COMMUNITY TABLES
-- ============================================

-- Posts
CREATE TABLE IF NOT EXISTS posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  content TEXT,
  type TEXT,
  tags JSONB DEFAULT '[]',
  image_url TEXT,
  trade_id TEXT,
  likes_count INTEGER DEFAULT 0,
  comments_count INTEGER DEFAULT 0,
  is_hidden BOOLEAN DEFAULT false,
  is_pinned BOOLEAN DEFAULT false
);

-- Comments
CREATE TABLE IF NOT EXISTS comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  post_id TEXT,
  user_email TEXT,
  content TEXT
);

-- Likes
CREATE TABLE IF NOT EXISTS likes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  post_id TEXT,
  user_email TEXT
);

-- Follows
CREATE TABLE IF NOT EXISTS follows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  follower_email TEXT,
  following_email TEXT
);

-- Muted Users
CREATE TABLE IF NOT EXISTS muted_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  user_email TEXT,
  muted_email TEXT
);

-- Muted Topics
CREATE TABLE IF NOT EXISTS muted_topics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  user_email TEXT,
  topic TEXT
);

-- Reports (Moderation)
CREATE TABLE IF NOT EXISTS reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  post_id TEXT,
  reason TEXT,
  details TEXT,
  status TEXT DEFAULT 'pending'
);

-- User profiles (for community features)
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE,
  full_name TEXT,
  avatar_url TEXT,
  bio TEXT,
  role TEXT DEFAULT 'user',
  trading_insights JSONB DEFAULT '{}'
);

-- ============================================
-- STRATEGY / BOT TABLES
-- ============================================

CREATE TABLE IF NOT EXISTS strategy_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT,
  description TEXT,
  parameters JSONB DEFAULT '{}',
  is_active BOOLEAN DEFAULT false
);

CREATE TABLE IF NOT EXISTS strategy_signals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  strategy_id TEXT,
  symbol TEXT,
  direction TEXT,
  timeframe TEXT,
  confidence NUMERIC,
  entry_price NUMERIC,
  stop_loss NUMERIC,
  take_profit NUMERIC,
  status TEXT DEFAULT 'active',
  notes TEXT
);

CREATE TABLE IF NOT EXISTS supply_demand_zones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  symbol TEXT,
  zone_type TEXT,
  timeframe TEXT,
  upper_price NUMERIC,
  lower_price NUMERIC,
  strength TEXT,
  status TEXT DEFAULT 'active',
  notes TEXT,
  chart_image_url TEXT
);

CREATE TABLE IF NOT EXISTS bot_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  strategy_id TEXT,
  status TEXT DEFAULT 'running',
  started_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  pnl NUMERIC,
  trades_count INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS bot_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  bot_run_id TEXT,
  symbol TEXT,
  direction TEXT,
  order_type TEXT,
  price NUMERIC,
  quantity NUMERIC,
  status TEXT DEFAULT 'pending'
);

CREATE TABLE IF NOT EXISTS bot_positions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  bot_run_id TEXT,
  symbol TEXT,
  direction TEXT,
  entry_price NUMERIC,
  current_price NUMERIC,
  quantity NUMERIC,
  pnl NUMERIC,
  status TEXT DEFAULT 'open'
);

CREATE TABLE IF NOT EXISTS bot_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  bot_run_id TEXT,
  action TEXT,
  details JSONB DEFAULT '{}'
);

-- ============================================
-- SOCIAL V2 TABLES
-- ============================================

CREATE TABLE IF NOT EXISTS social_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  content TEXT,
  room_id TEXT,
  type TEXT,
  attachments JSONB DEFAULT '[]',
  reactions JSONB DEFAULT '{}',
  is_pinned BOOLEAN DEFAULT false
);

CREATE TABLE IF NOT EXISTS social_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  post_id TEXT,
  content TEXT,
  parent_id TEXT
);

CREATE TABLE IF NOT EXISTS social_likes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  post_id TEXT,
  comment_id TEXT
);

CREATE TABLE IF NOT EXISTS social_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT,
  description TEXT,
  type TEXT DEFAULT 'public',
  members JSONB DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS social_bookmarks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  post_id TEXT
);

CREATE TABLE IF NOT EXISTS social_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT,
  message TEXT,
  data JSONB DEFAULT '{}',
  is_read BOOLEAN DEFAULT false,
  target_user TEXT
);

-- Additional tables
CREATE TABLE IF NOT EXISTS signal_ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  signal_id TEXT,
  rating INTEGER,
  comment TEXT
);

CREATE TABLE IF NOT EXISTS note_ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  note_id TEXT,
  rating INTEGER,
  comment TEXT
);

CREATE TABLE IF NOT EXISTS research_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT,
  url TEXT,
  type TEXT,
  description TEXT,
  tags JSONB DEFAULT '[]'
);

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================

-- Enable RLS on ALL tables
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOR tbl IN
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public'
    AND tablename IN (
      'accounts', 'trades', 'checklist_items', 'emotion_logs', 'notes',
      'learning_progress', 'learning_profiles', 'dashboard_layouts', 'alerts',
      'posts', 'comments', 'likes', 'follows', 'muted_users', 'muted_topics',
      'reports', 'profiles', 'strategy_configs', 'strategy_signals',
      'supply_demand_zones', 'bot_runs', 'bot_orders', 'bot_positions',
      'bot_audit_logs', 'social_posts', 'social_comments', 'social_likes',
      'social_rooms', 'social_bookmarks', 'social_notifications',
      'signal_ratings', 'note_ratings', 'research_sources'
    )
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
    
    -- Drop existing policies if any
    EXECUTE format('DROP POLICY IF EXISTS "Users can view own rows" ON public.%I', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "Users can insert own rows" ON public.%I', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "Users can update own rows" ON public.%I', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "Users can delete own rows" ON public.%I', tbl);
    
    -- Create RLS policies: users can only access rows where created_by matches their email
    EXECUTE format(
      'CREATE POLICY "Users can view own rows" ON public.%I FOR SELECT USING (user_id = auth.uid())',
      tbl
    );
    EXECUTE format(
      'CREATE POLICY "Users can insert own rows" ON public.%I FOR INSERT WITH CHECK (user_id = auth.uid())',
      tbl
    );
    EXECUTE format(
      'CREATE POLICY "Users can update own rows" ON public.%I FOR UPDATE USING (user_id = auth.uid())',
      tbl
    );
    EXECUTE format(
      'CREATE POLICY "Users can delete own rows" ON public.%I FOR DELETE USING (user_id = auth.uid())',
      tbl
    );
  END LOOP;
END $$;

-- Special case: Posts, Comments should be readable by all authenticated users
ALTER POLICY "Users can view own rows" ON public.posts RENAME TO "Users can view own posts";
DROP POLICY "Users can view own posts" ON public.posts;
CREATE POLICY "Authenticated users can view all posts" ON public.posts
  FOR SELECT USING (auth.role() = 'authenticated');

ALTER POLICY "Users can view own rows" ON public.comments RENAME TO "Users can view own comments";
DROP POLICY "Users can view own comments" ON public.comments;
CREATE POLICY "Authenticated users can view all comments" ON public.comments
  FOR SELECT USING (auth.role() = 'authenticated');

ALTER POLICY "Users can view own rows" ON public.likes RENAME TO "Users can view own likes";
DROP POLICY "Users can view own likes" ON public.likes;
CREATE POLICY "Authenticated users can view all likes" ON public.likes
  FOR SELECT USING (auth.role() = 'authenticated');

ALTER POLICY "Users can view own rows" ON public.profiles RENAME TO "Users can view own profiles";
DROP POLICY "Users can view own profiles" ON public.profiles;
CREATE POLICY "Authenticated users can view all profiles" ON public.profiles
  FOR SELECT USING (auth.role() = 'authenticated');

-- ============================================
-- UPDATED_AT TRIGGER
-- ============================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply trigger to all tables with updated_at
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOR tbl IN
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public'
    AND tablename IN (
      'accounts', 'trades', 'checklist_items', 'emotion_logs', 'notes',
      'learning_progress', 'learning_profiles', 'dashboard_layouts',
      'posts', 'reports', 'profiles', 'strategy_configs', 'strategy_signals',
      'supply_demand_zones', 'bot_runs', 'social_posts', 'social_rooms',
      'research_sources'
    )
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS update_%s_updated_at ON public.%I', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER update_%s_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()',
      tbl, tbl
    );
  END LOOP;
END $$;

-- ============================================
-- DONE
-- ============================================
-- After running this SQL:
-- 1. Go to Authentication > Settings in Supabase
-- 2. Make sure "Enable Email Signup" is ON
-- 3. Optionally disable "Confirm email" for faster testing
