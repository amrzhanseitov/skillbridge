import pg from 'pg';
import { logger } from '../lib/logger.js';

export type Db = pg.Pool;
export type DbClient = pg.PoolClient;
/** Anything that can run a query: the pool itself or a client inside a transaction. */
export type Queryable = Pick<pg.Pool, 'query'>;

export interface PoolOptions {
  /** Most connections this process opens (DATABASE_POOL_MAX); default 10. */
  readonly max?: number;
}

/** Give up on an unreachable database instead of waiting for the OS TCP timeout (longer than a function may run). */
const CONNECTION_TIMEOUT_MS = 10_000;

export function createPool(databaseUrl: string, { max = 10 }: PoolOptions = {}): Db {
  const pool = new pg.Pool({ connectionString: databaseUrl, max, connectionTimeoutMillis: CONNECTION_TIMEOUT_MS });
  pool.on('error', (err) => {
    logger.error({ err }, 'db idle client error');
  });
  return pool;
}

export async function withTransaction<T>(db: Db, work: (client: DbClient) => Promise<T>): Promise<T> {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch((rollbackErr: unknown) => {
      logger.error({ err: rollbackErr }, 'db rollback failed');
    });
    throw err;
  } finally {
    client.release();
  }
}
