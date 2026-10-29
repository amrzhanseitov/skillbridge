import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import type { Db, Queryable } from './pool.js';
import { withTransaction } from './pool.js';

const MIGRATIONS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations');

/** Any fixed number shared by every runner: the transaction-scoped advisory lock that serialises them. */
const MIGRATIONS_LOCK_KEY = 20_260_924;

async function migrationFiles(): Promise<string[]> {
  return (await readdir(MIGRATIONS_DIR)).filter((file) => file.endsWith('.sql')).sort();
}

/** Names of the applied migrations; empty while schema_migrations does not exist yet. */
async function appliedNames(db: Queryable): Promise<Set<string>> {
  const { rows: table } = await db.query<{ exists: boolean }>(
    `SELECT to_regclass('schema_migrations') IS NOT NULL AS exists`,
  );
  if (!table[0]?.exists) return new Set();
  const { rows } = await db.query<{ name: string }>('SELECT name FROM schema_migrations');
  return new Set(rows.map((row) => row.name));
}

/**
 * Applies every not-yet-applied .sql file in migrations/ in lexical order, all in one transaction.
 * Safe when several processes start at once (serverless cold starts): they queue on an advisory lock, and the ones
 * that get it after the first find nothing pending. A transaction-level lock also works behind PgBouncer.
 */
export async function runMigrations(db: Db, log: (msg: string) => void = () => {}): Promise<string[]> {
  const files = await migrationFiles();
  const appliedBefore = await appliedNames(db);
  if (files.every((file) => appliedBefore.has(file))) return [];

  const applied = await withTransaction(db, async (client) => {
    await client.query('SELECT pg_advisory_xact_lock($1)', [MIGRATIONS_LOCK_KEY]);
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`);
    const done = await appliedNames(client);
    const pending = files.filter((file) => !done.has(file));
    for (const file of pending) {
      await client.query(await readFile(path.join(MIGRATIONS_DIR, file), 'utf8'));
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
    }
    return pending;
  });
  // Logged after COMMIT: if any file fails, none of them is applied.
  for (const file of applied) log(`[db] applied ${file}`);
  return applied;
}
