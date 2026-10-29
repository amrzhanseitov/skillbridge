import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { runMigrations } from './db/migrations-runner.js';
import { createPool } from './db/pool.js';
import { logger } from './lib/logger.js';
import { createSessionRepository } from './modules/auth/session-repository.js';

const HOUR_MS = 60 * 60 * 1000;

const config = loadConfig();
const db = createPool(config.databaseUrl, { max: config.databasePoolMax });

await runMigrations(db, (msg) => logger.info(msg));

const app = createApp({ config, db });
const server = app.listen(config.port, () => {
  logger.info(`SkillBridge API listening on http://localhost:${config.port}`);
});

const sessions = createSessionRepository(db);
const cleanup = setInterval(() => {
  sessions.deleteExpired().catch((err: unknown) => logger.error({ err }, 'session cleanup failed'));
}, HOUR_MS);
cleanup.unref();

function shutdown(signal: string): void {
  logger.info(`${signal} received, shutting down`);
  clearInterval(cleanup);
  server.close(() => {
    db.end()
      .catch((err: unknown) => logger.error({ err }, 'failed to close db pool'))
      .finally(() => process.exit(0));
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
