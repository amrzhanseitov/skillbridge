import { createServer, type Server } from 'node:http';
import express, { type Request } from 'express';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { loadConfig } from '../src/config.js';
import { sendData } from '../src/lib/http.js';
import { logger } from '../src/lib/logger.js';
import { rateLimitKey, userRateLimit } from '../src/middleware/rate-limit.js';
import type { AuthUser } from '../src/modules/auth/types.js';

const BASE_ENV = { DATABASE_URL: 'postgres://localhost:5432/skillbridge_test' } as const;
const devConfig = loadConfig({ ...BASE_ENV, NODE_ENV: 'development' });
const testConfig = loadConfig({ ...BASE_ENV, NODE_ENV: 'test' });

function fakeUser(id: string): AuthUser {
  return { id, email: `${id}@example.com`, fullName: id, role: 'company', avatarUrl: null, company: null };
}

/** A tiny app: `x-test-user` plays the session, then the limiter under test guards GET /limited. */
function limitedServer(limiter: express.RequestHandler): Server {
  const app = express();
  app.use((req, _res, next) => {
    const id = req.get('x-test-user');
    if (id) req.auth = fakeUser(id);
    next();
  });
  app.get('/limited', limiter, (_req, res) => sendData(res, { ok: true }));
  return createServer(app);
}

describe('rateLimitKey', () => {
  it('keys a signed-in user by id, whatever their IP', () => {
    const req = { auth: fakeUser('u-1'), ip: '203.0.113.9' } as unknown as Request;
    expect(rateLimitKey(req)).toBe('user:u-1');
  });

  it('falls back to the IP, grouping IPv6 addresses into their /56 network', () => {
    expect(rateLimitKey({ ip: '203.0.113.9' } as unknown as Request)).toBe('203.0.113.9');
    expect(rateLimitKey({ ip: '2001:db8:abcd:12::1' } as unknown as Request)).toBe('2001:db8:abcd::/56');
    expect(rateLimitKey({ ip: '2001:db8:abcd:12::2' } as unknown as Request)).toBe('2001:db8:abcd::/56');
  });
});

describe('userRateLimit (built with env "development")', () => {
  const errorSpy = vi.spyOn(logger, 'error');
  const warnSpy = vi.spyOn(logger, 'warn');
  let server: Server;

  beforeAll(async () => {
    server = limitedServer(userRateLimit(devConfig, { windowMs: 60_000, limit: 2 }));
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  afterEach(() => {
    errorSpy.mockClear();
    warnSpy.mockClear();
  });

  it('builds without express-rate-limit validation errors (ERR_ERL_KEY_GEN_IPV6)', () => {
    const fresh = userRateLimit(devConfig, { windowMs: 60_000, limit: 5 });
    expect(typeof fresh).toBe('function');
    expect(errorSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('limits each user separately and answers 429 with the API envelope', async () => {
    const asUser = (id: string) => request(server).get('/limited').set('x-test-user', id);
    expect((await asUser('alice')).status).toBe(200);
    expect((await asUser('alice')).status).toBe(200);
    const limited = await asUser('alice');
    expect(limited.status).toBe(429);
    expect(limited.body).toEqual({
      success: false,
      data: null,
      error: { code: 'RATE_LIMITED', message: 'Too many requests, please try again in a few minutes' },
    });
    expect(limited.headers.ratelimit).toMatch(/r=0/);

    expect((await asUser('bob')).status).toBe(200);
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it('keys anonymous requests by IP, separately from signed-in users on the same IP', async () => {
    const anonymous = () => request(server).get('/limited');
    expect((await anonymous()).status).toBe(200);
    expect((await anonymous()).status).toBe(200);
    expect((await anonymous()).status).toBe(429);
    expect((await request(server).get('/limited').set('x-test-user', 'carol')).status).toBe(200);
  });
});

describe('userRateLimit in tests', () => {
  it('is skipped when env is "test", like the other limiters', async () => {
    const server = limitedServer(userRateLimit(testConfig, { windowMs: 60_000, limit: 1 }));
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    try {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        expect((await request(server).get('/limited').set('x-test-user', 'dave')).status).toBe(200);
      }
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
