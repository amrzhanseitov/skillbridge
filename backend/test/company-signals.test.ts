import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { seedDatabase } from '../src/db/seed.js';
import { projectId as seedProjectId } from '../src/db/seed-ids.js';
import {
  type Actor,
  advanceTo,
  applyTo,
  makeDiscoverable,
  post,
  postProject,
  signUpCompany,
  signUpStudent,
} from './fixtures.js';
import { createTestContext, ORIGIN, resetDb } from './helpers.js';

/** Company console reads (v0.0.2): applicant signals and match, the "Left" group and the review queue. */

const ctx = createTestContext();

beforeEach(async () => {
  await resetDb(ctx.db);
});

afterAll(async () => {
  await ctx.db.end();
});

const NAMES = ['Alice Smith', 'Bob Stone', 'Carol White', 'Dan Brown', 'Erin Green', 'Frank Moore', 'Grace Hall'];

async function students(count: number): Promise<Actor[]> {
  const actors: Actor[] = [];
  for (const name of NAMES.slice(0, count)) actors.push(await signUpStudent(ctx.app, name));
  return actors;
}

async function setSkills(studentId: string, skills: readonly string[]): Promise<void> {
  await ctx.db.query('UPDATE student_profiles SET skills = $2 WHERE user_id = $1', [studentId, [...skills]]);
}

interface ApplicantJson {
  readonly id: string;
  readonly status: string;
  readonly student: { readonly fullName: string };
  readonly signals: {
    readonly stats: { completedProjects: number; verifiedSkills: number; averageRating: number | null };
    readonly match: { score: number; label: string; skills: Array<{ skill: string; level: string }> } | null;
    readonly availability: { weeklyHours: number | null; availableFrom: string | null };
  };
}

async function applicantsOf(company: Actor, projectId: string): Promise<ApplicantJson[]> {
  const res = await company.agent.get(`/api/company/projects/${projectId}`);
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body.data.applicants;
}

describe('applicant signals on GET /api/company/projects/:id', () => {
  it('scores each applicant against the project skills from verified reviews and self-reported skills', async () => {
    const company = await signUpCompany(ctx.app, 'Stripe', 'Sarah Chen');
    const [alice, bob] = (await students(2)) as [Actor, Actor];
    const first = await postProject(company, { title: 'First checkout study' });
    const second = await postProject(company, {
      title: 'Second checkout study',
      skills: ['Figma', 'User Testing', 'Prototyping', 'Copywriting'],
    });
    const done = await applyTo(alice, first.id);
    await advanceTo('completed', { company, student: alice }, done.id);
    await setSkills(alice.user.id, ['Prototyping']);
    await applyTo(alice, second.id);
    await applyTo(bob, second.id);

    const [newest, older] = await applicantsOf(company, second.id);

    expect(newest?.student.fullName).toBe('Bob Stone');
    expect(newest?.signals.match).toMatchObject({ score: 0, label: 'partial' });
    expect(older?.signals.stats).toEqual({ completedProjects: 1, verifiedSkills: 2, averageRating: 4.8 });
    expect(older?.signals.match).toEqual({
      score: 60,
      label: 'good',
      skills: [
        { skill: 'Figma', level: 'verified', projectCount: 1, averageRating: 4.8 },
        { skill: 'User Testing', level: 'verified', projectCount: 1, averageRating: 4.8 },
        { skill: 'Prototyping', level: 'self_reported', projectCount: 0, averageRating: null },
        { skill: 'Copywriting', level: 'missing', projectCount: 0, averageRating: null },
      ],
    });
  });

  it('loads the evidence of all applicants at once (no N+1)', async () => {
    const company = await signUpCompany(ctx.app);
    const project = await postProject(company);
    for (const actor of await students(4)) await applyTo(actor, project.id);
    const query = vi.spyOn(ctx.db, 'query');

    try {
      const applicants = await applicantsOf(company, project.id);
      expect(applicants).toHaveLength(4);
      const evidenceQueries = query.mock.calls.filter(([sql]) => typeof sql === 'string' && sql.includes('WITH verified AS'));
      expect(evidenceQueries).toHaveLength(1);
    } finally {
      query.mockRestore();
    }
  });

  it('shows availability only for discoverable students and never leaks the email', async () => {
    const company = await signUpCompany(ctx.app);
    const [alice, bob] = (await students(2)) as [Actor, Actor];
    const project = await postProject(company);
    await applyTo(alice, project.id);
    await applyTo(bob, project.id);
    await makeDiscoverable(ctx.db, bob.user.id, { weeklyHours: 15, availableFrom: '2030-01-15' });

    const res = await company.agent.get(`/api/company/projects/${project.id}`);
    const byName = new Map<string, ApplicantJson>(
      res.body.data.applicants.map((item: ApplicantJson) => [item.student.fullName, item]),
    );

    expect(byName.get('Bob Stone')?.signals.availability).toEqual({ weeklyHours: 15, availableFrom: '2030-01-15' });
    expect(byName.get('Alice Smith')?.signals.availability).toEqual({ weeklyHours: null, availableFrom: null });
    expect(JSON.stringify(res.body)).not.toContain('@example.com');
  });

  it('keeps withdrawn applicants who had started the work as the last ("Left") group', async () => {
    const company = await signUpCompany(ctx.app);
    const project = await postProject(company);
    const [alice, bob, carol] = (await students(3)) as [Actor, Actor, Actor];
    const left = await applyTo(alice, project.id);
    const withdrawn = await applyTo(bob, project.id);
    await applyTo(carol, project.id);
    await advanceTo('in_progress', { company, student: alice }, left.id);
    await ctx.db.query(`UPDATE applications SET status = 'withdrawn', accepted_at = now() WHERE id = $1`, [left.id]);
    await post(bob, `/api/applications/${withdrawn.id}/withdraw`);

    const applicants = await applicantsOf(company, project.id);

    expect(applicants.map((item) => `${item.status}:${item.student.fullName}`)).toEqual([
      'applied:Carol White',
      'withdrawn:Alice Smith',
    ]);
  });
});

describe('GET /api/company/dashboard', () => {
  it('summarises listings, applications, verifications and recent applicants with signals', async () => {
    const company = await signUpCompany(ctx.app, 'Stripe', 'Sarah Chen');
    const open1 = await postProject(company, { title: 'Open one' });
    const open2 = await postProject(company, { title: 'Open two', skills: ['Figma'] });
    const closed = await postProject(company, { title: 'Closed one' });
    const actors = await students(7);
    const apps: Array<{ id: string }> = [];
    for (const [index, actor] of actors.entries()) apps.push(await applyTo(actor, index < 6 ? open1.id : open2.id));
    await advanceTo('completed', { company, student: actors[0] as Actor }, apps[0]?.id ?? '');
    await advanceTo('completed', { company, student: actors[1] as Actor }, apps[1]?.id ?? '');
    await post(actors[2] as Actor, `/api/applications/${apps[2]?.id}/withdraw`);
    await company.agent.patch(`/api/company/projects/${closed.id}`).set('Origin', ORIGIN).send({ status: 'closed' });
    await setSkills((actors[6] as Actor).user.id, ['Figma']);

    const res = await company.agent.get('/api/company/dashboard');

    expect(res.status).toBe(200);
    const dashboard = res.body.data;
    expect(dashboard.company).toMatchObject({ name: 'Stripe', description: '', website: '', logoUrl: null });
    expect(dashboard.stats).toEqual({ activeListings: 2, totalApplications: 6, completedVerifications: 2 });
    expect(dashboard.activeProjects.map((p: { title: string }) => p.title)).toEqual(['Open two', 'Open one']);
    expect(dashboard.activeProjects[1]).toMatchObject({ applicantCount: 5, pendingCount: 3, submittedCount: 0 });
    const recent = dashboard.recentApplicants as ApplicantJson[];
    expect(recent.map((x) => x.student.fullName)).toEqual(['Grace Hall', 'Frank Moore', 'Erin Green', 'Dan Brown']);
    expect(dashboard.recentApplicants[0].project).toEqual({ id: open2.id, title: 'Open two', skills: ['Figma'] });
    expect(recent[0]?.signals.match).toMatchObject({ score: 40, label: 'partial' });
    expect(recent[1]?.signals.match?.skills.map((skill) => skill.skill)).toEqual(['Figma', 'User Testing', 'Prototyping']);
    expect(dashboard.reviewQueue).toEqual([]);
  });

  it('caps recent applicants at five', async () => {
    const company = await signUpCompany(ctx.app);
    const project = await postProject(company);
    for (const actor of await students(6)) await applyTo(actor, project.id);

    const res = await company.agent.get('/api/company/dashboard');

    expect(res.body.data.recentApplicants).toHaveLength(5);
    expect(res.body.data.stats.totalApplications).toBe(6);
  });

  it('lists submitted work across all projects in reviewQueue, oldest submission first, max five', async () => {
    const company = await signUpCompany(ctx.app, 'Stripe', 'Sarah Chen');
    const other = await signUpCompany(ctx.app, 'Other Co');
    const projects = [await postProject(company, { title: 'Alpha study' }), await postProject(company, { title: 'Beta study' })];
    const foreign = await postProject(other, { title: 'Not mine' });
    const actors = await students(7);
    const submittedIds: string[] = [];
    for (const [index, actor] of actors.entries()) {
      const target = index === 6 ? foreign : (projects[index % 2] as { id: string });
      const application = await applyTo(actor, target.id);
      await advanceTo('submitted', { company: index === 6 ? other : company, student: actor }, application.id);
      submittedIds.push(application.id);
    }
    // Submission ages in hours: index 0 is the newest, index 5 the oldest; index 6 belongs to another company.
    for (const [index, id] of submittedIds.entries()) {
      await ctx.db.query(`UPDATE submissions SET submitted_at = now() - make_interval(hours => $2) WHERE application_id = $1`, [
        id,
        index * 10 + 1,
      ]);
    }
    const queueOf = async () =>
      (await company.agent.get('/api/company/dashboard')).body.data.reviewQueue as Array<{
        id: string;
        status: string;
        project: { title: string };
      }>;

    const full = await queueOf();
    expect(full.map((item) => item.id)).toEqual([5, 4, 3, 2, 1].map((index) => submittedIds[index]));

    // Reviewed work leaves the queue, which makes room for the newest submission.
    await post(company, `/api/applications/${submittedIds[5]}/review`, { rating: 4, feedback: 'Good work.', verifiedSkills: [] });
    const queue = await queueOf();
    expect(queue.map((item) => item.id)).toEqual([4, 3, 2, 1, 0].map((index) => submittedIds[index]));
    expect(queue.every((item) => item.status === 'submitted')).toBe(true);
    expect(queue.map((item) => item.project.title)).toEqual(['Alpha study', 'Beta study', 'Alpha study', 'Beta study', 'Alpha study']);
    expect(Object.keys(queue[0] ?? {})).not.toContain('signals');
  });
});

describe('seed personas (demo data)', () => {
  it('scores the UI Redesign applicants for Sarah: Amir 10% partial (Figma is self-reported)', async () => {
    await seedDatabase(ctx.db);
    const sarah = request.agent(ctx.app);
    const login = await sarah
      .post('/api/auth/login')
      .set('Origin', ORIGIN)
      .send({ email: 'company@skillbridge.dev', password: 'skillbridge' });
    expect(login.status).toBe(200);

    const res = await sarah.get(`/api/company/projects/${seedProjectId('stripe-checkout')}`);
    const byName = new Map<string, ApplicantJson>(
      res.body.data.applicants.map((item: ApplicantJson) => [item.student.fullName, item]),
    );

    const amir = byName.get('Amir Zhanseitov');
    expect(amir?.status).toBe('in_progress');
    expect(amir?.signals.match).toMatchObject({ score: 10, label: 'partial' });
    expect(amir?.signals.match?.skills.map((skill) => skill.level)).toEqual(['self_reported', 'missing', 'missing', 'missing']);
    expect(amir?.signals.stats).toMatchObject({ completedProjects: 3 });
    expect(byName.get('Johnathan Higgins')?.signals.match).toMatchObject({ score: 10, label: 'partial' });
    const completed = [...byName.values()].filter((item) => item.status === 'completed');
    expect(completed.length).toBeGreaterThan(0);
    expect(completed.every((item) => item.signals.match?.skills.some((skill) => skill.level === 'verified'))).toBe(true);

    const dashboard = (await sarah.get('/api/company/dashboard')).body.data;
    const recent = new Map<string, ApplicantJson>(
      dashboard.recentApplicants.map((item: ApplicantJson) => [item.student.fullName, item]),
    );
    expect(recent.get('Johnathan Higgins')?.signals.match).toMatchObject({ score: 10 });
    expect(recent.get('Emily Zhao')?.signals.match).toMatchObject({ score: 0, label: 'partial' });
    expect(dashboard.reviewQueue.map((item: { status: string }) => item.status)).toEqual(
      dashboard.reviewQueue.map(() => 'submitted'),
    );
    expect(dashboard.reviewQueue.length).toBeGreaterThan(0);
  });
});
