import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seedDatabase } from '../src/db/seed.js';
import { seedShowcase, type ShowcaseResult } from '../src/db/showcase.js';
import { SHOWCASE_OWNER } from '../src/db/showcase-story.js';
import type { Agent } from './fixtures.js';
import { createTestContext, ORIGIN, registerAgent, resetDb } from './helpers.js';

const ctx = createTestContext();
const STUDENT_EMAIL = 'artem.showcase@example.com';

interface Row {
  readonly [key: string]: unknown;
}

async function login(email: string, password: string): Promise<Agent> {
  const agent = request.agent(ctx.app);
  const res = await agent.post('/api/auth/login').set('Origin', ORIGIN).send({ email, password });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return agent;
}

async function getData<T = Row[]>(agent: Agent, path: string): Promise<T> {
  const res = await agent.get(path);
  expect(res.status, `${path}: ${JSON.stringify(res.body)}`).toBe(200);
  return res.body.data as T;
}

let student: Agent;
let result: ShowcaseResult;

beforeAll(async () => {
  await resetDb(ctx.db);
  await seedDatabase(ctx.db);
  const registered = await registerAgent(ctx.app, { fullName: 'Artem Rot', email: STUDENT_EMAIL, role: 'student' });
  student = registered.agent;
  // The student's own data must survive the showcase.
  await ctx.db.query(
    "UPDATE student_profiles SET headline = 'Student', location = 'Almaty' WHERE user_id = $1",
    [registered.user.id],
  );
  result = await seedShowcase(ctx.db, { studentEmail: STUDENT_EMAIL, env: 'test' });
});

afterAll(async () => {
  await ctx.db.end();
});

describe('seedShowcase: the student side', () => {
  it('fills only the empty profile fields and makes the student findable', async () => {
    const { rows } = await ctx.db.query<{ headline: string; location: string; skills: string[]; is_discoverable: boolean }>(
      `SELECT sp.headline, sp.location, sp.skills, sp.is_discoverable FROM student_profiles sp
       JOIN users u ON u.id = sp.user_id WHERE u.email = $1`,
      [STUDENT_EMAIL],
    );
    expect(rows[0]).toMatchObject({ location: 'Almaty', is_discoverable: true });
    expect(rows[0]?.headline).not.toBe('Student');
    expect(rows[0]?.skills).toContain('Figma');
  });

  it('has a pending invitation, resubmitted work with its full timeline and a fresh unread reply', async () => {
    const invitations = await getData(student, '/api/me/invitations');
    expect(invitations.map((invitation) => [invitation.status, (invitation.project as Row).title])).toContainEqual([
      'pending',
      'Referral Program Screens',
    ]);
    expect(String(invitations[0]?.message)).toContain('Artem');

    const work = await getData<Row>(student, `/api/applications/${result.currentApplicationId}`);
    expect((work.application as Row).status).toBe('submitted');
    expect((work.application as Row).revisionCount).toBe(1);

    const events = await getData(student, `/api/applications/${result.currentApplicationId}/events`);
    expect(events.map((event) => event.type)).toEqual(['invitation_accepted', 'submitted', 'changes_requested', 'resubmitted']);

    const thread = await getData<{ items: Row[] }>(student, `/api/applications/${result.currentApplicationId}/messages`);
    expect(thread.items.at(-1)).toMatchObject({ mine: false });
    const notifications = await getData<Row>(student, '/api/notifications');
    expect(notifications.unreadMessages).toBeGreaterThanOrEqual(1);
    expect(JSON.stringify(notifications.items)).toContain('SteppeRide invited you to Referral Program Screens');
  });

  it('publishes the earlier work as a verifiable certificate and a company page', async () => {
    const certificate = await getData<Row>(request(ctx.app) as unknown as Agent, `/api/certificates/${result.certificateCode}`);
    expect(JSON.stringify(certificate)).toContain('App Store Screenshots & Icon Set');
    const company = await getData<Row>(request(ctx.app) as unknown as Agent, `/api/companies/${result.companyId}`);
    expect(JSON.stringify(company)).toContain('Electric scooters for every street in Almaty');
  });
});

describe('seedShowcase: the company side', () => {
  it('signs in as the owner and sees applicants to compare and a shortlist', async () => {
    const owner = await login(SHOWCASE_OWNER.email, 'skillbridge');
    const referral = await getData<{ applicants: Row[] }>(owner, `/api/company/projects/${result.referralProjectId}`);
    expect(referral.applicants).toHaveLength(4);
    expect(referral.applicants.every((applicant) => applicant.signals)).toBe(true);

    const current = await getData<{ applicants: Row[] }>(owner, `/api/company/projects/${result.currentProjectId}`);
    expect(current.applicants.map((applicant) => applicant.status)).toEqual(['submitted']);

    const shortlist = await getData(owner, '/api/company/shortlist');
    expect(shortlist.map((entry) => (entry.student as Row | undefined)?.fullName ?? entry.fullName)).toContain('Artem Rot');
  });
});

describe('seedShowcase: reruns', () => {
  it('resets what a live demo changed, without duplicating anything', async () => {
    const owner = await login(SHOWCASE_OWNER.email, 'skillbridge');
    const invitations = await getData(student, '/api/me/invitations');
    const pending = invitations.find((invitation) => invitation.status === 'pending');
    const accepted = await student
      .post(`/api/invitations/${String(pending?.id)}/accept`)
      .set('Origin', ORIGIN)
      .send({ motivation: 'Count me in!' });
    expect(accepted.status, JSON.stringify(accepted.body)).toBe(200);
    const reviewed = await owner
      .post(`/api/applications/${result.currentApplicationId}/review`)
      .set('Origin', ORIGIN)
      .send({ rating: 5, feedback: 'Shipped it, thank you!', verifiedSkills: ['Figma'] });
    expect(reviewed.status, JSON.stringify(reviewed.body)).toBe(200);

    const counts = async () => {
      const { rows } = await ctx.db.query<{ n: number }>(
        "SELECT count(*)::int AS n FROM notifications WHERE position('SteppeRide' IN message) > 0 OR position('Referral Program Screens' IN message) > 0",
      );
      return rows[0]?.n;
    };
    await seedShowcase(ctx.db, { studentEmail: STUDENT_EMAIL, env: 'test' });
    const first = await counts();
    await seedShowcase(ctx.db, { studentEmail: STUDENT_EMAIL, env: 'test' });
    expect(await counts()).toBe(first);

    const again = await getData(student, '/api/me/invitations?status=pending');
    expect(again.map((invitation) => (invitation.project as Row).title)).toContain('Referral Program Screens');
    const work = await getData<Row>(student, `/api/applications/${result.currentApplicationId}`);
    expect((work.application as Row).status).toBe('submitted');
  });

  it('refuses production and accounts that are not students', async () => {
    await expect(seedShowcase(ctx.db, { studentEmail: STUDENT_EMAIL, env: 'production' })).rejects.toThrow(/production/);
    await expect(seedShowcase(ctx.db, { studentEmail: 'nobody@example.com', env: 'test' })).rejects.toThrow(/No account/);
    await expect(seedShowcase(ctx.db, { studentEmail: SHOWCASE_OWNER.email, env: 'test' })).rejects.toThrow(/company/);
  });
});
