/**
 * Small key-value store over the market_cache table, shared by the market-data services
 * (prices, economic calendar, news). Values are JSON. Everything saved here is public market
 * data, never user data, so serverless instances and restarts can share it.
 *
 * prefix keeps a separate set of keys (the e2e tests use one so they never touch real data).
 */
export function createCache(db, prefix = '') {
  let tableReady = null;
  const ensureTable = () => (tableReady ??= db(
    `create table if not exists market_cache (key text primary key, data jsonb not null, updated_at timestamptz not null default now())`, [],
  ).catch((e) => { tableReady = null; throw e; }));
  return {
    load: async (key) => { await ensureTable(); return (await db(`select data from market_cache where key = $1`, [prefix + key]))[0]?.data ?? null; },
    save: async (key, data) => {
      await ensureTable();
      await db(`insert into market_cache (key, data, updated_at) values ($1, $2, now())
                on conflict (key) do update set data = excluded.data, updated_at = now()`, [prefix + key, JSON.stringify(data)]);
    },
  };
}
