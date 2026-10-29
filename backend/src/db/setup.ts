import { loadConfig } from '../config.js';
import { logger } from '../lib/logger.js';
import { databaseNameOf, ensureDatabaseExists } from './admin.js';
import { runMigrations } from './migrations-runner.js';
import { createPool } from './pool.js';
import { seedV002 } from './seed-extras.js';
import { isDatabaseEmpty, seedDatabase } from './seed.js';

/**
 * `npm run db:setup`: creates the configured database if it is missing, applies pending migrations and,
 * outside production (or with SEED_DEMO_DATA=true for a public demo), seeds the demo data into an empty database
 * or applies the v0.0.2 demo extras once to an already seeded one (seed_runs marker). Safe to run repeatedly.
 */
async function main(): Promise<void> {
  const config = loadConfig();
  const name = databaseNameOf(config.databaseUrl);
  // A production database is provisioned by its host (Neon, Supabase…), often without access to `postgres`.
  if (config.env !== 'production' && (await ensureDatabaseExists(config.databaseUrl))) {
    logger.info(`[db] created database ${name}`);
  }

  const db = createPool(config.databaseUrl);
  try {
    const applied = await runMigrations(db, (msg) => logger.info(msg));
    logger.info(applied.length ? `[db] ${applied.length} migration(s) applied` : '[db] schema is up to date');
    if (config.env === 'production' && !config.seedDemoData) {
      logger.warn('[db] NODE_ENV=production: demo seed skipped (demo accounts share one password; SEED_DEMO_DATA=true seeds them)');
    } else if (await isDatabaseEmpty(db)) {
      logger.info(await seedDatabase(db), `[db] demo data seeded into ${name}`);
    } else {
      const extras = await seedV002(db);
      logger.info(extras, extras.ran ? `[db] v0.0.2 demo extras applied to ${name}` : `[db] ${name} already has data; seed skipped`);
    }
  } finally {
    await db.end();
  }
}

try {
  await main();
} catch (err) {
  logger.error({ err }, '[db] setup failed');
  process.exitCode = 1;
}
