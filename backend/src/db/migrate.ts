import { loadConfig } from '../config.js';
import { createPool } from './pool.js';
import { runMigrations } from './migrations-runner.js';
import { logger } from '../lib/logger.js';

const config = loadConfig();
const db = createPool(config.databaseUrl);

try {
  const applied = await runMigrations(db, (msg) => logger.info(msg));
  logger.info(applied.length ? `${applied.length} migration(s) applied` : 'schema is up to date');
} catch (err) {
  logger.error({ err }, 'migration failed');
  process.exitCode = 1;
} finally {
  await db.end();
}
