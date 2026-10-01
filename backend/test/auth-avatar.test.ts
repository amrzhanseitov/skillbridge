import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { signUpCompany, signUpStudent } from './fixtures.js';
import { createTestContext, resetDb } from './helpers.js';

const ctx = createTestContext();

beforeEach(async () => {
  await resetDb(ctx.db);
});

afterAll(async () => {
  await ctx.db.end();
});

describe('AuthUser.avatarUrl', () => {
  it('uses users.avatar_url for company users', async () => {
    const company = await signUpCompany(ctx.app, 'Stripe', 'Sarah Chen');
    await ctx.db.query('UPDATE users SET avatar_url = $2 WHERE id = $1', [company.user.id, '/images/avatars/sarah.png']);

    const me = await company.agent.get('/api/auth/me');

    expect(me.body.data.user.avatarUrl).toBe('/images/avatars/sarah.png');
  });

  it('prefers the student profile avatar over users.avatar_url', async () => {
    const student = await signUpStudent(ctx.app, 'Amir Zhanseitov');
    await ctx.db.query('UPDATE users SET avatar_url = $2 WHERE id = $1', [student.user.id, '/fallback.png']);
    expect((await student.agent.get('/api/auth/me')).body.data.user.avatarUrl).toBe('/fallback.png');

    await ctx.db.query('UPDATE student_profiles SET avatar_url = $2 WHERE user_id = $1', [
      student.user.id,
      '/images/avatars/amir.png',
    ]);
    const me = await student.agent.get('/api/auth/me');

    expect(me.body.data.user.avatarUrl).toBe('/images/avatars/amir.png');
  });
});
