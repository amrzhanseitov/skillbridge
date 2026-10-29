import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ensureDatabaseExists } from '../src/db/admin.js';
import { runMigrations } from '../src/db/migrations-runner.js';
import { createPool, type Db } from '../src/db/pool.js';
import { seedDemoIfEmpty } from '../src/db/seed.js';

// A database of its own, so seeding never touches the shared test database.
const url = new URL(process.env.DATABASE_URL ?? 'postgres://localhost:5432/skillbridge_test');
url.pathname = '/skillbridge_demo_seed_test';
const DEMO_DB_URL = url.toString();

let db: Db;

async function userCount(): Promise<number> {
  const { rows } = await db.query<{ count: string }>('SELECT count(*) FROM users');
  return Number(rows[0]?.count);
}

beforeAll(async () => {
  await ensureDatabaseExists(DEMO_DB_URL);
  db = createPool(DEMO_DB_URL, { max: 6 });
  await db.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await runMigrations(db);
});

afterAll(async () => {
  await db.end();
});

describe('seedDemoIfEmpty (SEED_DEMO_DATA=true on a public demo deployment)', () => {
  it('seeds an empty database once, even when several instances start together', async () => {
    const results = await Promise.all([seedDemoIfEmpty(db), seedDemoIfEmpty(db), seedDemoIfEmpty(db)]);

    const seeded = results.filter((summary) => summary !== null);
    expect(seeded).toHaveLength(1);
    expect(await userCount()).toBe(seeded[0]?.users);
    const { rows } = await db.query<{ is_demo: boolean }>(
      `SELECT is_demo FROM users WHERE email = 'student@skillbridge.dev'`,
    );
    expect(rows[0]?.is_demo).toBe(true);
  });

  it('never touches a database that already has users', async () => {
    const before = await userCount();
    expect(await seedDemoIfEmpty(db)).toBeNull();
    expect(await userCount()).toBe(before);
  });
});
