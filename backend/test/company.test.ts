import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createCompanyRouter } from '../src/modules/company/company-routes.js';
import { createCompanyService } from '../src/modules/company/company-service.js';
import {
  type Actor,
  advanceTo,
  applyTo,
  companyOf,
  dateFromToday,
  insertProject,
  notificationsOf,
  patch,
  post,
  postProject,
  projectInput,
  signUpCompany,
  signUpStudent,
  UNKNOWN_ID,
} from './fixtures.js';
import { createTestContext, resetDb } from './helpers.js';

const ctx = createTestContext();

beforeEach(async () => {
  await resetDb(ctx.db);
});

afterAll(async () => {
  await ctx.db.end();
});

async function students(count: number): Promise<Actor[]> {
  const names = ['Alice Smith', 'Bob Stone', 'Carol White', 'Dan Brown', 'Erin Green', 'Frank Moore', 'Grace Hall'];
  const actors: Actor[] = [];
  for (const name of names.slice(0, count)) actors.push(await signUpStudent(ctx.app, name));
  return actors;
}

describe('company console access', () => {
  it.each(['/api/company/dashboard', '/api/company/projects', `/api/company/projects/${UNKNOWN_ID}`])(
    'GET %s requires a company account',
    async (path) => {
      expect((await request(ctx.app).get(path)).status).toBe(401);
      const student = await signUpStudent(ctx.app);
      const res = await student.agent.get(path);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    },
  );

  it('rejects writes from students', async () => {
    const student = await signUpStudent(ctx.app);
    expect((await post(student, '/api/company/projects', projectInput())).status).toBe(403);
    expect((await patch(student, '/api/company/profile', { name: 'Hijack' })).status).toBe(403);
    expect((await patch(student, `/api/company/projects/${UNKNOWN_ID}`, { status: 'closed' })).status).toBe(403);
  });

  it('guards every route itself: no router-level middleware on the shared /api/company prefix', () => {
    const router = createCompanyRouter(createCompanyService(ctx.db));
    expect(router.stack.filter((layer) => layer.route === undefined)).toHaveLength(0);
  });
});

describe('POST /api/company/projects', () => {
  it('creates an open project and returns ProjectDetails (201)', async () => {
    const company = await signUpCompany(ctx.app, 'Vercel');
    const deadline = dateFromToday(1);

    const res = await post(company, '/api/company/projects', projectInput({ deadline, location: ' Berlin ' }));

    expect(res.status).toBe(201);
    expect(res.body.data.project).toMatchObject({
      title: 'Checkout flow redesign',
      status: 'open',
      deadline,
      location: 'Berlin',
      isPaid: true,
      stipendUsd: 1200,
      applicantCount: 0,
      myApplication: null,
      company: { id: company.user.company?.id, name: 'Vercel', isVerified: false },
    });
    const listed = await request(ctx.app).get('/api/projects');
    expect(listed.body.data.map((p: { id: string }) => p.id)).toEqual([res.body.data.project.id]);
  });

  it('stores stipendUsd as null for unpaid projects and defaults optional text fields', async () => {
    const company = await signUpCompany(ctx.app);
    const { category: _category, location: _location, ...required } = projectInput({ isPaid: false, stipendUsd: 0 });

    const res = await post(company, '/api/company/projects', required);

    expect(res.status).toBe(201);
    expect(res.body.data.project).toMatchObject({ isPaid: false, stipendUsd: null, category: '', location: '' });
  });

  it.each([
    ['title', { title: 'Tiny' }],
    ['title', { title: 't'.repeat(141) }],
    ['category', { category: 'c'.repeat(61) }],
    ['description', { description: 'Too short' }],
    ['skills', { skills: [] }],
    ['skills', { skills: Array.from({ length: 11 }, (_, i) => `Skill ${i}`) }],
    ['skills', { skills: ['React', ' react '] }],
    ['skills.0', { skills: ['s'.repeat(41)] }],
    ['deliverables', { deliverables: [] }],
    ['deliverables.0', { deliverables: ['d'.repeat(201)] }],
    ['durationWeeks', { durationWeeks: 0 }],
    ['durationWeeks', { durationWeeks: 53 }],
    ['durationWeeks', { durationWeeks: 2.5 }],
    ['deadline', { deadline: dateFromToday(0) }],
    ['deadline', { deadline: dateFromToday(-3) }],
    ['deadline', { deadline: '2030-02-30' }],
    ['deadline', { deadline: 'next friday' }],
    ['workFormat', { workFormat: 'space' }],
    ['location', { location: 'l'.repeat(81) }],
    ['stipendUsd', { isPaid: true, stipendUsd: null }],
    ['stipendUsd', { isPaid: true, stipendUsd: 0 }],
    ['stipendUsd', { isPaid: true, stipendUsd: 100001 }],
    ['stipendUsd', { isPaid: true, stipendUsd: 12.5 }],
    ['isPaid', { isPaid: 'yes' }],
  ])('rejects an invalid %s', async (field, overrides) => {
    const company = await signUpCompany(ctx.app);
    const res = await post(company, '/api/company/projects', projectInput(overrides));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.map((d: { field: string }) => d.field)).toContain(field);
  });
});

describe('company projects', () => {
  it('lists all own projects newest first with applicant, pending and submitted counts', async () => {
    const company = await signUpCompany(ctx.app);
    const other = await signUpCompany(ctx.app, 'Other Co');
    const first = await postProject(company, { title: 'First project' });
    const second = await postProject(company, { title: 'Second project' });
    await postProject(other, { title: 'Not mine at all' });
    await patch(company, `/api/company/projects/${first.id}`, { status: 'closed' });
    const [a, b, c, d] = await students(4);
    const apps = await Promise.all([a, b, c, d].map((s) => applyTo(s as Actor, second.id)));
    await advanceTo('submitted', { company, student: a as Actor }, apps[0]?.id ?? '');
    await post(d as Actor, `/api/applications/${apps[3]?.id}/withdraw`);

    const res = await company.agent.get('/api/company/projects');

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([
      {
        id: second.id,
        title: 'Second project',
        deadline: second.deadline,
        status: 'open',
        applicantCount: 3,
        pendingCount: 2,
        submittedCount: 1,
        isExpired: false,
      },
      {
        id: first.id,
        title: 'First project',
        deadline: first.deadline,
        status: 'closed',
        applicantCount: 0,
        pendingCount: 0,
        submittedCount: 0,
        isExpired: false,
      },
    ]);
  });

  it('shows project details with applicants ordered by status, excluding withdrawn', async () => {
    const company = await signUpCompany(ctx.app);
    const project = await postProject(company);
    const actors = await students(7);
    const apps: Array<{ id: string }> = [];
    for (const actor of actors) apps.push(await applyTo(actor, project.id));
    const drive = (index: number, stage: 'in_progress' | 'submitted' | 'completed' | 'declined') =>
      advanceTo(stage, { company, student: actors[index] as Actor }, apps[index]?.id ?? '');
    await drive(0, 'completed');
    await drive(1, 'declined');
    await drive(2, 'in_progress');
    await drive(4, 'submitted');
    await post(actors[5] as Actor, `/api/applications/${apps[5]?.id}/withdraw`);

    const res = await company.agent.get(`/api/company/projects/${project.id}`);

    expect(res.status).toBe(200);
    expect(res.body.data.project).toMatchObject({ id: project.id, applicantCount: 6, myApplication: null });
    const order = res.body.data.applicants.map((x: { student: { fullName: string }; status: string }) =>
      `${x.status}:${x.student.fullName}`,
    );
    expect(order).toEqual([
      'submitted:Erin Green',
      'applied:Grace Hall',
      'applied:Dan Brown',
      'in_progress:Carol White',
      'completed:Alice Smith',
      'declined:Bob Stone',
    ]);
  });

  it("returns 404 for another company's project or a malformed id", async () => {
    const company = await signUpCompany(ctx.app);
    const other = await signUpCompany(ctx.app, 'Other Co');
    const project = await postProject(other);

    expect((await company.agent.get(`/api/company/projects/${project.id}`)).status).toBe(404);
    expect((await patch(company, `/api/company/projects/${project.id}`, { status: 'closed' })).status).toBe(404);
    expect((await company.agent.get('/api/company/projects/bad-id')).status).toBe(404);
  });

  it('closes and reopens a project', async () => {
    const company = await signUpCompany(ctx.app);
    const project = await postProject(company);

    const closed = await patch(company, `/api/company/projects/${project.id}`, { status: 'closed' });
    expect(closed.status).toBe(200);
    expect(closed.body.data.project).toMatchObject({ id: project.id, status: 'closed' });
    expect((await request(ctx.app).get('/api/projects')).body.data).toEqual([]);

    const reopened = await patch(company, `/api/company/projects/${project.id}`, { status: 'open' });
    expect(reopened.body.data.project.status).toBe('open');

    const invalid = await patch(company, `/api/company/projects/${project.id}`, { status: 'archived' });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.details[0].field).toBe('status');
  });
});

describe('PATCH /api/company/profile', () => {
  it('updates the company details and the signed-in user summary', async () => {
    const company = await signUpCompany(ctx.app, 'Acme Labs');

    const res = await patch(company, '/api/company/profile', {
      name: '  Acme Robotics ',
      industry: 'Robotics',
      description: 'We build friendly robots.',
      website: 'https://acme.example.com',
      tagline: '',
      headquarters: '',
      teamSize: '',
    });

    expect(res.status).toBe(200);
    expect(res.body.data.company).toEqual({
      id: company.user.company?.id,
      name: 'Acme Robotics',
      logoUrl: null,
      isVerified: false,
      industry: 'Robotics',
      description: 'We build friendly robots.',
      website: 'https://acme.example.com',
      tagline: '',
      headquarters: '',
      teamSize: '',
    });
    const me = await company.agent.get('/api/auth/me');
    expect(me.body.data.user.company.name).toBe('Acme Robotics');

    const partial = await patch(company, '/api/company/profile', { industry: 'Hardware' });
    expect(partial.body.data.company).toMatchObject({ name: 'Acme Robotics', industry: 'Hardware' });
  });

  it.each([
    ['name', { name: '   ' }],
    ['name', { name: 'n'.repeat(121) }],
    ['industry', { industry: 'i'.repeat(81) }],
    ['description', { description: 'd'.repeat(2001) }],
    ['website', { website: 'ftp://acme.example.com' }],
    ['website', { website: 'acme' }],
  ])('rejects an invalid %s', async (field, body) => {
    const company = await signUpCompany(ctx.app);
    const res = await patch(company, '/api/company/profile', body);
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe(field);
  });

  it('allows clearing the website', async () => {
    const company = await signUpCompany(ctx.app);
    const res = await patch(company, '/api/company/profile', { website: '' });
    expect(res.status).toBe(200);
    expect(res.body.data.company.website).toBe('');
  });
});

describe('PATCH /api/company/projects/:id (v0.0.2 listing hygiene)', () => {
  const REOPEN_CONFLICT = 'Set a new deadline before reopening this listing';

  async function listingOf(company: Actor, title: string, deadline: string, status: 'open' | 'closed') {
    return insertProject(ctx.db, { companyId: companyOf(company), title, deadline, status });
  }

  it('extends the deadline alone and clears the expired flag', async () => {
    const company = await signUpCompany(ctx.app);
    const id = await listingOf(company, 'Expired open listing', dateFromToday(-3), 'open');
    const deadline = dateFromToday(21);

    const res = await patch(company, `/api/company/projects/${id}`, { deadline });

    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.data.project).toMatchObject({ id, deadline, status: 'open', myApplication: null });
    const rows = (await company.agent.get('/api/company/projects')).body.data;
    expect(rows[0]).toMatchObject({ id, deadline, isExpired: false });
  });

  it('refuses to reopen with a past deadline unless a new one comes along', async () => {
    const company = await signUpCompany(ctx.app);
    const id = await listingOf(company, 'Closed and expired', dateFromToday(-1), 'closed');

    const refused = await patch(company, `/api/company/projects/${id}`, { status: 'open' });
    expect(refused.status).toBe(409);
    expect(refused.body.error).toMatchObject({ code: 'CONFLICT', message: REOPEN_CONFLICT });

    const deadline = dateFromToday(10);
    const reopened = await patch(company, `/api/company/projects/${id}`, { status: 'open', deadline });
    expect(reopened.status).toBe(200);
    expect(reopened.body.data.project).toMatchObject({ status: 'open', deadline });

    const today = await listingOf(company, 'Closing today', dateFromToday(0), 'closed');
    expect((await patch(company, `/api/company/projects/${today}`, { status: 'open' })).body.data.project.status).toBe('open');
  });

  it.each([
    ['', {}],
    ['', { declinePending: true }],
    ['deadline', { deadline: dateFromToday(0) }],
    ['deadline', { deadline: dateFromToday(-5), status: 'open' }],
    ['deadline', { deadline: '2030-02-30' }],
    ['declinePending', { status: 'open', declinePending: true }],
    ['declinePending', { deadline: dateFromToday(5), declinePending: true }],
    ['declinePending', { status: 'closed', declinePending: 'yes' }],
  ])('rejects an invalid body (field "%s")', async (field, body) => {
    const company = await signUpCompany(ctx.app);
    const project = await postProject(company);
    const res = await patch(company, `/api/company/projects/${project.id}`, body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.map((d: { field: string }) => d.field)).toContain(field);
  });

  it('closes with declinePending: declines only applied applications, with an event and a notice each', async () => {
    const company = await signUpCompany(ctx.app, 'Stripe', 'Sarah Chen');
    const project = await postProject(company, { title: 'Checkout research sprint' });
    const other = await postProject(company, { title: 'Another open listing' });
    const [alice, bob, carol, dan] = (await Promise.all(
      ['Alice Smith', 'Bob Stone', 'Carol White', 'Dan Brown'].map((name) => signUpStudent(ctx.app, name)),
    )) as [Actor, Actor, Actor, Actor];
    const [a, b, c] = [await applyTo(alice, project.id), await applyTo(bob, project.id), await applyTo(carol, project.id)];
    await applyTo(dan, other.id);
    await advanceTo('in_progress', { company, student: carol }, c.id);

    const res = await patch(company, `/api/company/projects/${project.id}`, { status: 'closed', declinePending: true });

    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.data.project.status).toBe('closed');
    const applicants = (await company.agent.get(`/api/company/projects/${project.id}`)).body.data.applicants;
    const byName = Object.fromEntries(
      applicants.map((x: { student: { fullName: string }; status: string; decisionReason: string }) => [
        x.student.fullName,
        `${x.status}|${x.decisionReason}`,
      ]),
    );
    expect(byName).toEqual({
      'Alice Smith': 'declined|The company closed this listing',
      'Bob Stone': 'declined|The company closed this listing',
      'Carol White': 'in_progress|',
    });
    const notice = { message: 'Stripe closed Checkout research sprint, the position has been filled', link: '/my-projects?tab=all' };
    expect(await notificationsOf(alice)).toContainEqual(expect.objectContaining(notice));
    expect(await notificationsOf(bob)).toContainEqual(expect.objectContaining(notice));
    expect(await notificationsOf(carol)).not.toContainEqual(expect.objectContaining(notice));
    const events = await ctx.db.query<{ application_id: string; type: string; note: string; actor_role: string }>(
      `SELECT application_id, type, note, actor_role FROM application_events
       WHERE application_id = ANY($1::uuid[]) AND type = 'declined' ORDER BY application_id`,
      [[a.id, b.id, c.id]],
    );
    expect(events.rows).toHaveLength(2);
    expect(events.rows.every((row) => row.note === 'The company closed this listing' && row.actor_role === 'company')).toBe(true);
    const otherApplicants = (await company.agent.get(`/api/company/projects/${other.id}`)).body.data.applicants;
    expect(otherApplicants.map((x: { status: string }) => x.status)).toEqual(['applied']);
  });

  it('closes without declinePending exactly as before: pending applicants stay applied', async () => {
    const company = await signUpCompany(ctx.app);
    const project = await postProject(company);
    const student = await signUpStudent(ctx.app);
    await applyTo(student, project.id);

    const res = await patch(company, `/api/company/projects/${project.id}`, { status: 'closed', declinePending: false });

    expect(res.status).toBe(200);
    const applicants = (await company.agent.get(`/api/company/projects/${project.id}`)).body.data.applicants;
    expect(applicants.map((x: { status: string }) => x.status)).toEqual(['applied']);
  });
});
