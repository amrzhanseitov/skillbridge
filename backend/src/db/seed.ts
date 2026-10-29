import { pathToFileURL } from 'node:url';
import { loadConfig } from '../config.js';
import { todayIsoDate } from '../lib/dates.js';
import { logger } from '../lib/logger.js';
import { hashPassword } from '../modules/auth/password.js';
import { assertDemoSeedAllowed } from './admin.js';
import { createPool, type Db, type DbClient, type Queryable, withTransaction } from './pool.js';
import { APPLICATIONS, NOTIFICATIONS, type SeedApplication } from './seed-activity.js';
import { COMPANIES, PROJECTS } from './seed-data.js';
import { type SeedDateFn, seedShifter } from './seed-dates.js';
import { applySeedV002, type SeedV002Outcome } from './seed-extras.js';
import { applicationId, certificateCode, companyId, projectId, seedId, userId } from './seed-ids.js';
import { DEMO_PASSWORD, type SeedUser, USERS } from './seed-people.js';

export interface SeedSummary {
  readonly users: number;
  readonly companies: number;
  readonly projects: number;
  readonly applications: number;
  readonly notifications: number;
  /** The v0.0.2 demo extras (seed-extras.ts), applied in the same transaction. */
  readonly extras: SeedV002Outcome;
}

/** True when no user exists yet (the signal for "safe to seed"). */
export async function isDatabaseEmpty(db: Queryable): Promise<boolean> {
  const { rows } = await db.query<{ has_users: boolean }>('SELECT EXISTS (SELECT 1 FROM users) AS has_users');
  return rows[0]?.has_users !== true;
}

async function insertUser(client: DbClient, user: SeedUser, passwordHash: string, date: SeedDateFn): Promise<void> {
  const id = userId(user.key);
  const createdAt = date(user.createdAt);
  await client.query(
    `INSERT INTO users (id, email, password_hash, full_name, role, avatar_url, is_demo, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, true, $7, $7)`,
    [id, user.email, passwordHash, user.fullName, user.role, user.avatarUrl, createdAt],
  );
  const profile = user.profile;
  if (!profile) return;
  await client.query(
    `INSERT INTO student_profiles (user_id, headline, location, about, university, degree, study_start_year,
                                   study_end_year, gpa, skills, avatar_url, portfolio_url, github_url, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
    [
      id,
      profile.headline,
      profile.location,
      profile.about,
      profile.university,
      profile.degree,
      profile.studyStartYear,
      profile.studyEndYear,
      profile.gpa,
      [...profile.skills],
      profile.avatarUrl,
      profile.portfolioUrl,
      profile.githubUrl,
      createdAt,
    ],
  );
}

async function insertCompanies(client: DbClient, date: SeedDateFn): Promise<void> {
  for (const company of COMPANIES) {
    await client.query(
      `INSERT INTO companies (id, owner_id, name, industry, description, website, logo_url, is_verified, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, true, $8)`,
      [
        companyId(company.key),
        company.ownerKey ? userId(company.ownerKey) : null,
        company.name,
        company.industry,
        company.description,
        company.website,
        company.logoUrl,
        date(company.createdAt),
      ],
    );
  }
}

async function insertProjects(client: DbClient, date: SeedDateFn): Promise<void> {
  for (const project of PROJECTS) {
    await client.query(
      `INSERT INTO projects (id, company_id, title, category, description, skills, deliverables, duration_weeks,
                             deadline, work_format, location, is_paid, stipend_usd, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $15)`,
      [
        projectId(project.key),
        companyId(project.companyKey),
        project.title,
        project.category,
        project.description,
        [...project.skills],
        [...project.deliverables],
        project.durationWeeks,
        date(project.deadline),
        project.workFormat,
        project.location,
        project.stipendUsd !== null,
        project.stipendUsd,
        project.status,
        date(project.createdAt),
      ],
    );
  }
}

async function insertApplication(client: DbClient, application: SeedApplication, date: SeedDateFn): Promise<void> {
  const id = applicationId(application.key);
  await client.query(
    `INSERT INTO applications (id, project_id, student_id, status, motivation, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      id,
      projectId(application.projectKey),
      userId(application.studentKey),
      application.status,
      application.motivation,
      date(application.createdAt),
      date(application.updatedAt),
    ],
  );
  const { submission, review } = application;
  if (submission) {
    await client.query(
      'INSERT INTO submissions (id, application_id, link_url, notes, submitted_at) VALUES ($1, $2, $3, $4, $5)',
      [seedId(`submission:${application.key}`), id, submission.linkUrl, submission.notes, date(submission.submittedAt)],
    );
  }
  if (review) {
    await client.query(
      `INSERT INTO reviews (id, application_id, rating, feedback, verified_skills, certificate_code, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        seedId(`review:${application.key}`),
        id,
        review.rating,
        review.feedback,
        [...review.verifiedSkills],
        certificateCode(application.key),
        date(review.createdAt),
      ],
    );
  }
}

async function insertNotifications(client: DbClient, date: SeedDateFn): Promise<void> {
  for (const notification of NOTIFICATIONS) {
    await client.query(
      'INSERT INTO notifications (id, user_id, message, link, read_at, created_at) VALUES ($1, $2, $3, $4, $5, $6)',
      [
        seedId(`notification:${notification.key}`),
        userId(notification.userKey),
        notification.message,
        notification.link,
        notification.readAt ? date(notification.readAt) : null,
        date(notification.createdAt),
      ],
    );
  }
}

/**
 * Inserts the whole demo data set, v0.0.2 extras included, in one transaction. The password is hashed once
 * and shared by every demo account. Every date is shifted with seedDate (seed-dates.ts) relative to `today`,
 * so a fresh seed always looks recent. Expects an empty, migrated database.
 */
export async function seedDatabase(db: Db, today: string = todayIsoDate()): Promise<SeedSummary> {
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const date = seedShifter(today);
  const extras = await withTransaction(db, async (client) => {
    for (const user of USERS) await insertUser(client, user, passwordHash, date);
    await insertCompanies(client, date);
    await insertProjects(client, date);
    for (const application of APPLICATIONS) await insertApplication(client, application, date);
    await insertNotifications(client, date);
    return applySeedV002(client, today);
  });
  return {
    users: USERS.length,
    companies: COMPANIES.length,
    projects: PROJECTS.length,
    applications: APPLICATIONS.length,
    notifications: NOTIFICATIONS.length,
    extras,
  };
}

/** Shared by every instance that may seed at once: the transaction-scoped advisory lock that serialises them. */
const DEMO_SEED_LOCK_KEY = 20_260_925;

/**
 * A public demo deployment (SEED_DEMO_DATA=true) seeds itself: the first instance to start fills an empty database,
 * the others wait on the lock and then find users. Resolves to null when nothing was seeded.
 */
export async function seedDemoIfEmpty(db: Db): Promise<SeedSummary | null> {
  return withTransaction(db, async (lock) => {
    await lock.query('SELECT pg_advisory_xact_lock($1)', [DEMO_SEED_LOCK_KEY]);
    return (await isDatabaseEmpty(lock)) ? seedDatabase(db) : null;
  });
}

async function main(): Promise<void> {
  const config = loadConfig();
  assertDemoSeedAllowed(config.env, config.seedDemoData);
  const db = createPool(config.databaseUrl);
  try {
    if (!(await isDatabaseEmpty(db))) {
      logger.warn('[db] database already has users; seed skipped (use `npm run db:reset -w backend` to start over)');
      return;
    }
    logger.info(await seedDatabase(db), '[db] demo data seeded');
  } finally {
    await db.end();
  }
}

// Runs only when executed directly (`npm run db:seed`), not when imported by setup/reset/tests.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main().catch((err: unknown) => {
    logger.error({ err }, '[db] seeding failed');
    process.exitCode = 1;
  });
}
