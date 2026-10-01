import { loadConfig } from '../config.js';
import { logger } from '../lib/logger.js';
import { createPool } from './pool.js';
import { DEMO_PASSWORD } from './seed-people.js';
import { seedShowcase } from './showcase.js';

/**
 * `npm run demo:showcase -- <student email>`: builds (or resets) the SteppeRide showcase, see showcase.ts.
 * Without an argument it uses SHOWCASE_STUDENT_EMAIL from backend/.env, so no real address lives in the repo.
 */
const studentEmail = process.argv[2] ?? process.env.SHOWCASE_STUDENT_EMAIL;
if (!studentEmail) {
  logger.error('Usage: npm run demo:showcase -- <student email>, or set SHOWCASE_STUDENT_EMAIL in backend/.env');
  process.exit(1);
}

const config = loadConfig();
const db = createPool(config.databaseUrl);

try {
  const result = await seedShowcase(db, { studentEmail, env: config.env });
  logger.info(
    {
      student: `${studentEmail} (${result.studentName})`,
      company: `${result.ownerEmail} / ${DEMO_PASSWORD} (SteppeRide)`,
      reviewWork: `/company/projects/${result.currentProjectId}`,
      compareApplicants: `/company/projects/${result.referralProjectId}`,
      certificate: `/verify/${result.certificateCode}`,
      companyPage: `/companies/${result.companyId}`,
    },
    'Showcase ready: sign in as the student and as the company in two browsers',
  );
} catch (err) {
  logger.error({ err }, 'showcase failed');
  process.exitCode = 1;
} finally {
  await db.end();
}
