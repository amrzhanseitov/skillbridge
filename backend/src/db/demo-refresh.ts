import { todayIsoDate } from '../lib/dates.js';
import { type Db, withTransaction } from './pool.js';
import { COMPANIES, PROJECTS } from './seed-data.js';
import { seedDate } from './seed-dates.js';
import { companyId, projectId } from './seed-ids.js';

/**
 * A public demo is seeded once, so its dates age: a month later every open demo project is past its deadline and
 * the marketplace looks empty. This moves the dates of the demo rows forward as if the seed ran today. Only demo
 * rows move: seeded projects and companies, demo users and what links them to each other. Anything of a real
 * account, such as its application to a demo project, keeps its dates. Past events never move into the future.
 */

/** The first seeded deadline is three weeks out, so refreshing two weeks late keeps every open project listed. */
const STALE_AFTER_DAYS = 14;
const DEMO_REFRESH_LOCK_KEY = 20_261_215;
const ANCHOR = PROJECTS.find((p) => p.key === 'stripe-checkout');

const DEMO_USERS = 'SELECT id FROM users WHERE is_demo';
const DEMO_APPS = `SELECT id FROM applications WHERE project_id = ANY($2::uuid[]) AND student_id IN (${DEMO_USERS})`;

/** A past event moves forward with the seed, but never past now. */
const past = (col: string): string =>
  `${col} = CASE WHEN ${col} IS NULL THEN NULL ELSE LEAST(${col} + make_interval(days => $1), now()) END`;
/** A due date or deadline moves forward as is. */
const ahead = (col: string): string => `${col} = ${col} + $1::int`;

interface Shift {
  readonly sql: string;
  readonly uses: 'days' | 'projects' | 'companies';
}

const SHIFTS: readonly Shift[] = [
  { uses: 'projects', sql: `UPDATE projects SET ${ahead('deadline')}, ${past('created_at')}, ${past('updated_at')} WHERE id = ANY($2::uuid[])` },
  {
    uses: 'projects',
    sql: `UPDATE applications SET ${past('created_at')}, ${past('updated_at')}, ${past('accepted_at')}, ${ahead('due_date')}
          WHERE id IN (${DEMO_APPS})`,
  },
  { uses: 'projects', sql: `UPDATE application_events SET ${past('created_at')} WHERE application_id IN (${DEMO_APPS})` },
  { uses: 'projects', sql: `UPDATE application_messages SET ${past('created_at')} WHERE application_id IN (${DEMO_APPS})` },
  { uses: 'projects', sql: `UPDATE application_thread_reads SET ${past('last_read_at')} WHERE application_id IN (${DEMO_APPS})` },
  { uses: 'projects', sql: `UPDATE submissions SET ${past('submitted_at')} WHERE application_id IN (${DEMO_APPS})` },
  { uses: 'projects', sql: `UPDATE reviews SET ${past('created_at')} WHERE application_id IN (${DEMO_APPS})` },
  {
    uses: 'projects',
    sql: `UPDATE project_invitations SET ${ahead('expires_on')}, ${past('created_at')}, ${past('responded_at')}
          WHERE project_id = ANY($2::uuid[]) AND student_id IN (${DEMO_USERS})`,
  },
  {
    uses: 'companies',
    sql: `UPDATE company_shortlist SET ${past('created_at')}, ${past('updated_at')}
          WHERE company_id = ANY($2::uuid[]) AND student_id IN (${DEMO_USERS})`,
  },
  { uses: 'companies', sql: `UPDATE companies SET ${past('created_at')}, ${past('updated_at')} WHERE id = ANY($2::uuid[])` },
  { uses: 'days', sql: `UPDATE notifications SET ${past('created_at')}, ${past('read_at')} WHERE user_id IN (${DEMO_USERS})` },
  {
    uses: 'days',
    sql: `UPDATE student_profiles SET ${past('updated_at')}, ${past('discoverable_at')}, ${ahead('available_from')}
          WHERE user_id IN (${DEMO_USERS})`,
  },
  { uses: 'days', sql: `UPDATE users SET ${past('created_at')}, ${past('updated_at')} WHERE is_demo` },
];

export interface DemoRefresh {
  readonly shiftedDays: number;
}

/** Moves the demo forward when it is at least two weeks stale; null when it is fresh or there is no demo. */
export async function refreshDemoDates(db: Db, today: string = todayIsoDate()): Promise<DemoRefresh | null> {
  if (!ANCHOR) throw new Error('Seed project "stripe-checkout" is missing: the demo refresh has no anchor');
  const projectIds = PROJECTS.map((p) => projectId(p.key));
  const companyIds = COMPANIES.map((c) => companyId(c.key));

  return withTransaction(db, async (tx) => {
    // Several instances may cold-start together; one refreshes, the others then find the demo fresh.
    await tx.query('SELECT pg_advisory_xact_lock($1)', [DEMO_REFRESH_LOCK_KEY]);
    const { rows } = await tx.query<{ days: number }>('SELECT ($2::date - deadline) AS days FROM projects WHERE id = $1', [
      projectId(ANCHOR.key),
      seedDate(ANCHOR.deadline, today),
    ]);
    const days = rows[0]?.days;
    if (days === undefined || days < STALE_AFTER_DAYS) return null;

    for (const { sql, uses } of SHIFTS) {
      const ids = uses === 'projects' ? [projectIds] : uses === 'companies' ? [companyIds] : [];
      await tx.query(sql, [days, ...ids]);
    }
    return { shiftedDays: days };
  });
}
