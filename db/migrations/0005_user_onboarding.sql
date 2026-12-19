-- UserOnboarding (owner): progress through the built-in user guide (Help Center tours).
-- One row per user. Until this migration runs, the app keeps guide progress in the browser
-- (localStorage) only, so nothing breaks before it is applied.
--
-- Who can see a row: like every "owner" table, the API only ever reads and writes rows whose
-- created_by is the signed-in user's email (server/core.js readScope and writable). That is
-- this app's row-level rule; there are no Postgres RLS policies because the browser never
-- talks to the database directly. created_by plays the role of user_id.
--
--   completed_tours   : ids of finished tours (see src/guide/tours.js), e.g. {welcome,log-trade}
--   current_tour      : the tour in progress, so it resumes after a refresh; null when none
--   current_step      : 0-based step index within current_tour
--   welcome_dismissed : true once the welcome tour was finished or skipped (it then never auto-starts)
--   updated_at        : set by the app on every save
create table if not exists user_onboarding (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  completed_tours text[] not null default '{}',
  current_tour text,
  current_step double precision,
  welcome_dismissed boolean not null default false,
  updated_at timestamptz,
  extra jsonb not null default '{}'
);
create unique index if not exists user_onboarding_created_by_idx on user_onboarding (created_by);
