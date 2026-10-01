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
});
