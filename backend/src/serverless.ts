import type { IncomingMessage, RequestListener, ServerResponse } from 'node:http';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { runMigrations } from './db/migrations-runner.js';
import { refreshDemoDates } from './db/demo-refresh.js';
import { createPool } from './db/pool.js';
import { seedDemoIfEmpty } from './db/seed.js';
import { logger } from './lib/logger.js';
import { createSessionRepository } from './modules/auth/session-repository.js';

/** A Node.js (req, res) function handler, the shape Vercel Functions call. */
export type ServerlessHandler = (req: IncomingMessage, res: ServerResponse) => Promise<void>;

const STARTING_UP = JSON.stringify({
  success: false,
  data: null,
  error: { code: 'SERVICE_UNAVAILABLE', message: 'The service is starting up, please try again in a moment' },
});

/**
 * What index.ts does before `listen`, for one function instance: config, pool, pending migrations. There is no
 * long-lived process for the hourly session cleanup, so expired sessions are swept once per cold start instead.
 * A public demo (SEED_DEMO_DATA=true) also seeds the demo data into a still empty database, so nobody has to run
 * `db:setup` against the hosted database by hand, and moves the demo dates forward once they are two weeks stale.
 */
export async function bootstrapApi(env: NodeJS.ProcessEnv = process.env): Promise<RequestListener> {
  const config = loadConfig(env);
  const db = createPool(config.databaseUrl, { max: config.databasePoolMax });
  try {
    await runMigrations(db, (msg) => logger.info(msg));
    const seeded = config.seedDemoData ? await seedDemoIfEmpty(db) : null;
    if (seeded) logger.info(seeded, '[db] demo data seeded (SEED_DEMO_DATA=true)');
    // A stale demo must not take the API down: on failure the demo just keeps its old dates.
    const refreshed = config.seedDemoData
      ? await refreshDemoDates(db).catch((err: unknown) => {
          logger.error({ err }, '[db] demo date refresh failed');
          return null;
        })
      : null;
    if (refreshed) logger.info(refreshed, '[db] demo dates refreshed (SEED_DEMO_DATA=true)');
    const app = createApp({ config, db });
    createSessionRepository(db)
      .deleteExpired()
      .catch((err: unknown) => logger.error({ err }, 'session cleanup failed'));
    return app;
  } catch (err) {
    // The next request builds a fresh pool, so this one must not leak its connections.
    await db.end().catch(() => undefined);
    throw err;
  }
}

/**
 * Builds the app on the first request (concurrent first requests share one startup) and hands every request to it.
 * When startup fails the request gets a JSON 503 and the next request tries again, so a database that was briefly
 * unreachable does not leave the instance broken.
 */
export function createServerlessHandler(start: () => Promise<RequestListener> = bootstrapApi): ServerlessHandler {
  let ready: Promise<RequestListener> | null = null;

  return async (req, res) => {
    ready ??= start().catch((err: unknown) => {
      ready = null;
      throw err;
    });
    let app: RequestListener;
    try {
      app = await ready;
    } catch (err) {
      logger.error({ err }, 'API startup failed');
      res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Retry-After': '5' });
      res.end(STARTING_UP);
      return;
    }
    // Resolve only once the response is done, so the platform keeps the instance alive until then.
    await new Promise<void>((resolve) => {
      res.once('finish', resolve);
      res.once('close', resolve);
      app(req, res);
    });
  };
}

export default createServerlessHandler();
