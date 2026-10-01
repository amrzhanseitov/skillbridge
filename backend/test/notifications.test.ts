import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { type Actor, applyTo, createWorld, post, signUpCompany, signUpStudent, UNKNOWN_ID } from './fixtures.js';
import { createTestContext, ORIGIN, resetDb } from './helpers.js';

const ctx = createTestContext();

beforeEach(async () => {
  await resetDb(ctx.db);
});

afterAll(async () => {
  await ctx.db.end();
});

async function insertNotifications(userId: string, count: number, readCount = 0): Promise<void> {
  await ctx.db.query(
    `INSERT INTO notifications (user_id, message, link, created_at, read_at)
     SELECT $1, 'Notification ' || n, '/passport', now() - make_interval(mins => 100 - n),
            CASE WHEN n <= $3 THEN now() ELSE NULL END
     FROM generate_series(1, $2::int) AS n`,
    [userId, count, readCount],
  );
}

describe('GET /api/notifications', () => {
  it('requires a signed-in user', async () => {
    expect((await request(ctx.app).get('/api/notifications')).status).toBe(401);
    expect((await request(ctx.app).post('/api/notifications/read-all').set('Origin', ORIGIN)).status).toBe(401);
  });

  it('returns the latest 20 notifications, newest first, with the total unread count', async () => {
    const student = await signUpStudent(ctx.app);
    const other = await signUpStudent(ctx.app, 'Someone Else');
    await insertNotifications(student.user.id, 25, 3);
    await insertNotifications(other.user.id, 2);

    const res = await student.agent.get('/api/notifications');

    expect(res.status).toBe(200);
    expect(res.body.data.unreadCount).toBe(22);
    expect(res.body.data.items).toHaveLength(20);
    expect(res.body.data.items[0]).toEqual({
      id: expect.any(String),
      message: 'Notification 25',
      link: '/passport',
      readAt: null,
      createdAt: expect.any(String),
    });
    expect(res.body.data.items[19].message).toBe('Notification 6');
  });

  it('works for company users too', async () => {
    const company = await signUpCompany(ctx.app);
    await insertNotifications(company.user.id, 1);
    const res = await company.agent.get('/api/notifications');
    expect(res.body.data).toMatchObject({ unreadCount: 1, items: [{ message: 'Notification 1' }] });
  });
});

describe('POST /api/notifications/read-all', () => {
  it("marks only the caller's notifications as read", async () => {
    const student = await signUpStudent(ctx.app);
    const other = await signUpStudent(ctx.app, 'Someone Else');
    await insertNotifications(student.user.id, 3, 1);
    await insertNotifications(other.user.id, 2);

    const res = await post(student, '/api/notifications/read-all');

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ unreadCount: 0 });
    const after = await student.agent.get('/api/notifications');
    expect(after.body.data.unreadCount).toBe(0);
    expect(after.body.data.items.every((item: { readAt: string | null }) => typeof item.readAt === 'string')).toBe(true);
    const untouched = await other.agent.get('/api/notifications');
    expect(untouched.body.data.unreadCount).toBe(2);
  });
});

describe('POST /api/notifications/:id/read (v0.0.2)', () => {
  async function idsOf(userId: string): Promise<string[]> {
    const { rows } = await ctx.db.query<{ id: string }>(
      'SELECT id FROM notifications WHERE user_id = $1 ORDER BY created_at DESC, id DESC',
      [userId],
    );
    return rows.map((row) => row.id);
  }

  it('marks one of your notifications read, idempotently, and returns the remaining unread count', async () => {
    const student = await signUpStudent(ctx.app);
    await insertNotifications(student.user.id, 3);
    const [first] = await idsOf(student.user.id);

    const res = await post(student, `/api/notifications/${first}/read`);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ unreadCount: 2 });
    expect((await post(student, `/api/notifications/${first}/read`)).body.data).toEqual({ unreadCount: 2 });

    const list = (await student.agent.get('/api/notifications')).body.data;
    expect(list.unreadCount).toBe(2);
    expect(list.items.find((item: { id: string }) => item.id === first).readAt).toEqual(expect.any(String));
  });

  it("answers 404 for someone else's, unknown or malformed ids, and 401 when signed out", async () => {
    const student = await signUpStudent(ctx.app);
    const other = await signUpStudent(ctx.app, 'Someone Else');
    await insertNotifications(other.user.id, 1);
    const [foreign] = await idsOf(other.user.id);

    const res = await post(student, `/api/notifications/${foreign}/read`);
    expect(res.status).toBe(404);
    expect(res.body.error).toEqual({ code: 'NOT_FOUND', message: 'Notification not found' });
    expect((await post(student, `/api/notifications/${UNKNOWN_ID}/read`)).status).toBe(404);
    expect((await post(student, '/api/notifications/not-an-id/read')).status).toBe(404);
    expect((await request(ctx.app).post(`/api/notifications/${foreign}/read`).set('Origin', ORIGIN)).status).toBe(401);
    expect((await other.agent.get('/api/notifications')).body.data.unreadCount).toBe(1);
  });
});

describe('message notifications (v0.0.2)', () => {
  async function messageRows(userId: string) {
    const { rows } = await ctx.db.query<{ message: string; link: string; read_at: Date | null }>(
      `SELECT message, link, read_at FROM notifications WHERE user_id = $1 AND kind = 'message' ORDER BY created_at DESC`,
      [userId],
    );
    return rows;
  }

  async function unreadState(actor: Actor) {
    const [threads, list] = await Promise.all([
      actor.agent.get('/api/messages/threads'),
      actor.agent.get('/api/notifications'),
    ]);
    return { unreadTotal: threads.body.data.unreadTotal as number, unreadMessages: list.body.data.unreadMessages as number };
  }

  it('coalesces messages into one unread notification per thread that never contains the body', async () => {
    const { company, student, project } = await createWorld(ctx.app);
    const application = await applyTo(student, project.id);
    const threadPath = `/api/applications/${application.id}/messages`;

    expect((await post(company, threadPath, { body: 'Secret onboarding details' })).status).toBe(201);
    expect((await post(company, threadPath, { body: 'Second secret' })).status).toBe(201);

    const rows = await messageRows(student.user.id);
    expect(rows).toEqual([
      { message: `New message from Stripe about ${project.title}`, link: `/messages?application=${application.id}`, read_at: null },
    ]);
    expect(await unreadState(student)).toEqual({ unreadTotal: 1, unreadMessages: 1 });

    expect((await post(student, threadPath, { body: 'Got it' })).status).toBe(201);
    expect(await messageRows(company.user.id)).toEqual([
      expect.objectContaining({ message: `New message from Amir Zhanseitov about ${project.title}`, read_at: null }),
    ]);
    // Replying marks the thread (and its notification) read for the sender's side.
    expect(await unreadState(student)).toEqual({ unreadTotal: 0, unreadMessages: 0 });
    expect((await messageRows(student.user.id))[0]?.read_at).toEqual(expect.any(Date));
  });

  it('POST …/messages/read clears the thread unread count and its message notification', async () => {
    const { company, student, project } = await createWorld(ctx.app);
    const application = await applyTo(student, project.id);
    const threadPath = `/api/applications/${application.id}/messages`;
    await post(student, threadPath, { body: 'Hello!' });
    expect(await unreadState(company)).toEqual({ unreadTotal: 1, unreadMessages: 1 });
    const before = (await company.agent.get('/api/notifications')).body.data.unreadCount as number;

    // Reading with GET alone does not mark anything read.
    await company.agent.get(threadPath);
    expect((await unreadState(company)).unreadTotal).toBe(1);

    const res = await post(company, `${threadPath}/read`);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ ok: true });
    expect(await unreadState(company)).toEqual({ unreadTotal: 0, unreadMessages: 0 });
    expect((await company.agent.get('/api/notifications')).body.data.unreadCount).toBe(before - 1);
    expect((await messageRows(company.user.id))[0]?.read_at).toEqual(expect.any(Date));
    // The other side's state is untouched.
    expect((await company.agent.get('/api/messages/threads')).body.data.items[0].unreadCount).toBe(0);
    expect((await student.agent.get('/api/messages/threads')).body.data.items[0].unreadCount).toBe(0);
  });
});
