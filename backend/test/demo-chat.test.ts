import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { refreshDemoChat } from '../src/db/demo-chat.js';
import { seedDatabase } from '../src/db/seed.js';
import { applicationId } from '../src/db/seed-ids.js';
import type { Agent } from './fixtures.js';
import { createTestContext, ORIGIN, resetDb } from './helpers.js';

const ctx = createTestContext();
const AMIR_THREAD = applicationId('amir-stripe-checkout');
const EMILY_THREAD = applicationId('emily-stripe-cs-automation');

async function login(email: string): Promise<Agent> {
  const agent = request.agent(ctx.app);
  const res = await agent.post('/api/auth/login').set('Origin', ORIGIN).send({ email, password: 'skillbridge' });
  expect(res.status).toBe(200);
  return agent;
}

async function messageCount(applicationIdValue: string): Promise<number> {
  const { rows } = await ctx.db.query<{ n: number }>(
    'SELECT count(*)::int AS n FROM application_messages WHERE application_id = $1',
    [applicationIdValue],
  );
  return rows[0]?.n ?? 0;
}

beforeAll(async () => {
  await resetDb(ctx.db);
  await seedDatabase(ctx.db);
});

afterAll(async () => {
  await ctx.db.end();
});

describe('refreshDemoChat', () => {
  it('continues the seeded conversations with fresh messages and unread dots for both demo users', async () => {
    const now = new Date();
    const result = await refreshDemoChat(ctx.db, { now, env: 'test' });
    expect(result.threads).toEqual(expect.arrayContaining(['amir-stripe-checkout', 'emily-stripe-cs-automation']));

    const amir = await login('student@skillbridge.dev');
    const thread = await amir.get(`/api/applications/${AMIR_THREAD}/messages`);
    expect(thread.status).toBe(200);
    const items: Array<{ body: string; createdAt: string; mine: boolean }> = thread.body.data.items;
    const last = items.at(-1);
    expect(last?.mine).toBe(false);
    expect(last?.body).toMatch(/CVC/);
    expect(now.getTime() - Date.parse(last?.createdAt ?? '')).toBeLessThan(5 * 60_000);

    const amirNotifications = await amir.get('/api/notifications');
    expect(amirNotifications.body.data.unreadMessages).toBeGreaterThanOrEqual(1);

    const sarah = await login('company@skillbridge.dev');
    const sarahNotifications = await sarah.get('/api/notifications');
    expect(sarahNotifications.body.data.unreadMessages).toBeGreaterThanOrEqual(1);
    expect(JSON.stringify(sarahNotifications.body.data.items)).toContain('New message from Emily Zhao');
  });

  it('replaces its own messages on every run instead of piling them up', async () => {
    const before = { amir: await messageCount(AMIR_THREAD), emily: await messageCount(EMILY_THREAD) };
    await refreshDemoChat(ctx.db, { env: 'test' });
    await refreshDemoChat(ctx.db, { env: 'test' });
    expect({ amir: await messageCount(AMIR_THREAD), emily: await messageCount(EMILY_THREAD) }).toEqual(before);

    // At most one unread "New message" notification per person for the thread, however often it is refreshed.
    const { rows } = await ctx.db.query<{ email: string; n: number }>(
      `SELECT u.email, count(*)::int AS n FROM notifications n JOIN users u ON u.id = n.user_id
       WHERE n.kind = 'message' AND n.ref_id = $1 AND n.read_at IS NULL
       GROUP BY u.email ORDER BY u.email`,
      [AMIR_THREAD],
    );
    expect(rows.find((row) => row.email === 'student@skillbridge.dev')?.n).toBe(1);
    expect(rows.every((row) => row.n === 1)).toBe(true);
  });

  it('refuses to run in production', async () => {
    await expect(refreshDemoChat(ctx.db, { env: 'production' })).rejects.toThrow(/production/);
  });
});
