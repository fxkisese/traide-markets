// Loads settings from env files without overwriting variables that are already set
// (so a real environment, such as systemd on a server, always wins over a file).
//   ENV_FILE=path  -> only that file (used by the tests to point at a Neon dev branch)
//   otherwise      -> .env.local, then .env (both optional, both gitignored)
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function loadEnv() {
  const files = process.env.ENV_FILE ? [process.env.ENV_FILE] : ['.env.local', '.env'];
  for (const f of files) {
    const file = path.resolve(ROOT, f);
    if (!existsSync(file)) {
      if (process.env.ENV_FILE) throw new Error(`ENV_FILE ${f} does not exist.`);
      continue;
    }
    for (const [k, v] of Object.entries(parseEnv(readFileSync(file, 'utf8')))) {
      if (process.env[k] === undefined) process.env[k] = v;
    }
  }
}

export function requireDatabaseUrl() {
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.');
    process.exit(1);
  }
  return process.env.DATABASE_URL;
}
