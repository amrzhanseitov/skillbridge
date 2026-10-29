import pg from 'pg';

/** Database administration helpers used by the setup/reset scripts. */

const IDENTIFIER = /^[A-Za-z0-9_]+$/;
const DEV_DATABASE = 'skillbridge';

/** The database name in a connection URL, validated so it is safe to use as an SQL identifier. */
export function databaseNameOf(databaseUrl: string): string {
  const name = decodeURIComponent(new URL(databaseUrl).pathname.slice(1));
  if (!IDENTIFIER.test(name)) {
    throw new Error(`Invalid database name "${name}" in DATABASE_URL (letters, digits and _ only)`);
  }
  return name;
}

/** Same server and credentials, but the `postgres` maintenance database. */
export function adminUrlFor(databaseUrl: string): string {
  const url = new URL(databaseUrl);
  url.pathname = '/postgres';
  return url.toString();
}

/** Guard for destructive resets: only the local dev database or *_test databases, never in production. */
export function assertResettable(databaseName: string, env: string): void {
  const allowedName = databaseName === DEV_DATABASE || databaseName.endsWith('_test');
  if (env === 'production' || !allowedName) {
    throw new Error(
      `Refusing to reset database "${databaseName}" (env: ${env}). ` +
        `Only "${DEV_DATABASE}" or *_test databases can be reset, and never in production.`,
    );
  }
}

/**
 * The demo data set ships accounts with one shared, documented password: never seed it into production, unless the
 * deployment is a public demo and says so explicitly (SEED_DEMO_DATA=true, `allowInProduction`).
 */
export function assertDemoSeedAllowed(env: string, allowInProduction = false): void {
  if (env === 'production' && !allowInProduction) {
    throw new Error('Refusing to seed demo accounts (shared password) while NODE_ENV=production (set SEED_DEMO_DATA=true for a public demo).');
  }
}

/** Creates the database named in `databaseUrl` when it is missing. Resolves to true when it was created. */
export async function ensureDatabaseExists(databaseUrl: string): Promise<boolean> {
  const name = databaseNameOf(databaseUrl);
  const admin = new pg.Client({ connectionString: adminUrlFor(databaseUrl) });
  await admin.connect();
  try {
    const existing = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
    if ((existing.rowCount ?? 0) > 0) return false;
    // Identifiers cannot be bound as parameters; `name` was validated against IDENTIFIER above.
    await admin.query(`CREATE DATABASE "${name}"`);
    return true;
  } finally {
    await admin.end();
  }
}
