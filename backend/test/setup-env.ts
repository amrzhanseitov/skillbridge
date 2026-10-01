import http from 'node:http';

// Runs in every test worker before test files: point the app at the dedicated test database.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgres://localhost:5432/skillbridge_test';
process.env.CLIENT_ORIGIN = 'http://localhost:5173';
process.env.SESSION_TTL_DAYS = '30';
process.env.COOKIE_SECURE = 'false';

// One connection per request: no idle keep-alive sockets that the test server could close mid-reuse.
http.globalAgent = new http.Agent({ keepAlive: false });

// Avatar uploads go to a throwaway directory during tests.
process.env.UPLOADS_DIR = process.env.TEST_UPLOADS_DIR ?? `${process.env.TMPDIR ?? '/tmp'}/skillbridge-test-uploads`;
