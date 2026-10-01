import { createServer, type Server } from 'node:http';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { logger } from '../src/lib/logger.js';
import {
  type Actor,
  advanceTo,
  applyTo,
  blockCompany,
  companyOf,
  createWorld,
  insertCompany,
  insertMessage,
  insertProject,
  type Json,
  post,
  postProject,
  signUpCompany,
  signUpStudent,
  UNKNOWN_ID,
} from './fixtures.js';
import { createTestContext, ORIGIN, registerAgent, resetDb } from './helpers.js';

const ctx = createTestContext();

beforeEach(async () => {
  await resetDb(ctx.db);
});

afterAll(async () => {
  await ctx.db.end();
});

const threadPath = (applicationId: string) => `/api/applications/${applicationId}/messages`;

function send(actor: Actor, applicationId: string, body: string) {
  return post(actor, threadPath(applicationId), { body });
}

async function thread(actor: Actor, applicationId: string, query: Json = {}) {
  const res = await actor.agent.get(threadPath(applicationId)).query(query);
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body.data;
}

/** Stripe (Sarah) + Amir with an `applied` application. */
async function applied() {
  const world = await createWorld(ctx.app);
  const application = await applyTo(world.student, world.project.id);
  return { ...world, applicationId: application.id };
}

describe('access', () => {
  it('requires a signed-in participant: 401, 403 for other students and companies, 404 for unknown ids', async () => {
    const { applicationId } = await applied();
    const outsider = await signUpStudent(ctx.app, 'Other Student');
    const otherCompany = await signUpCompany(ctx.app, 'Brex', 'Pat Doe');

    expect((await request(ctx.app).get(threadPath(applicationId))).status).toBe(401);
    expect((await request(ctx.app).get('/api/messages/threads')).status).toBe(401);
    for (const actor of [outsider, otherCompany]) {
      expect((await actor.agent.get(threadPath(applicationId))).status).toBe(403);
      expect((await send(actor, applicationId, 'Hi')).status).toBe(403);
      expect((await post(actor, `${threadPath(applicationId)}/read`)).status).toBe(403);
    }
    const unknown = await outsider.agent.get(threadPath(UNKNOWN_ID));
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.message).toBe('Application not found');
    expect((await outsider.agent.get(threadPath('not-a-uuid'))).status).toBe(404);
    expect((await send(outsider, 'not-a-uuid', 'Hi')).status).toBe(404);
    expect((await post(outsider, `${threadPath(UNKNOWN_ID)}/read`)).status).toBe(404);
  });
});

describe('GET /api/applications/:id/messages', () => {
  it('starts empty; shows the counterpart, the project and `mine` from the viewer side', async () => {
    const { company, student, project, applicationId } = await applied();
    const empty = await thread(student, applicationId);
    expect(empty).toMatchObject({
      applicationId,
      applicationStatus: 'applied',
      project: { id: project.id, title: project.title },
      counterpart: {
        name: 'Stripe',
        role: 'company',
        studentId: null,
        company: { id: companyOf(company), name: 'Stripe', isVerified: false, logoUrl: null },
      },
      items: [],
      canSend: true,
      readOnlyReason: null,
    });

    expect((await send(student, applicationId, '  Hello Sarah!  ')).status).toBe(201);
    const forCompany = await thread(company, applicationId);
    expect(forCompany.counterpart).toEqual({
      name: 'Amir Zhanseitov',
      avatarUrl: null,
      role: 'student',
      studentId: student.user.id,
      company: null,
    });
    expect(forCompany.items).toEqual([
      {
        id: expect.any(String),
        body: 'Hello Sarah!',
        createdAt: expect.any(String),
        mine: false,
        senderRole: 'student',
        senderName: 'Amir Zhanseitov',
        senderAvatarUrl: null,
      },
    ]);
    expect((await thread(student, applicationId)).items[0].mine).toBe(true);
  });

  it('lists oldest first, keeps the latest 200 and with `after` returns only newer messages', async () => {
    const { student, applicationId } = await applied();
    await ctx.db.query(
      `INSERT INTO application_messages (application_id, sender_role, body, created_at)
       SELECT $1, CASE WHEN n % 2 = 0 THEN 'company' ELSE 'student' END, 'Message ' || n,
              now() - make_interval(mins => 300 - n)
       FROM generate_series(1, 205) AS n`,
      [applicationId],
    );
    const all = await thread(student, applicationId);
    expect(all.items).toHaveLength(200);
    expect(all.items[0].body).toBe('Message 6');
    expect(all.items[199].body).toBe('Message 205');

    const newer = await thread(student, applicationId, { after: all.items[197].createdAt });
    expect(newer.items.map((item: { body: string }) => item.body)).toEqual(['Message 204', 'Message 205']);
    expect((await thread(student, applicationId, { after: all.items[199].createdAt })).items).toEqual([]);
    expect((await student.agent.get(threadPath(applicationId)).query({ after: 'yesterday' })).status).toBe(400);
  });
});

describe('POST /api/applications/:id/messages', () => {
  it('stores a trimmed body of 1–2000 characters and returns it (201)', async () => {
    const { company, applicationId } = await applied();
    const res = await send(company, applicationId, '  Welcome aboard!  ');
    expect(res.status).toBe(201);
    expect(res.body.data.message).toMatchObject({ body: 'Welcome aboard!', mine: true, senderRole: 'company', senderName: 'Sarah Chen' });

    expect((await send(company, applicationId, 'x'.repeat(2000))).status).toBe(201);
    const tooLong = await send(company, applicationId, 'x'.repeat(2001));
    expect(tooLong.status).toBe(400);
    expect(tooLong.body.error.code).toBe('VALIDATION_ERROR');
    expect((await send(company, applicationId, '   ')).status).toBe(400);
    expect((await post(company, threadPath(applicationId), {})).status).toBe(400);
  });

  it('lets an applied student send one message until the company replies', async () => {
    const { company, student, applicationId } = await applied();
    expect((await send(student, applicationId, 'Is the work remote?')).status).toBe(201);

    const blocked = await send(student, applicationId, 'Any news?');
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.message).toBe('Wait for Stripe to reply before sending another message');
    expect(await thread(student, applicationId)).toMatchObject({
      canSend: false,
      readOnlyReason: 'Wait for Stripe to reply before sending another message',
    });
    expect((await thread(company, applicationId)).canSend).toBe(true);

    expect((await send(company, applicationId, 'Yes, fully remote.')).status).toBe(201);
    expect((await send(student, applicationId, 'Great, thanks!')).status).toBe(201);
    expect((await send(student, applicationId, 'One more question.')).status).toBe(201);
  });

  it('keeps one thread across withdraw and apply again: history stays and the company still owes a reply', async () => {
    const { company, student, project, applicationId } = await applied();
    expect((await send(student, applicationId, 'Is the work remote?')).status).toBe(201);
    expect((await post(student, `/api/applications/${applicationId}/withdraw`)).status).toBe(200);

    const again = await applyTo(student, project.id, 'Applying again.');
    expect(again.id).toBe(applicationId);
    const reopened = await thread(student, applicationId);
    expect(reopened.items.map((item: { body: string }) => item.body)).toEqual(['Is the work remote?']);
    expect(reopened).toMatchObject({
      applicationStatus: 'applied',
      canSend: false,
      readOnlyReason: 'Wait for Stripe to reply before sending another message',
    });
    expect((await send(student, applicationId, 'Any news?')).status).toBe(409);

    expect((await send(company, applicationId, 'Yes, fully remote.')).status).toBe(201);
    expect((await send(student, applicationId, 'Thanks!')).status).toBe(201);
  });

  it('has no pre-reply guard once the work started', async () => {
    const world = await applied();
    await advanceTo('in_progress', world, world.applicationId);
    expect((await send(world.student, world.applicationId, 'Started!')).status).toBe(201);
    expect((await send(world.student, world.applicationId, 'First draft is up.')).status).toBe(201);
  });
});

describe('read-only threads', () => {
  const CLOSED = 'This conversation is closed';

  async function expectReadOnly(actor: Actor, applicationId: string, reason: string) {
    expect(await thread(actor, applicationId)).toMatchObject({ canSend: false, readOnlyReason: reason });
    const res = await send(actor, applicationId, 'Hello?');
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({ code: 'CONFLICT', message: reason });
  }

  it('closes declined and withdrawn applications for both sides', async () => {
    const declined = await applied();
    await send(declined.company, declined.applicationId, 'Thanks for applying.');
    await advanceTo('declined', declined, declined.applicationId);
    await expectReadOnly(declined.student, declined.applicationId, CLOSED);
    await expectReadOnly(declined.company, declined.applicationId, CLOSED);
    expect((await thread(declined.student, declined.applicationId)).items).toHaveLength(1);

    const project = await insertProject(ctx.db, { companyId: companyOf(declined.company), title: 'Second project' });
    const withdrawn = await applyTo(declined.student, project);
    expect((await post(declined.student, `/api/applications/${withdrawn.id}/withdraw`)).status).toBe(200);
    await expectReadOnly(declined.student, withdrawn.id, CLOSED);
    await expectReadOnly(declined.company, withdrawn.id, CLOSED);
  });

  it('closes threads with a company the student blocked, for both sides', async () => {
    const { company, student, applicationId } = await applied();
    await blockCompany(ctx.db, student.user.id, companyOf(company));
    await expectReadOnly(student, applicationId, CLOSED);
    await expectReadOnly(company, applicationId, CLOSED);
  });

  it('closes 30 days after completion', async () => {
    const world = await applied();
    await advanceTo('completed', world, world.applicationId);
    expect((await send(world.student, world.applicationId, 'Thanks for the review!')).status).toBe(201);

    await ctx.db.query(`UPDATE reviews SET created_at = now() - interval '31 days' WHERE application_id = $1`, [
      world.applicationId,
    ]);
    await expectReadOnly(world.company, world.applicationId, 'Conversations close 30 days after completion');
  });

  it('is read-only while the company has no owner', async () => {
    const student = await signUpStudent(ctx.app);
    const companyId = await insertCompany(ctx.db, { name: 'Linear', ownerId: null });
    const application = await applyTo(student, await insertProject(ctx.db, { companyId, title: 'Sentiment model' }));
    await expectReadOnly(student, application.id, "Linear doesn't have an active SkillBridge account yet");
  });
});

describe('GET /api/messages/threads', () => {
  it('lists threads with messages, newest last message first, with previews and unread counts', async () => {
    const { company, student, applicationId } = await applied();
    const second = await applyTo(student, await insertProject(ctx.db, { companyId: companyOf(company), title: 'API docs' }));
    await applyTo(student, await insertProject(ctx.db, { companyId: companyOf(company), title: 'Silent project' }));
    await insertMessage(ctx.db, { applicationId, senderRole: 'student', body: 'Older question', minutesAgo: 30 });
    await insertMessage(ctx.db, { applicationId: second.id, senderRole: 'company', body: `Hi ${'long '.repeat(40)}`, minutesAgo: 5 });

    const res = await company.agent.get('/api/messages/threads');
    expect(res.status).toBe(200);
    const { items, unreadTotal } = res.body.data;
    expect(items.map((item: { applicationId: string }) => item.applicationId)).toEqual([second.id, applicationId]);
    expect(items[0]).toMatchObject({
      applicationStatus: 'applied',
      project: { title: 'API docs' },
      counterpart: { name: 'Amir Zhanseitov', role: 'student', studentId: student.user.id },
      lastMessage: { mine: true, createdAt: expect.any(String) },
      unreadCount: 0,
    });
    expect(Array.from(items[0].lastMessage.preview as string)).toHaveLength(140);
    expect(items[1]).toMatchObject({ lastMessage: { preview: 'Older question', mine: false }, unreadCount: 1 });
    expect(unreadTotal).toBe(1);

    const forStudent = (await student.agent.get('/api/messages/threads')).body.data;
    expect(forStudent.unreadTotal).toBe(1);
    expect(forStudent.items[0]).toMatchObject({ counterpart: { name: 'Stripe', role: 'company' }, unreadCount: 1 });
    expect((await (await signUpStudent(ctx.app, 'No Threads')).agent.get('/api/messages/threads')).body.data).toEqual({
      items: [],
      unreadTotal: 0,
    });
  });
});

describe('POST /api/messages/:id/report', () => {
  it('persists one report per reporter (idempotent), refuses your own messages and outsiders', async () => {
    const warn = vi.spyOn(logger, 'warn');
    const { company, student, applicationId } = await applied();
    const sent = await send(company, applicationId, 'Please pay a $50 onboarding fee.');
    const messageId = sent.body.data.message.id as string;
    const reportPath = `/api/messages/${messageId}/report`;

    expect((await post(student, reportPath, { reason: 'Asks for money' })).body).toEqual({
      success: true,
      data: { ok: true },
      error: null,
    });
    expect((await post(student, reportPath, { reason: 'Again' })).status).toBe(200);
    expect((await post(student, reportPath)).status).toBe(200);
    const { rows } = await ctx.db.query('SELECT reporter_id, reason FROM message_reports WHERE message_id = $1', [messageId]);
    expect(rows).toEqual([{ reporter_id: student.user.id, reason: 'Asks for money' }]);
    expect(warn).toHaveBeenCalledWith({ messageId, reporterId: student.user.id }, expect.any(String));
    warn.mockRestore();

    const own = await post(company, reportPath, { reason: 'x' });
    expect(own.status).toBe(409);
    expect(own.body.error.message).toBe("You can't report your own message");
    expect((await post(await signUpStudent(ctx.app, 'Nosy'), reportPath)).status).toBe(403);
    expect((await post(student, reportPath, { reason: 'r'.repeat(501) })).status).toBe(400);
    expect((await post(student, `/api/messages/${UNKNOWN_ID}/report`)).status).toBe(404);
    expect((await post(student, '/api/messages/nope/report')).status).toBe(404);
    expect((await request(ctx.app).post(reportPath).set('Origin', ORIGIN)).status).toBe(401);
  });
});

describe('per-user rate limits (app built with env "development")', () => {
  async function devServer(): Promise<Server> {
    const server = createServer(createApp({ config: { ...loadConfig(), env: 'development' }, db: ctx.db }));
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    return server;
  }

  it('allows 30 messages per 10 minutes and 10 reports per hour per user', async () => {
    const server = await devServer();
    try {
      const company = await registerAgent(server, { role: 'company', companyName: 'Stripe', fullName: 'Sarah Chen' });
      const student = await registerAgent(server, { role: 'student', fullName: 'Amir Zhanseitov' });
      const companyActor: Actor = { agent: company.agent, user: company.user };
      const studentActor: Actor = { agent: student.agent, user: student.user };
      const project = await postProject(companyActor);
      const application = await applyTo(studentActor, project.id);

      const statuses: number[] = [];
      for (let n = 1; n <= 30; n += 1) statuses.push((await send(companyActor, application.id, `Update ${n}`)).status);
      expect(statuses).toEqual(Array<number>(30).fill(201));
      const limited = await send(companyActor, application.id, 'One too many');
      expect(limited.status).toBe(429);
      expect(limited.body.error.code).toBe('RATE_LIMITED');
      // Other routes of the router keep working.
      expect((await companyActor.agent.get(threadPath(application.id))).status).toBe(200);

      const [message] = (await thread(studentActor, application.id)).items as Array<{ id: string }>;
      const reports: number[] = [];
      for (let n = 1; n <= 11; n += 1) reports.push((await post(studentActor, `/api/messages/${message?.id}/report`)).status);
      expect(reports).toEqual([...Array<number>(10).fill(200), 429]);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
