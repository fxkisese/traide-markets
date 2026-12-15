// Applies db/migrations/*.sql in name order, each once, each in its own transaction.
// Applied files are recorded in schema_migrations. Usage: npm run migrate
//
// To change the schema later, add a new file such as 0002_add_trade_tags.sql.
// Never edit a migration that has already run on a database: add a new one.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { ROOT, loadEnv, requireDatabaseUrl } from './env.js';
import { createPool } from './db.js';

const DIR = path.join(ROOT, 'db', 'migrations');

export async function migrate(pool, { log = console.log } = {}) {
  await pool.query(`create table if not exists schema_migrations (
    name text primary key, checksum text not null, applied_at timestamptz not null default now())`);
  const done = new Map((await pool.query('select name, checksum from schema_migrations')).rows.map((r) => [r.name, r.checksum]));
  const files = readdirSync(DIR).filter((f) => /^\d+_.+\.sql$/.test(f)).sort();
  let applied = 0;
  for (const file of files) {
    const sql = readFileSync(path.join(DIR, file), 'utf8');
    const checksum = createHash('sha256').update(sql.replace(/\r\n/g, '\n')).digest('hex');
    if (done.has(file)) {
      if (done.get(file) !== checksum) log(`! ${file} changed after it was applied. Put schema changes in a new migration file.`);
      continue;
    }
    const client = await pool.connect();
    try {
      await client.query('begin');
      await client.query(sql);
      await client.query('insert into schema_migrations (name, checksum) values ($1, $2)', [file, checksum]);
      await client.query('commit');
      log(`applied ${file}`);
      applied++;
    } catch (e) {
      await client.query('rollback').catch(() => {});
      throw new Error(`${file} failed: ${e.message}`);
    } finally {
      client.release();
    }
  }
  log(applied ? `${applied} migration(s) applied.` : 'Database is up to date.');
  return applied;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  loadEnv();
  const pool = createPool(requireDatabaseUrl());
  migrate(pool)
    .catch((e) => { console.error(e.message); process.exitCode = 1; })
    .finally(() => pool.end());
}
