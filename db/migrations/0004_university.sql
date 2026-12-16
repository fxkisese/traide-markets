-- Trading University content in the database (CourseTrack, Lesson): open read, admin write.
-- Non-admins only ever receive status = 'published' rows (enforced in server/core.js).
--
-- created_by is nullable here, unlike the per-user tables: these rows are shared course content,
-- so deleting the admin account that wrote them must not delete the course with it.

create table if not exists course_track (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete set null,
  slug text not null unique,           -- e.g. nse, risk, fx, prop (lesson.track points here)
  title text,
  description text,
  color text,                          -- emerald | rose | blue | amber | cyan | purple
  path text,                           -- nse | forex | both: which learner path shows it
  sort_order double precision,
  status text default 'draft',         -- draft | published (anything else counts as draft)
  extra jsonb not null default '{}'
);
create index if not exists course_track_sort_idx on course_track (sort_order);

create table if not exists lesson (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text references app_user(email) on update cascade on delete set null,
  slug text not null unique,           -- the old curriculum ids (nse-1, risk-2...) so learning_progress still matches
  track text,                          -- course_track.slug
  title text,
  summary text,
  level text,                          -- Beginner | Intermediate | Advanced
  minutes double precision,
  xp double precision,
  sort_order double precision,
  status text default 'draft',         -- draft | published
  sections jsonb not null default '[]', -- [{ h, blocks: [{ type, ... }] }]
  quiz jsonb not null default '[]',     -- [{ q, options, answer, explanation, image? }]
  sources jsonb not null default '[]',  -- [{ title, url, kind }]
  extra jsonb not null default '{}'
);
create index if not exists lesson_track_sort_idx on lesson (track, sort_order);

create trigger course_track_touch before update on course_track for each row execute function touch_updated_date();
create trigger lesson_touch before update on lesson for each row execute function touch_updated_date();
