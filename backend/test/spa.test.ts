import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { createPool } from '../src/db/pool.js';

// Serving the built frontend from the API (single-server production mode).
const distDir = mkdtempSync(path.join(tmpdir(), 'skillbridge-dist-'));
mkdirSync(path.join(distDir, 'assets'));
writeFileSync(path.join(distDir, 'index.html'), '<!doctype html><title>SkillBridge</title><div id="root"></div>');
writeFileSync(path.join(distDir, 'assets', 'app-123.js'), 'console.log("app")');

const config = { ...loadConfig(), webDistDir: distDir };
const db = createPool(config.databaseUrl);
const server: Server = createServer(createApp({ config, db }));

beforeAll(() => new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve)));
afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await db.end();
});

describe('built SPA serving', () => {
  it('returns index.html for client-side routes, with security headers', async () => {
    const res = await request(server).get('/projects/some-id');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
    expect(res.text).toContain('<div id="root">');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['cache-control']).toBe('no-cache');
  });

  it('serves hashed assets with long-lived caching', async () => {
    const res = await request(server).get('/assets/app-123.js');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toContain('immutable');
  });

  it('keeps JSON 404s for unknown API routes and plain 404s for missing assets', async () => {
    const api = await request(server).get('/api/nope');
    expect(api.status).toBe(404);
    expect(api.body.error.code).toBe('NOT_FOUND');
    const asset = await request(server).get('/assets/missing.js');
    expect(asset.status).toBe(404);
  });

  it('does not answer non-GET requests with the SPA shell', async () => {
    const res = await request(server).post('/projects').set('Origin', 'http://localhost:5173');
    expect(res.status).toBe(404);
  });
});
