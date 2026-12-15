// Postgres over a normal TCP connection pool (node-postgres). Works with Neon and with any
// other Postgres, so the server is not tied to one host.
import pg from 'pg';

// Keep DATE columns as 'YYYY-MM-DD' text. The default turns them into a local-midnight Date,
// which shifts the day for anyone east of UTC (Nairobi is UTC+3).
pg.types.setTypeParser(1082, (v) => v);

export function createPool(connectionString) {
  const pool = new pg.Pool({ connectionString, max: Number(process.env.DB_POOL_MAX) || 10, idleTimeoutMillis: 30_000 });
  // An idle connection dropped by the server must not crash the process.
  pool.on('error', (e) => console.error('[db] idle connection error:', e.message));
  return pool;
}

/** The db(text, params) -> rows function that server/core.js expects. */
export const queryFn = (pool) => async (text, params = []) => (await pool.query(text, params)).rows;
