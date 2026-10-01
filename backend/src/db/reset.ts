import { loadConfig } from '../config.js';
import { logger } from '../lib/logger.js';
import { assertResettable, databaseNameOf, ensureDatabaseExists } from './admin.js';
import { runMigrations } from './migrations-runner.js';
import { createPool } from './pool.js';
import { seedDatabase } from './seed.js';

/**
 * `npm run db:reset`: drops and recreates the public schema of the configured database, migrates and
 * seeds it. Refuses anything but the local `skillbridge` database or `*_test` databases.
 */
async function main(): Promise<void> {
  const config = loadConfig();
  const name = databaseNameOf(config.databaseUrl);
  assertResettable(name, config.env);
  await ensureDatabaseExists(config.databaseUrl);

  const db = createPool(config.databaseUrl);
  try {
    await db.query('DROP SCHEMA IF EXISTS public CASCADE');
    await db.query('CREATE SCHEMA public');
    await runMigrations(db, (msg) => logger.info(msg));
    logger.info(await seedDatabase(db), `[db] ${name} reset and seeded`);
  } finally {
    await db.end();
  }
}

try {
  await main();
} catch (err) {
  logger.error({ err }, '[db] reset failed');
  process.exitCode = 1;
}
