import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, ORIGIN, registerAgent, resetDb } from './helpers.js';

const ctx = createTestContext();
const PASSWORD = 'correct-horse-42';
const NEW_PASSWORD = 'battery-staple-77';

beforeEach(async () => {
  await resetDb(ctx.db);
});

afterAll(async () => {
  await ctx.db.end();
});

/** A second device: signs the same account in again and returns that session's agent. */
async function signInAgain(email: string, password = PASSWORD) {
  const agent = request.agent(ctx.app);
  const res = await agent.post('/api/auth/login').set('Origin', ORIGIN).send({ email, password });
  expect(res.status).toBe(200);
  return agent;
}

async function sessionCount(userId: string): Promise<number> {
  const { rows } = await ctx.db.query<{ count: string }>('SELECT count(*) FROM sessions WHERE user_id = $1', [userId]);
  return Number(rows[0]?.count);
}

describe('POST /api/auth/password', () => {
  it('changes the password, keeps this session and signs every other device out', async () => {
    const { agent, user, body } = await registerAgent(ctx.app, { password: PASSWORD });
    const laptop = await signInAgain(body.email);
    const phone = await signInAgain(body.email);

    const res = await agent
      .post('/api/auth/password')
      .set('Origin', ORIGIN)
      .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ signedOutSessions: 2 });
    expect((await agent.get('/api/auth/me')).status).toBe(200);
    expect((await laptop.get('/api/auth/me')).status).toBe(401);
    expect((await phone.get('/api/auth/me')).status).toBe(401);
    expect(await sessionCount(user.id)).toBe(1);

    const oldLogin = await request(ctx.app).post('/api/auth/login').set('Origin', ORIGIN).send({ email: body.email, password: PASSWORD });
    expect(oldLogin.status).toBe(401);
    await signInAgain(body.email, NEW_PASSWORD);
  });

  it('refuses a wrong current password with a field error and changes nothing', async () => {
    const { agent, body } = await registerAgent(ctx.app, { password: PASSWORD });
    const other = await signInAgain(body.email);

    const res = await agent
      .post('/api/auth/password')
      .set('Origin', ORIGIN)
      .send({ currentPassword: 'not-my-password', newPassword: NEW_PASSWORD });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual([{ field: 'currentPassword', message: 'Current password is incorrect' }]);
    expect((await other.get('/api/auth/me')).status).toBe(200);
    await signInAgain(body.email, PASSWORD);
  });

  it('validates the new password: 8–128 characters and different from the current one', async () => {
    const { agent } = await registerAgent(ctx.app, { password: PASSWORD });
    const send = (newPassword: string) =>
      agent.post('/api/auth/password').set('Origin', ORIGIN).send({ currentPassword: PASSWORD, newPassword });

    const short = await send('short');
    expect(short.status).toBe(400);
    expect(short.body.error.details).toEqual([{ field: 'newPassword', message: 'Password must be at least 8 characters' }]);
    expect((await send('x'.repeat(129))).status).toBe(400);

    const same = await send(PASSWORD);
    expect(same.status).toBe(400);
    expect(same.body.error.details).toEqual([
      { field: 'newPassword', message: 'Choose a password different from the current one' },
    ]);
    expect((await agent.post('/api/auth/password').set('Origin', ORIGIN).send({ newPassword: NEW_PASSWORD })).status).toBe(400);
  });

  it('requires a session and an allowed origin', async () => {
    const anonymous = await request(ctx.app)
      .post('/api/auth/password')
      .set('Origin', ORIGIN)
      .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD });
    expect(anonymous.status).toBe(401);

    const { agent } = await registerAgent(ctx.app, { password: PASSWORD });
    const foreign = await agent
      .post('/api/auth/password')
      .set('Origin', 'https://evil.example')
      .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD });
    expect(foreign.status).toBe(403);
  });
});

describe('shared demo accounts (users.is_demo)', () => {
  it('can neither change the password nor sign the other visitors out', async () => {
    const { agent, user, body } = await registerAgent(ctx.app, { password: PASSWORD });
    await ctx.db.query('UPDATE users SET is_demo = true WHERE id = $1', [user.id]);
    const otherVisitor = await signInAgain(body.email);

    const change = await agent
      .post('/api/auth/password')
      .set('Origin', ORIGIN)
      .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD });
    expect(change.status).toBe(403);
    expect(change.body.error.message).toBe('This is a shared demo account, so its password and sessions cannot be changed');

    const others = await agent.post('/api/auth/logout-others').set('Origin', ORIGIN);
    expect(others.status).toBe(403);

    expect((await otherVisitor.get('/api/auth/me')).status).toBe(200);
    expect(await sessionCount(user.id)).toBe(2);
    await signInAgain(body.email, PASSWORD);
  });
});

describe('POST /api/auth/logout-others', () => {
  it('signs out every other session of this account only', async () => {
    const { agent, user, body } = await registerAgent(ctx.app, { password: PASSWORD });
    const tablet = await signInAgain(body.email);
    const stranger = await registerAgent(ctx.app);

    const res = await agent.post('/api/auth/logout-others').set('Origin', ORIGIN);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ signedOutSessions: 1 });
    expect((await agent.get('/api/auth/me')).status).toBe(200);
    expect((await tablet.get('/api/auth/me')).status).toBe(401);
    expect((await stranger.agent.get('/api/auth/me')).status).toBe(200);
    expect(await sessionCount(user.id)).toBe(1);

    const again = await agent.post('/api/auth/logout-others').set('Origin', ORIGIN);
    expect(again.body.data).toEqual({ signedOutSessions: 0 });
  });

  it('requires a session', async () => {
    expect((await request(ctx.app).post('/api/auth/logout-others').set('Origin', ORIGIN)).status).toBe(401);
  });
});
