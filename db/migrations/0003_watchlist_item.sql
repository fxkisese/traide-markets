-- WatchlistItem (owner): the dashboard watchlist, for any instrument type (indices, stocks,
-- forex, commodities, crypto, Nairobi stocks). The older nse_watchlist stays as it is; the
-- dashboard shows both.
--   symbol      : the app's instrument key (e.g. US500, EURUSD, SCOM, or P:<Pyth symbol>)
--   asset_class : indices | stocks | forex | commodities | crypto
create table if not exists watchlist_item (
  id text primary key default gen_random_uuid()::text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text not null references app_user(email) on update cascade on delete cascade,
  symbol text not null,
  name text,
  label text,
  asset_class text,
  market text,
  alert_price double precision,
  notes text,
  sort_order double precision,
  extra jsonb not null default '{}'
);
create index if not exists watchlist_item_created_by_idx on watchlist_item (created_by, created_date desc);
create unique index if not exists watchlist_item_user_symbol_idx on watchlist_item (created_by, symbol);
