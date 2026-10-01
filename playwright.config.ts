import { defineConfig, devices } from '@playwright/test';
import os from 'node:os';
import path from 'node:path';

/**
 * E2E tests run against an isolated stack so they never touch the demo database: an API with its own `*_test` DB
 * (reset + seeded on start) and its own Vite dev server. Every setting can be overridden so parallel tracks run e2e
 * side by side on their own ports, database and uploads folder:
 *   E2E_API_PORT (default 4001), E2E_WEB_PORT (default 5174),
 *   E2E_DATABASE_URL (default postgres://localhost:5432/skillbridge_e2e_test), E2E_UPLOADS_DIR (default in the OS tmp dir).
 * e2e/helpers.ts reads the same variables.
 */
function port(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1024 || value > 65535) throw new Error(`${name} must be a port number, got "${raw}"`);
  return value;
}

/** The API resets this database on start, so only a `*_test` database is accepted (never the live `skillbridge`). */
function testDatabaseUrl(raw: string | undefined): string {
  const url = raw && raw.length > 0 ? raw : 'postgres://localhost:5432/skillbridge_e2e_test';
  const name = new URL(url).pathname.replace(/^\//, '');
  if (!name.endsWith('_test')) throw new Error(`E2E_DATABASE_URL must name a *_test database, got "${name}"`);
  return url;
}

const API_PORT = port('E2E_API_PORT', 4001);
const WEB_PORT = port('E2E_WEB_PORT', 5174);
const E2E_DB = testDatabaseUrl(process.env.E2E_DATABASE_URL);
const UPLOADS_DIR = process.env.E2E_UPLOADS_DIR || path.join(os.tmpdir(), `skillbridge-e2e-uploads-${API_PORT}`);
const WEB_URL = `http://localhost:${WEB_PORT}`;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: `playwright-report${WEB_PORT === 5174 ? '' : `-${WEB_PORT}`}` }]],
  outputDir: `test-results${WEB_PORT === 5174 ? '' : `-${WEB_PORT}`}`,
  use: {
    baseURL: WEB_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    viewport: { width: 1440, height: 1000 },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 } } }],
  webServer: [
    {
      command: `bash -c '. scripts/use-node.sh && cd backend && npx tsx src/db/reset.ts && exec npx tsx src/index.ts'`,
      env: {
        DATABASE_URL: E2E_DB,
        PORT: String(API_PORT),
        CLIENT_ORIGIN: WEB_URL,
        UPLOADS_DIR,
        NODE_ENV: 'test',
      },
      url: `http://localhost:${API_PORT}/api/health`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: `bash -c '. scripts/use-node.sh && exec npm run dev -w frontend'`,
      env: { WEB_PORT: String(WEB_PORT), VITE_API_PROXY_TARGET: `http://localhost:${API_PORT}` },
      url: WEB_URL,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
