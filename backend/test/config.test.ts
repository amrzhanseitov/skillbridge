import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';

const BASE = { DATABASE_URL: 'postgres://localhost:5432/skillbridge_test' } as const;

describe('loadConfig', () => {
  it('applies safe local defaults', () => {
    const config = loadConfig({ ...BASE, NODE_ENV: 'development' });
    expect(config.port).toBe(4000);
    expect(config.clientOrigins).toEqual(['http://localhost:5173']);
    expect(config.cookieSecure).toBe(false);
    expect(config.trustProxy).toBe(false);
    expect(config.webDistDir).toBeNull();
  });

  it('parses comma-separated origins and the trust-proxy hop count', () => {
    const config = loadConfig({
      ...BASE,
      CLIENT_ORIGIN: 'https://skillbridge.app, https://www.skillbridge.app',
      TRUST_PROXY: '1',
    });
    expect(config.clientOrigins).toEqual(['https://skillbridge.app', 'https://www.skillbridge.app']);
    expect(config.trustProxy).toBe(1);
  });

  it('refuses a permissive trust-proxy value that would let clients spoof their IP', () => {
    expect(() => loadConfig({ ...BASE, TRUST_PROXY: 'true' })).toThrow(/TRUST_PROXY/);
  });

  it('requires Secure session cookies in production', () => {
    expect(() => loadConfig({ ...BASE, NODE_ENV: 'production', COOKIE_SECURE: 'false' })).toThrow(/COOKIE_SECURE/);
    expect(loadConfig({ ...BASE, NODE_ENV: 'production', COOKIE_SECURE: 'true' }).cookieSecure).toBe(true);
  });

  it('reports every invalid variable', () => {
    expect(() => loadConfig({ NODE_ENV: 'staging' })).toThrow(/NODE_ENV[\s\S]*DATABASE_URL|DATABASE_URL[\s\S]*NODE_ENV/);
  });

  it('keeps uploads on disk, a pool of 10 and no production demo seed by default', () => {
    const config = loadConfig({ ...BASE });
    expect(config.uploadsStorage).toBe('disk');
    expect(config.databasePoolMax).toBe(10);
    expect(config.seedDemoData).toBe(false);
  });

  it('parses the upload storage, pool size and demo-seed switches', () => {
    const config = loadConfig({ ...BASE, UPLOADS_STORAGE: 'database', DATABASE_POOL_MAX: '3', SEED_DEMO_DATA: 'true' });
    expect(config.uploadsStorage).toBe('database');
    expect(config.databasePoolMax).toBe(3);
    expect(config.seedDemoData).toBe(true);
    expect(() => loadConfig({ ...BASE, UPLOADS_STORAGE: 's3' })).toThrow(/UPLOADS_STORAGE/);
    expect(() => loadConfig({ ...BASE, DATABASE_POOL_MAX: '0' })).toThrow(/DATABASE_POOL_MAX/);
  });
});

describe('loadConfig on Vercel (VERCEL=1)', () => {
  const VERCEL = {
    ...BASE,
    VERCEL: '1',
    VERCEL_URL: 'skillbridge-abc123-team.vercel.app',
    VERCEL_BRANCH_URL: 'skillbridge-git-main-team.vercel.app',
    VERCEL_PROJECT_PRODUCTION_URL: 'skillbridge.vercel.app',
  } as const;

  it('defaults to production over HTTPS behind one proxy, with uploads in the database', () => {
    const config = loadConfig(VERCEL);
    expect(config.env).toBe('production');
    expect(config.cookieSecure).toBe(true);
    expect(config.trustProxy).toBe(1);
    expect(config.uploadsStorage).toBe('database');
    expect(config.databasePoolMax).toBe(3);
  });

  it('allows the deployment, branch and production URLs instead of the localhost default', () => {
    expect(loadConfig(VERCEL).clientOrigins).toEqual([
      'https://skillbridge.vercel.app',
      'https://skillbridge-git-main-team.vercel.app',
      'https://skillbridge-abc123-team.vercel.app',
    ]);
  });

  it('adds CLIENT_ORIGIN (a custom domain) once, and explicit values still win', () => {
    const config = loadConfig({
      ...VERCEL,
      CLIENT_ORIGIN: 'https://skillbridge.kz, https://skillbridge.vercel.app',
      UPLOADS_STORAGE: 'disk',
      NODE_ENV: 'test',
    });
    expect(config.clientOrigins).toEqual([
      'https://skillbridge.kz',
      'https://skillbridge.vercel.app',
      'https://skillbridge-git-main-team.vercel.app',
      'https://skillbridge-abc123-team.vercel.app',
    ]);
    expect(config.uploadsStorage).toBe('disk');
    expect(config.env).toBe('test');
  });
});
