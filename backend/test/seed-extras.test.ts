import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';
import { createPool } from '../src/db/pool.js';
import { seedV002 } from '../src/db/seed-extras.js';
import { applicationId, companyId, projectId, userId } from '../src/db/seed-ids.js';
import { generatedStudentKey } from '../src/db/seed-people.js';
import { invitationId } from '../src/db/seed-v002.js';
import { seedDatabase } from '../src/db/seed.js';
import { addDays, todayIsoDate } from '../src/lib/dates.js';
import { resetDb } from './helpers.js';

const db = createPool(loadConfig().databaseUrl);

afterAll(async () => {
  await db.end();
});

interface ExtrasCounts {
  readonly discoverable: number;
  readonly invitations: number;
  readonly shortlist: number;
  readonly messages: number;
  readonly threadReads: number;
  readonly kindNotifications: number;
  readonly markers: number;
}

async function counts(): Promise<ExtrasCounts> {
  const { rows } = await db.query<ExtrasCounts>(
    `SELECT (SELECT count(*)::int FROM student_profiles WHERE is_discoverable) AS discoverable,
            (SELECT count(*)::int FROM project_invitations) AS invitations,
            (SELECT count(*)::int FROM company_shortlist) AS shortlist,
            (SELECT count(*)::int FROM application_messages) AS messages,
            (SELECT count(*)::int FROM application_thread_reads) AS "threadReads",
            (SELECT count(*)::int FROM notifications WHERE kind <> '') AS "kindNotifications",
            (SELECT count(*)::int FROM seed_runs WHERE name = 'v002') AS markers`,
  );
  const row = rows[0];
  if (!row) throw new Error('count query returned nothing');
  return row;
}

async function exists(sql: string, params: readonly unknown[]): Promise<boolean> {
  const { rows } = await db.query<{ found: boolean }>(`SELECT EXISTS (${sql}) AS found`, [...params]);
  return rows[0]?.found === true;
}

/** The live database before `db:setup`: base demo rows (migrated), none of the v0.0.2 extras. */
async function removeExtras(): Promise<void> {
  await db.query('DELETE FROM seed_runs');
  await db.query('DELETE FROM project_invitations');
  await db.query('DELETE FROM company_shortlist');
  await db.query('DELETE FROM application_messages');
  await db.query('DELETE FROM application_thread_reads');
  await db.query(`DELETE FROM notifications WHERE kind <> ''`);
  await db.query('UPDATE student_profiles SET is_discoverable = false, discoverable_at = NULL, weekly_hours = NULL, available_from = NULL');
}

const FULL: ExtrasCounts = {
  discoverable: 16,
  invitations: 3,
  shortlist: 4,
  messages: 7,
  threadReads: 5,
  kindNotifications: 5,
  markers: 1,
};

beforeEach(async () => {
  await resetDb(db);
  await seedDatabase(db);
});

describe('v0.0.2 demo extras', () => {
  it('are part of every fresh seed and record the v002 marker', async () => {
    expect(await counts()).toEqual(FULL);
  });

  it('run only once per database', async () => {
    await expect(seedV002(db)).resolves.toEqual({ ran: false, reason: 'already-ran' });
    expect(await counts()).toEqual(FULL);
  });

  it('apply to an already seeded database (the live path) with the same result as a fresh seed', async () => {
    await removeExtras();

    const outcome = await seedV002(db);

    expect(outcome).toMatchObject({ ran: true, counts: { invitations: 3, shortlist: 4, messages: 7, notifications: 5 } });
    expect(await counts()).toEqual(FULL);
    await expect(seedV002(db)).resolves.toEqual({ ran: false, reason: 'already-ran' });
  });

  it('shift the invitation expiry with the seed so it never lapses', async () => {
    const { rows } = await db.query<{ expires_on: string }>(
      `SELECT to_char(expires_on, 'YYYY-MM-DD') AS expires_on FROM project_invitations WHERE id = $1`,
      [invitationId('stripe-cs-amir')],
    );
    expect(rows[0]?.expires_on).toBe(addDays(todayIsoDate(), 13));
  });

  it('skip invitations and threads that real activity made stale', async () => {
    await removeExtras();
    await db.query(
      `INSERT INTO applications (project_id, student_id, status, motivation) VALUES ($1, $2, 'applied', 'Real application')`,
      [projectId('stripe-cs-automation'), userId('amir')],
    );
    await db.query(`UPDATE projects SET status = 'closed' WHERE id = $1`, [projectId('stripe-checkout')]);
    await db.query(`UPDATE applications SET status = 'declined' WHERE id = $1`, [applicationId('johnathan-stripe-checkout')]);

    await seedV002(db);

    expect(await exists('SELECT 1 FROM project_invitations WHERE id = $1', [invitationId('stripe-cs-amir')])).toBe(false);
    expect(await exists('SELECT 1 FROM project_invitations WHERE id = $1', [invitationId('stripe-checkout-alex')])).toBe(false);
    expect(await exists('SELECT 1 FROM project_invitations WHERE id = $1', [invitationId('stripe-checkout-s18')])).toBe(true);
    expect(await exists('SELECT 1 FROM application_messages WHERE application_id = $1', [applicationId('johnathan-stripe-checkout')])).toBe(false);
    expect(await exists('SELECT 1 FROM application_messages WHERE application_id = $1', [applicationId('amir-stripe-checkout')])).toBe(true);
    const invited = await db.query(`SELECT 1 FROM notifications WHERE kind = 'invitation' AND read_at IS NULL`);
    expect(invited.rowCount).toBe(0);
    const messageNotices = await db.query<{ ref_id: string }>(`SELECT ref_id FROM notifications WHERE kind = 'message'`);
    expect(messageNotices.rows.map((row) => row.ref_id)).toEqual([applicationId('amir-stripe-checkout')]);
  });

  it('honour blocks and threads that already have real messages', async () => {
    await removeExtras();
    await db.query('INSERT INTO company_blocks (student_id, company_id) VALUES ($1, $2)', [userId('emily'), companyId('stripe')]);
    await db.query(
      `INSERT INTO application_messages (application_id, sender_id, sender_role, body) VALUES ($1, $2, 'student', 'A real question')`,
      [applicationId('amir-stripe-checkout'), userId('amir')],
    );

    await seedV002(db);

    expect(await exists('SELECT 1 FROM company_shortlist WHERE student_id = $1', [userId('emily')])).toBe(false);
    expect(await exists('SELECT 1 FROM application_messages WHERE application_id = $1', [applicationId('emily-stripe-cs-automation')])).toBe(false);
    const amirThread = await db.query<{ body: string }>('SELECT body FROM application_messages WHERE application_id = $1', [
      applicationId('amir-stripe-checkout'),
    ]);
    expect(amirThread.rows.map((row) => row.body)).toEqual(['A real question']);
    expect(await exists(`SELECT 1 FROM notifications WHERE kind = 'message' AND ref_id = $1`, [applicationId('amir-stripe-checkout')])).toBe(false);
    expect(await exists('SELECT 1 FROM company_shortlist WHERE student_id = $1', [userId('alex')])).toBe(true);
  });

  it('respect students who already changed their own visibility', async () => {
    await removeExtras();
    await db.query(`UPDATE student_profiles SET profile_visibility = 'private' WHERE user_id = $1`, [userId(generatedStudentKey(1))]);
    await db.query(`UPDATE student_profiles SET discoverable_at = now() - interval '1 day' WHERE user_id = $1`, [userId('alex')]);

    await seedV002(db);

    const { rows } = await db.query<{ user_id: string; is_discoverable: boolean; profile_visibility: string }>(
      'SELECT user_id, is_discoverable, profile_visibility FROM student_profiles WHERE user_id = ANY($1::uuid[])',
      [[userId(generatedStudentKey(1)), userId('alex')]],
    );
    expect(rows.every((row) => !row.is_discoverable)).toBe(true);
    expect(rows.find((row) => row.user_id === userId(generatedStudentKey(1)))?.profile_visibility).toBe('private');
    expect((await counts()).discoverable).toBe(14);
    // Alex opted out and is not related to Stripe, so he is neither invited nor shortlisted.
    expect(await exists('SELECT 1 FROM project_invitations WHERE id = $1', [invitationId('stripe-checkout-alex')])).toBe(false);
    expect(await exists('SELECT 1 FROM company_shortlist WHERE student_id = $1', [userId('alex')])).toBe(false);
  });

  it('flag only the demo accounts and never touch real users', async () => {
    await removeExtras();
    await db.query('UPDATE users SET is_demo = false');
    const { rows } = await db.query<{ id: string }>(
      `INSERT INTO users (email, password_hash, full_name, role) VALUES ('real.student@example.com', 'x', 'Real Student', 'student')
       RETURNING id`,
    );
    const realId = rows[0]?.id;
    await db.query('INSERT INTO student_profiles (user_id) VALUES ($1)', [realId]);

    await seedV002(db);

    const flags = await db.query<{ demo: number; real: number }>(
      `SELECT count(*) FILTER (WHERE is_demo)::int AS demo, count(*) FILTER (WHERE NOT is_demo)::int AS real FROM users`,
    );
    expect(flags.rows[0]).toEqual({ demo: 25, real: 1 });
    expect(await exists('SELECT 1 FROM student_profiles WHERE user_id = $1 AND is_discoverable', [realId])).toBe(false);
  });

  it('do nothing on a database without the demo accounts', async () => {
    await resetDb(db);
    await db.query(`INSERT INTO users (email, password_hash, full_name, role) VALUES ('owner@example.com', 'x', 'Owner', 'company')`);

    await expect(seedV002(db)).resolves.toEqual({ ran: false, reason: 'no-demo-data' });
    expect((await counts()).markers).toBe(0);
  });
});
