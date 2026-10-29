import { createServer, type Server } from 'node:http';
import request from 'supertest';
import { afterAll } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { createPool, type Db } from '../src/db/pool.js';

export const ORIGIN = 'http://localhost:5173';

export interface TestContext {
  /** The API behind a live HTTP server bound to 127.0.0.1; pass it to supertest like an app. */
  readonly app: Server;
  readonly db: Db;
}

/**
 * One server per test file, bound explicitly to 127.0.0.1. Letting supertest `listen(0)` itself binds
 * the IPv6 wildcard, which on macOS can share a port with another local process bound to 127.0.0.1;
 * requests to 127.0.0.1:port then reach that process (seen as random 401/404s and "socket hang up").
 * `env` overrides single variables for this file's app, e.g. `{ UPLOADS_STORAGE: 'database' }`.
 */
export function createTestContext(env: NodeJS.ProcessEnv = {}): TestContext {
  const config = loadConfig({ ...process.env, ...env });
  const db = createPool(config.databaseUrl);
  const server = createServer(createApp({ config, db }));
  server.listen(0, '127.0.0.1');
  afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));
  return { app: server, db };
}

/** Wipes all rows between tests while keeping the schema. */
export async function resetDb(db: Db): Promise<void> {
  const { rows } = await db.query<{ tablename: string }>(
    `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> 'schema_migrations'`,
  );
  if (rows.length === 0) return;
  const tables = rows.map((row) => `"${row.tablename}"`).join(', ');
  await db.query(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`);
}

export interface RegisterInput {
  readonly fullName?: string;
  readonly email?: string;
  readonly password?: string;
  readonly role?: 'student' | 'company';
  readonly companyName?: string;
}

/** Registers a user through the API and returns an agent that carries its session cookie. */
export async function registerAgent(app: Server, input: RegisterInput = {}) {
  const agent = request.agent(app);
  const body = {
    fullName: input.fullName ?? 'Alex Johnson',
    email: input.email ?? `user-${Math.random().toString(36).slice(2, 10)}@example.com`,
    password: input.password ?? 'correct-horse-42',
    role: input.role ?? 'student',
    ...(input.companyName ? { companyName: input.companyName } : {}),
  };
  const res = await agent.post('/api/auth/register').set('Origin', ORIGIN).send(body);
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { agent, user: res.body.data.user, body };
}
