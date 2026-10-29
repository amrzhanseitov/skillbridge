import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ensureDatabaseExists } from '../src/db/admin.js';
import { runMigrations } from '../src/db/migrations-runner.js';
import { createPool, type Db } from '../src/db/pool.js';

// A database of its own: the shared test database already has every migration applied by global-setup.
const url = new URL(process.env.DATABASE_URL ?? 'postgres://localhost:5432/skillbridge_test');
url.pathname = '/skillbridge_migrations_test';
const MIGRATIONS_DB_URL = url.toString();

let db: Db;

async function freshSchema(): Promise<void> {
  await db.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
}

async function appliedCount(): Promise<number> {
  const { rows } = await db.query<{ count: string }>('SELECT count(*) FROM schema_migrations');
  return Number(rows[0]?.count);
}

beforeAll(async () => {
  await ensureDatabaseExists(MIGRATIONS_DB_URL);
  db = createPool(MIGRATIONS_DB_URL, { max: 4 });
});

afterAll(async () => {
  await db.end();
});

describe('runMigrations', () => {
  it('applies every migration once, then finds nothing pending', async () => {
    await freshSchema();
    const applied = await runMigrations(db);
    expect(applied.length).toBeGreaterThan(0);
    expect(applied).toEqual([...applied].sort());
    expect(await appliedCount()).toBe(applied.length);

    expect(await runMigrations(db)).toEqual([]);
  });

  it('lets only one of several cold-starting instances apply them (the others wait, then skip)', async () => {
    await freshSchema();
    const runs = await Promise.all([runMigrations(db), runMigrations(db), runMigrations(db)]);

    const appliers = runs.filter((applied) => applied.length > 0);
    expect(appliers).toHaveLength(1);
    expect(await appliedCount()).toBe(appliers[0]?.length);
  });
});
