import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, ORIGIN, registerAgent, resetDb } from './helpers.js';

const ctx = createTestContext();

beforeEach(async () => {
  await resetDb(ctx.db);
});

afterAll(async () => {
  await ctx.db.end();
});

describe('POST /api/auth/register', () => {
  it('creates a student, returns it without secrets and sets an httpOnly session cookie', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/register')
      .set('Origin', ORIGIN)
      .send({ fullName: 'Alex Johnson', email: 'Alex@Example.com', password: 'correct-horse-42', role: 'student' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user).toMatchObject({ fullName: 'Alex Johnson', email: 'alex@example.com', role: 'student' });
    expect(JSON.stringify(res.body)).not.toContain('password');
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toContain('sb_session=');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
  });

  it('rejects a duplicate email regardless of case', async () => {
    await registerAgent(ctx.app, { email: 'dup@example.com' });
    const res = await request(ctx.app)
      .post('/api/auth/register')
      .set('Origin', ORIGIN)
      .send({ fullName: 'Other', email: 'DUP@example.com', password: 'correct-horse-42', role: 'student' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('validates input and reports field errors', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/register')
      .set('Origin', ORIGIN)
      .send({ fullName: '', email: 'not-an-email', password: 'short', role: 'admin' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    const fields = res.body.error.details.map((d: { field: string }) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['fullName', 'email', 'password', 'role']));
  });

  it('requires a company name for company accounts', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/register')
      .set('Origin', ORIGIN)
      .send({ fullName: 'Dana Lee', email: 'dana@acme.com', password: 'correct-horse-42', role: 'company' });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('companyName');
  });

  it('creates a company profile for company accounts', async () => {
    const { user } = await registerAgent(ctx.app, { role: 'company', companyName: 'Acme Labs' });
    expect(user.role).toBe('company');
    expect(user.company).toMatchObject({ name: 'Acme Labs' });
  });

  it('rejects state-changing requests from a foreign origin', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/register')
      .set('Origin', 'https://evil.example')
      .send({ fullName: 'Eve', email: 'eve@example.com', password: 'correct-horse-42', role: 'student' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('BAD_ORIGIN');
  });
});

describe('POST /api/auth/login', () => {
  it('signs in with the right credentials', async () => {
    await registerAgent(ctx.app, { email: 'sam@example.com', password: 'correct-horse-42' });
    const res = await request(ctx.app)
      .post('/api/auth/login')
      .set('Origin', ORIGIN)
      .send({ email: 'SAM@example.com', password: 'correct-horse-42' });
    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe('sam@example.com');
    expect(String(res.headers['set-cookie'])).toContain('sb_session=');
  });

  it('returns the same generic error for a wrong password and an unknown email', async () => {
    await registerAgent(ctx.app, { email: 'sam@example.com', password: 'correct-horse-42' });
    const wrongPassword = await request(ctx.app)
      .post('/api/auth/login')
      .set('Origin', ORIGIN)
      .send({ email: 'sam@example.com', password: 'nope-nope-nope' });
    const unknownEmail = await request(ctx.app)
      .post('/api/auth/login')
      .set('Origin', ORIGIN)
      .send({ email: 'ghost@example.com', password: 'nope-nope-nope' });
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error.message).toBe(unknownEmail.body.error.message);
  });
});

describe('session lifecycle', () => {
  it('GET /api/auth/me returns the current user for a valid session and 401 otherwise', async () => {
    const { agent } = await registerAgent(ctx.app, { email: 'me@example.com' });
    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe('me@example.com');

    const anonymous = await request(ctx.app).get('/api/auth/me');
    expect(anonymous.status).toBe(401);
  });

  it('logout invalidates the session', async () => {
    const { agent } = await registerAgent(ctx.app);
    const out = await agent.post('/api/auth/logout').set('Origin', ORIGIN);
    expect(out.status).toBe(200);
    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(401);
  });

  it('treats expired sessions as signed out', async () => {
    const { agent } = await registerAgent(ctx.app);
    await ctx.db.query(`UPDATE sessions SET expires_at = now() - interval '1 minute'`);
    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(401);
  });

  it('ignores a forged session cookie', async () => {
    const res = await request(ctx.app).get('/api/auth/me').set('Cookie', 'sb_session=forged-token');
    expect(res.status).toBe(401);
  });
});

describe('infrastructure', () => {
  it('GET /api/health reports ok', async () => {
    const res = await request(ctx.app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ok');
  });

  it('returns a JSON 404 for unknown API routes', async () => {
    const res = await request(ctx.app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('rejects malformed JSON bodies with a 400', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/login')
      .set('Origin', ORIGIN)
      .set('Content-Type', 'application/json')
      .send('{"email":');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
