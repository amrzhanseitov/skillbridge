import { createServer, type Server } from 'node:http';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import type { Db } from '../src/db/pool.js';
import {
  type Actor,
  addToShortlist,
  applyTo,
  blockCompany,
  companyOf,
  dateFromToday,
  insertCompany,
  insertInvitation,
  insertProject,
  makeDiscoverable,
  markDemo,
  post,
  postProject,
  setPrivacy,
  signUpCompany,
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

interface StudentSetup {
  readonly skills?: readonly string[];
  readonly headline?: string;
  readonly university?: string;
  /** Default true. */
  readonly discoverable?: boolean;
  readonly availableFrom?: string | null;
}

type Card = {
  student: { id: string; fullName: string };
  signals: { match: { score: number; skills: Array<{ skill: string; level: string; projectCount: number }> } | null; stats: { averageRating: number | null } };
  relation: { invitation: { projectTitle: string; status: string } | null; application: { projectTitle: string; status: string; rating: number | null } | null };
};

async function student(name: string, setup: StudentSetup = {}, server: Server = ctx.app): Promise<Actor> {
  const actor = await signUpStudent(server, name);
  await ctx.db.query('UPDATE student_profiles SET skills = $2, headline = $3, university = $4 WHERE user_id = $1', [
    actor.user.id,
    [...(setup.skills ?? [])],
    setup.headline ?? `${name} builds things`,
    setup.university ?? 'Stanford University',
  ]);
  if (setup.discoverable ?? true) await makeDiscoverable(ctx.db, actor.user.id, { availableFrom: setup.availableFrom ?? null });
  return actor;
}

/** A completed project (at another company) whose review verified `verifiedSkills`. */
async function completedWork(db: Db, studentId: string, verifiedSkills: readonly string[], rating = 4.8): Promise<void> {
  const companyId = await insertCompany(db, { name: `Past Co ${Math.random().toString(36).slice(2, 6)}` });
  const projectId = await insertProject(db, { companyId, title: 'Past project', skills: [...verifiedSkills] });
  const { rows } = await db.query<{ id: string }>(
    `INSERT INTO applications (project_id, student_id, status) VALUES ($1, $2, 'completed') RETURNING id`,
    [projectId, studentId],
  );
  await db.query(`INSERT INTO reviews (application_id, rating, feedback, verified_skills) VALUES ($1, $2, 'Great work', $3)`, [
    rows[0]?.id,
    rating,
    [...verifiedSkills],
  ]);
}

function search(actor: Actor, query: Record<string, string | number | boolean> = {}) {
  return actor.agent.get('/api/company/talent').query(query);
}

function names(body: { data: Card[] }): string[] {
  return body.data.map((card) => card.student.fullName);
}

describe('talent routes: access', () => {
  it('answers 401 to anonymous visitors and 403 to students', async () => {
    const pupil = await student('Pupil');
    for (const path of ['/api/company/talent', '/api/company/talent/filters']) {
      expect((await request(ctx.app).get(path)).status).toBe(401);
      const forbidden = await pupil.agent.get(path);
      expect(forbidden.status).toBe(403);
      expect(forbidden.body.error.code).toBe('FORBIDDEN');
    }
  });
});

describe('GET /api/company/talent', () => {
  it('returns only discoverable, public students that did not block the company (being related is not enough)', async () => {
    const company = await signUpCompany(ctx.app, 'Stripe', 'Sarah Chen');
    const project = await postProject(company, { title: 'Checkout redesign' });
    await student('Open Olivia');
    await student('Hidden Hana', { discoverable: false });
    const blocker = await student('Blocking Ben');
    await blockCompany(ctx.db, blocker.user.id, companyOf(company));
    const privateOne = await student('Private Pia');
    await setPrivacy(ctx.db, privateOne.user.id, { profileVisibility: 'private' });
    const applicant = await student('Related Rita', { discoverable: false });
    await applyTo(applicant, project.id);

    const res = await search(company);
    expect(res.status).toBe(200);
    expect(names(res.body)).toEqual(['Open Olivia']);
    expect(res.body.meta).toEqual({ total: 1, page: 1, limit: 12 });
  });

  it('never returns email, GPA or shortlist notes', async () => {
    const company = await signUpCompany(ctx.app);
    const pupil = await student('Gina Hart', { skills: ['React'] });
    await ctx.db.query('UPDATE student_profiles SET gpa = 3.9 WHERE user_id = $1', [pupil.user.id]);
    await addToShortlist(ctx.db, { companyId: companyOf(company), studentId: pupil.user.id, note: 'SECRET-NOTE', tags: ['secret-tag'] });

    const res = await search(company, { skills: 'React' });
    const [card] = res.body.data;
    expect(Object.keys(card).sort()).toEqual(['relation', 'signals', 'student']);
    expect(Object.keys(card.student).sort()).toEqual(['avatarUrl', 'fullName', 'headline', 'id', 'skills', 'university']);
    expect(Object.keys(card.signals).sort()).toEqual(['availability', 'location', 'match', 'stats', 'topVerifiedSkills']);
    const text = JSON.stringify(res.body);
    for (const secret of ['@example.com', 'gpa', '3.9', 'SECRET-NOTE', 'secret-tag', 'email']) expect(text).not.toContain(secret);
    expect(card.signals.availability).toEqual({ weeklyHours: 10, availableFrom: null });
  });

  it('matches "React" against a verified "React & TypeScript" and scores the skills target', async () => {
    const company = await signUpCompany(ctx.app);
    const verified = await student('Verified Vera');
    await completedWork(ctx.db, verified.user.id, ['React & TypeScript']);
    await student('Self Sam', { skills: ['React'] });
    await student('Python Pete', { skills: ['Python'] });

    const res = await search(company, { skills: 'react' });
    expect(res.status).toBe(200);
    expect(names(res.body)).toEqual(['Verified Vera', 'Self Sam']);
    expect(res.body.data[0].signals.match).toMatchObject({
      score: 100,
      skills: [{ skill: 'react', level: 'verified', projectCount: 1 }],
    });
    expect(res.body.data[1].signals.match).toMatchObject({ score: 40, skills: [{ level: 'self_reported' }] });
    expect((await search(company)).body.data.every((card: Card) => card.signals.match === null)).toBe(true);
  });

  it('verifiedOnly keeps verified target skills, or without a target students with a completed project', async () => {
    const company = await signUpCompany(ctx.app);
    const verified = await student('Verified Vera');
    await completedWork(ctx.db, verified.user.id, ['Figma']);
    await student('Self Sam', { skills: ['React'] });
    const reactPro = await student('React Rick');
    await completedWork(ctx.db, reactPro.user.id, ['React']);

    expect(names((await search(company, { skills: 'React', verifiedOnly: true })).body)).toEqual(['React Rick']);
    expect(names((await search(company, { verifiedOnly: true })).body).sort()).toEqual(['React Rick', 'Verified Vera']);
    expect(names((await search(company, { verifiedOnly: false })).body)).toHaveLength(3);
  });

  it('forProject targets one of the caller projects and hides students already applied or invited to it', async () => {
    const company = await signUpCompany(ctx.app, 'Stripe');
    const project = await postProject(company, { title: 'Checkout', skills: ['Figma', 'User Testing'] });
    const strong = await student('Strong Sofia', { skills: ['User Testing'] });
    await completedWork(ctx.db, strong.user.id, ['Figma']);
    await student('Weak Walt', { skills: ['Figma'] });
    await applyTo(await student('Applied Ann'), project.id);
    const withdrawn = await student('Withdrawn Will');
    const application = await applyTo(withdrawn, project.id);
    expect((await post(withdrawn, `/api/applications/${application.id}/withdraw`)).status).toBe(200);
    const invited = await student('Invited Ivy');
    await insertInvitation(ctx.db, { projectId: project.id, studentId: invited.user.id });
    const accepted = await student('Accepted Abe');
    await insertInvitation(ctx.db, { projectId: project.id, studentId: accepted.user.id, status: 'accepted' });
    const cancelled = await student('Cancelled Cal');
    await insertInvitation(ctx.db, { projectId: project.id, studentId: cancelled.user.id, status: 'cancelled' });

    const res = await search(company, { forProject: project.id });
    expect(res.status).toBe(200);
    const found = names(res.body);
    expect(found.slice(0, 2)).toEqual(['Strong Sofia', 'Weak Walt']);
    expect(found.slice(2).sort()).toEqual(['Cancelled Cal', 'Withdrawn Will']);
    expect(res.body.data.map((card: Card) => card.signals.match?.score)).toEqual([70, 20, 0, 0]);
  });

  it('refuses a forProject of another company (404) and a malformed one (400)', async () => {
    const company = await signUpCompany(ctx.app, 'Stripe');
    const other = await signUpCompany(ctx.app, 'Brex');
    const foreign = await postProject(other);
    const notMine = await search(company, { forProject: foreign.id });
    expect(notMine.status).toBe(404);
    expect(notMine.body.error.message).toBe('Project not found');
    expect((await search(company, { forProject: UNKNOWN_ID })).status).toBe(404);
    expect((await search(company, { forProject: 'not-a-uuid' })).status).toBe(400);
  });

  it('validates the query: limit 1–24, at most 5 skills of 40 chars, known sorts and booleans', async () => {
    const company = await signUpCompany(ctx.app);
    const bad: Array<Record<string, string | number>> = [
      { limit: 25 },
      { limit: 0 },
      { page: 0 },
      { skills: 'a,b,c,d,e,f' },
      { skills: 'x'.repeat(41) },
      { sort: 'best' },
      { verifiedOnly: 'yes' },
      { minRating: 6 },
      { q: 'q'.repeat(101) },
      { university: 'u'.repeat(161) },
    ];
    for (const query of bad) {
      const res = await search(company, query);
      expect(res.status, JSON.stringify(query)).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
    expect((await search(company, { limit: 24, skills: 'a,b,c,d,e' })).status).toBe(200);
  });

  it('filters by q (literal ILIKE), university, availability and minimum rating', async () => {
    const company = await signUpCompany(ctx.app);
    await student('Alpha Ana', { headline: 'Data viz 100% of the time', university: 'MIT' });
    await student('Beta Bo', { university: 'Stanford University', availableFrom: dateFromToday(20) });
    const rated = await student('Gamma Gil', { university: 'UC Berkeley', availableFrom: dateFromToday(-3) });
    await completedWork(ctx.db, rated.user.id, ['SQL'], 4.5);
    const low = await student('Delta Dee');
    await completedWork(ctx.db, low.user.id, ['SQL'], 3);

    expect(names((await search(company, { q: '100%' })).body)).toEqual(['Alpha Ana']);
    expect(names((await search(company, { q: '%' })).body)).toEqual(['Alpha Ana']);
    expect(names((await search(company, { q: 'berkeley' })).body)).toEqual(['Gamma Gil']);
    expect(names((await search(company, { university: 'stanford' })).body).sort()).toEqual(['Beta Bo', 'Delta Dee']);
    expect(names((await search(company, { availableNow: true })).body)).not.toContain('Beta Bo');
    expect(names((await search(company, { availableNow: true })).body)).toHaveLength(3);
    expect(names((await search(company, { minRating: 4 })).body)).toEqual(['Gamma Gil']);
  });

  it('sorts by rating by default, and by verified skills or newest on request; pages with meta.total', async () => {
    const company = await signUpCompany(ctx.app);
    const first = await student('First Fay');
    await completedWork(ctx.db, first.user.id, ['SQL', 'Python', 'Go'], 4);
    const second = await student('Second Sid');
    await completedWork(ctx.db, second.user.id, ['SQL'], 5);
    await student('Third Tia');

    expect(names((await search(company)).body)).toEqual(['Second Sid', 'First Fay', 'Third Tia']);
    expect(names((await search(company, { sort: 'match' })).body)).toEqual(['Second Sid', 'First Fay', 'Third Tia']);
    expect(names((await search(company, { sort: 'verified' })).body)).toEqual(['First Fay', 'Second Sid', 'Third Tia']);
    expect(names((await search(company, { sort: 'newest' })).body)).toEqual(['Third Tia', 'Second Sid', 'First Fay']);
    const page = await search(company, { limit: 2, page: 2 });
    expect(names(page.body)).toEqual(['Third Tia']);
    expect(page.body.meta).toEqual({ total: 3, page: 2, limit: 2 });
  });

  it('shows the relation: the latest invitation (derived status) and the latest live application with its rating', async () => {
    const company = await signUpCompany(ctx.app, 'Stripe');
    const companyId = companyOf(company);
    const old = await insertProject(ctx.db, { companyId, title: 'UI Redesign', skills: ['Figma'] });
    const open = await insertProject(ctx.db, { companyId, title: 'Growth audit' });
    const pupil = await student('Rel Rosa');
    const { rows } = await ctx.db.query<{ id: string }>(
      `INSERT INTO applications (project_id, student_id, status) VALUES ($1, $2, 'completed') RETURNING id`,
      [old, pupil.user.id],
    );
    await ctx.db.query(`INSERT INTO reviews (application_id, rating, feedback, verified_skills) VALUES ($1, 4.9, 'Great', '{Figma}')`, [rows[0]?.id]);
    await insertInvitation(ctx.db, { projectId: open, studentId: pupil.user.id, sentDaysAgo: 20 });
    await student('Stranger Stu');

    const cards: Card[] = (await search(company)).body.data;
    const rosa = cards.find((card) => card.student.fullName === 'Rel Rosa');
    expect(rosa?.relation).toEqual({
      invitation: { id: expect.any(String), projectId: open, projectTitle: 'Growth audit', status: 'expired' },
      application: { id: rows[0]?.id, projectId: old, projectTitle: 'UI Redesign', status: 'completed', rating: 4.9 },
    });
    expect(cards.find((card) => card.student.fullName === 'Stranger Stu')?.relation).toEqual({ invitation: null, application: null });
  });

  it('caps unverified companies at 300 cards a rolling day (409) and records every page served', async () => {
    const company = await signUpCompany(ctx.app, 'New Co');
    const companyId = companyOf(company);
    await student('Only Olli');
    expect((await search(company)).status).toBe(200);
    const { rows } = await ctx.db.query<{ cards: number }>('SELECT cards FROM talent_views WHERE company_id = $1', [companyId]);
    expect(rows).toEqual([{ cards: 1 }]);

    await ctx.db.query(`INSERT INTO talent_views (company_id, cards, created_at) VALUES ($1, 400, now() - interval '25 hours')`, [companyId]);
    expect((await search(company)).status).toBe(200);
    await ctx.db.query('INSERT INTO talent_views (company_id, cards) VALUES ($1, 298)', [companyId]);
    const capped = await search(company);
    expect(capped.status).toBe(409);
    expect(capped.body.error.message).toBe('Unverified companies can view up to 300 student cards a day. Try again tomorrow');

    await ctx.db.query('UPDATE companies SET is_verified = true WHERE id = $1', [companyId]);
    expect((await search(company)).status).toBe(200);
  });

  it('serialises the cap check with the record, so concurrent searches at the boundary serve one page only', async () => {
    const company = await signUpCompany(ctx.app, 'Racy Co');
    const companyId = companyOf(company);
    await Promise.all(['Ann', 'Bea', 'Cid'].map((name) => student(`${name} Racer`)));
    await ctx.db.query('INSERT INTO talent_views (company_id, cards) VALUES ($1, 299)', [companyId]);

    const responses = await Promise.all(Array.from({ length: 6 }, () => search(company)));
    const statuses = responses.map((res) => res.status).sort();
    expect(statuses).toEqual([200, 409, 409, 409, 409, 409]);
    expect(responses.find((res) => res.status === 200)?.body.data).toHaveLength(3);
    const { rows } = await ctx.db.query<{ cards: number }>(
      'SELECT sum(cards)::int AS cards FROM talent_views WHERE company_id = $1',
      [companyId],
    );
    expect(rows[0]?.cards).toBe(302);
  });
});

describe('GET /api/company/talent/filters', () => {
  it('lists skills (case merged, most frequent first) and universities of findable students only', async () => {
    const company = await signUpCompany(ctx.app);
    await student('One', { skills: ['React', 'Figma'], university: 'MIT' });
    await student('Two', { skills: ['react'], university: 'MIT' });
    const verified = await student('Three', { skills: [], university: 'Stanford University' });
    await completedWork(ctx.db, verified.user.id, ['React', 'Go']);
    await student('Hidden', { skills: ['Cobol'], university: 'Secret U', discoverable: false });
    const blocker = await student('Blocker', { skills: ['Rust'], university: 'Blocked U' });
    await blockCompany(ctx.db, blocker.user.id, companyOf(company));

    const res = await company.agent.get('/api/company/talent/filters');
    expect(res.status).toBe(200);
    expect(res.body.data.skills[0]).toBe('React');
    expect([...res.body.data.skills].sort()).toEqual(['Figma', 'Go', 'React']);
    expect(res.body.data.universities).toEqual(['MIT', 'Stanford University']);
  });
});

describe('demo students in production', () => {
  it('are hidden from non-demo companies and shown to demo companies', async () => {
    const config = { ...loadConfig(), env: 'production' as const };
    const server = createServer(createApp({ config, db: ctx.db }));
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    try {
      const demo = await student('Demo Dora', {}, server);
      await markDemo(ctx.db, demo.user.id);
      await student('Real Ray', {}, server);
      const real = await registerAgent(server, { role: 'company', companyName: 'Real Co' });
      const demoCompany = await registerAgent(server, { role: 'company', companyName: 'Demo Co' });
      await markDemo(ctx.db, demoCompany.user.id);

      const forReal = await real.agent.get('/api/company/talent');
      expect(forReal.body.data.map((card: Card) => card.student.fullName)).toEqual(['Real Ray']);
      const forDemo = await demoCompany.agent.get('/api/company/talent');
      expect(forDemo.body.data.map((card: Card) => card.student.fullName).sort()).toEqual(['Demo Dora', 'Real Ray']);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
