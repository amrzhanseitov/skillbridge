import { createServer } from 'node:http';
import type { Router } from 'express';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { createApplicationRouter } from '../src/modules/applications/application-routes.js';
import { createApplicationService } from '../src/modules/applications/application-service.js';
import { createAvatarRouter } from '../src/modules/avatars/avatar-routes.js';
import { createAvatarStorage } from '../src/modules/avatars/avatar-storage.js';
import { createInvitationRouter } from '../src/modules/invitations/invitation-routes.js';
import { createMessageRouter } from '../src/modules/messages/message-routes.js';
import { createStudentRouter } from '../src/modules/students/student-routes.js';
import { createStudentService } from '../src/modules/students/student-service.js';
import { createTalentRouter } from '../src/modules/talent/talent-routes.js';
import {
  applyTo,
  companyOf,
  createWorld,
  dateFromToday,
  insertProject,
  signUpStudent,
  UNKNOWN_ID,
} from './fixtures.js';
import { createTestContext, registerAgent, resetDb } from './helpers.js';

const ctx = createTestContext();

beforeEach(async () => {
  await resetDb(ctx.db);
});

afterAll(async () => {
  await ctx.db.end();
});

const SIGNAL_KEYS = ['availability', 'location', 'match', 'stats', 'topVerifiedSkills'];

describe('router mounting', () => {
  it('keeps the public routers reachable without a session (no guard leaks onto them)', async () => {
    const company = await request(ctx.app).get(`/api/companies/${UNKNOWN_ID}`);
    expect(company.status).toBe(404);
    expect(company.body.error.code).toBe('NOT_FOUND');
    const certificate = await request(ctx.app).get('/api/certificates/ABCDEF012345');
    expect(certificate.status).toBe(404);
    expect(certificate.body.error.code).toBe('NOT_FOUND');
  });

  it('never gives routers on shared prefixes (/api, /api/company) router-level middleware', () => {
    const config = loadConfig();
    const deps = { config, db: ctx.db };
    const routers: Record<string, Router> = {
      applications: createApplicationRouter(createApplicationService(ctx.db)),
      avatars: createAvatarRouter(ctx.db, createAvatarStorage(config.uploadsDir)),
      invitations: createInvitationRouter(deps),
      messages: createMessageRouter(deps),
      students: createStudentRouter(createStudentService(ctx.db)),
      talent: createTalentRouter(deps),
    };
    const withMiddleware = Object.entries(routers)
      .filter(([, router]) => router.stack.some((layer) => layer.route === undefined))
      .map(([name]) => name);
    expect(withMiddleware).toEqual([]);
  });
});

describe('global rate limit (built with env "development")', () => {
  const remaining = (res: { headers: Record<string, string> }): number => Number(/r=(\d+)/.exec(res.headers.ratelimit ?? '')?.[1]);

  it('loads the session first and counts signed-in users per account, anonymous clients per IP', async () => {
    const config = { ...loadConfig(), env: 'development' as const };
    const server = createServer(createApp({ config, db: ctx.db }));
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    try {
      const { agent } = await registerAgent(server, { role: 'student', fullName: 'Rate Limited' });
      // Interleaved: with one shared key every counter would drop by 2 between a client's two calls.
      const anonymous1 = await request(server).get('/api/health');
      const user1 = await agent.get('/api/auth/me');
      const anonymous2 = await request(server).get('/api/health');
      const user2 = await agent.get('/api/auth/me');

      expect(remaining(anonymous2)).toBe(remaining(anonymous1) - 1);
      expect(remaining(user2)).toBe(remaining(user1) - 1);
      expect(remaining(user1)).toBeGreaterThan(remaining(anonymous2));
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});

describe('v0.0.2 DTO fields on existing endpoints', () => {
  it('company console: isExpired for open listings past their deadline, signals on applicants, a review queue', async () => {
    const { company, student, project } = await createWorld(ctx.app);
    await applyTo(student, project.id);
    const companyId = companyOf(company);
    await insertProject(ctx.db, { companyId, title: 'Expired open listing', deadline: dateFromToday(-1) });
    await insertProject(ctx.db, { companyId, title: 'Expired closed listing', deadline: dateFromToday(-1), status: 'closed' });

    const rows = (await company.agent.get('/api/company/projects')).body.data as Array<{ title: string; isExpired: boolean }>;
    expect(Object.fromEntries(rows.map((row) => [row.title, row.isExpired]))).toEqual({
      'Expired open listing': true,
      'Expired closed listing': false,
      [project.title]: false,
    });

    const dashboard = (await company.agent.get('/api/company/dashboard')).body.data;
    expect(dashboard.stats.activeListings).toBe(1);
    expect(Array.isArray(dashboard.reviewQueue)).toBe(true);
    expect(Object.keys(dashboard.recentApplicants[0].signals).sort()).toEqual(SIGNAL_KEYS);

    const details = (await company.agent.get(`/api/company/projects/${project.id}`)).body.data;
    expect(Object.keys(details.applicants[0].signals).sort()).toEqual(SIGNAL_KEYS);
    expect(details.project).toMatchObject({ myApplication: null, match: null, myInvitation: null });
    expect(details.project.company).toMatchObject({ tagline: '', headquarters: '', teamSize: '' });
  });

  it('notifications carry unreadMessages; applications carry the workflow fields', async () => {
    const { company, student, project } = await createWorld(ctx.app);
    const application = await applyTo(student, project.id);
    expect(application).toMatchObject({
      source: 'marketplace',
      acceptedAt: null,
      dueDate: null,
      revisionCount: 0,
      decisionReason: '',
      lastChangeRequest: null,
    });
    expect((await company.agent.get('/api/notifications')).body.data).toMatchObject({ unreadCount: 1, unreadMessages: 0 });
  });

  it('student profiles carry discoverable and availability; public reads have no visibility', async () => {
    const student = await signUpStudent(ctx.app);
    const own = (await student.agent.get('/api/me/profile')).body.data;
    expect(own.profile).toMatchObject({ discoverable: false, availability: { weeklyHours: null, availableFrom: null } });
    const publicRead = (await request(ctx.app).get(`/api/students/${student.user.id}/profile`)).body.data;
    expect(publicRead.visibility).toBeNull();
    expect(publicRead.completion).toBeNull();
  });
});
