import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ensureDatabaseExists } from '../src/db/admin.js';
import { refreshDemoDates } from '../src/db/demo-refresh.js';
import { runMigrations } from '../src/db/migrations-runner.js';
import { createPool, type Db } from '../src/db/pool.js';
import { PROJECTS } from '../src/db/seed-data.js';
import { seedDate } from '../src/db/seed-dates.js';
import { projectId } from '../src/db/seed-ids.js';
import { seedDatabase } from '../src/db/seed.js';

// A database of its own, so shifting dates never touches the shared test database.
const url = new URL(process.env.DATABASE_URL ?? 'postgres://localhost:5432/skillbridge_test');
url.pathname = '/skillbridge_demo_refresh_test';
const DB_URL = url.toString();

const SEEDED_ON = '2026-10-29';
const TODAY = '2026-12-15';
const anchor = PROJECTS.find((p) => p.key === 'stripe-checkout')!;
const anchorId = projectId(anchor.key);
const REAL_APPLIED_AT = '2026-11-01T10:00:00.000Z';

let db: Db;

async function one<T>(sql: string, params: unknown[] = []): Promise<T> {
  const { rows } = await db.query(sql, params);
  return rows[0] as T;
}

beforeAll(async () => {
  await ensureDatabaseExists(DB_URL);
  db = createPool(DB_URL, { max: 4 });
  await db.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await runMigrations(db);
  await seedDatabase(db, SEEDED_ON);
  // A real account that applied to a demo project: its dates belong to it and must not move.
  const { id } = await one<{ id: string }>(
    `INSERT INTO users (email, password_hash, full_name, role) VALUES ('real@example.com', 'x', 'Real Student', 'student') RETURNING id`,
  );
  await db.query(`INSERT INTO applications (project_id, student_id, created_at, updated_at) VALUES ($1, $2, $3, $3)`, [
    anchorId,
    id,
    REAL_APPLIED_AT,
  ]);
});

afterAll(async () => {
  await db.end();
});

describe('refreshDemoDates (stale public demo)', () => {
  it('does nothing while the demo is fresh', async () => {
    expect(await refreshDemoDates(db, SEEDED_ON)).toBeNull();
  });

  it('moves demo dates as if seeded today and leaves real accounts alone', async () => {
    const demoApp = await one<{ id: string; due: string }>(
      `SELECT a.id, a.due_date::text AS due FROM applications a JOIN users u ON u.id = a.student_id
       WHERE u.is_demo AND a.due_date IS NOT NULL LIMIT 1`,
    );

    expect(await refreshDemoDates(db, TODAY)).toEqual({ shiftedDays: 47 });

    const project = await one<{ deadline: string }>('SELECT deadline::text AS deadline FROM projects WHERE id = $1', [anchorId]);
    expect(project.deadline).toBe(seedDate(anchor.deadline, TODAY));

    const moved = await one<{ due: string }>('SELECT due_date::text AS due FROM applications WHERE id = $1', [demoApp.id]);
    expect(Date.parse(moved.due) - Date.parse(demoApp.due)).toBe(47 * 86_400_000);

    const real = await one<{ created_at: Date }>(
      `SELECT a.created_at FROM applications a JOIN users u ON u.id = a.student_id WHERE u.email = 'real@example.com'`,
    );
    expect(real.created_at.toISOString()).toBe(REAL_APPLIED_AT);

    const expired = await one<{ n: string }>(
      `SELECT count(*) AS n FROM projects WHERE id = ANY($1::uuid[]) AND status = 'open' AND deadline < $2::date`,
      [PROJECTS.map((p) => projectId(p.key)), TODAY],
    );
    expect(Number(expired.n)).toBe(0);

    const future = await one<{ n: string }>(
      `SELECT (SELECT count(*) FROM applications WHERE created_at > now()) + (SELECT count(*) FROM notifications WHERE created_at > now()) AS n`,
    );
    expect(Number(future.n)).toBe(0);
  });

  it('runs once: a second refresh on the same day finds the demo fresh', async () => {
    expect(await refreshDemoDates(db, TODAY)).toBeNull();
  });
});
