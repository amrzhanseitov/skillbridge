import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  advanceTo,
  APPLICANT_KEYS,
  applyTo,
  companyOf,
  createWorld,
  dateFromToday,
  insertInvitation,
  insertProject,
  MY_APPLICATION_KEYS,
  notificationsOf,
  patch,
  post,
  postProject,
  signUpCompany,
  signUpStudent,
  submissionInput,
  UNKNOWN_ID,
} from './fixtures.js';
import { createTestContext, resetDb } from './helpers.js';

const ctx = createTestContext();
const setup = () => createWorld(ctx.app);

beforeEach(async () => {
  await resetDb(ctx.db);
});

afterAll(async () => {
  await ctx.db.end();
});

describe('POST /api/projects/:id/applications', () => {
  it('creates an application, returns MyApplication (201) and notifies the company owner', async () => {
    const { company, student, project } = await setup();

    const res = await post(student, `/api/projects/${project.id}/applications`, { motivation: '  I love checkout UX.  ' });

    expect(res.status).toBe(201);
    const application = res.body.data.application;
    expect(Object.keys(application).sort()).toEqual(MY_APPLICATION_KEYS);
    expect(application).toMatchObject({
      status: 'applied',
      motivation: 'I love checkout UX.',
      submission: null,
      review: null,
      project: { id: project.id, title: 'UI Redesign for checkout', company: { name: 'Stripe' } },
    });
    expect(await notificationsOf(company)).toEqual([
      expect.objectContaining({
        message: 'Amir Zhanseitov applied to UI Redesign for checkout',
        link: `/company/projects/${project.id}`,
      }),
    ]);
  });

  it('accepts an empty motivation and rejects one longer than 2000 characters', async () => {
    const { student, project } = await setup();
    const tooLong = await post(student, `/api/projects/${project.id}/applications`, { motivation: 'x'.repeat(2001) });
    expect(tooLong.status).toBe(400);
    expect(tooLong.body.error.details[0].field).toBe('motivation');

    const empty = await post(student, `/api/projects/${project.id}/applications`, {});
    expect(empty.status).toBe(201);
    expect(empty.body.data.application.motivation).toBe('');
  });

  it('requires a signed-in student', async () => {
    const { company, project } = await setup();
    const anonymous = await request(ctx.app).post(`/api/projects/${project.id}/applications`).send({ motivation: 'hi' });
    expect(anonymous.status).toBe(401);

    const asCompany = await post(company, `/api/projects/${project.id}/applications`, { motivation: 'hi' });
    expect(asCompany.status).toBe(403);
    expect(asCompany.body.error.code).toBe('FORBIDDEN');
  });

  it('returns 404 for unknown or malformed project ids', async () => {
    const { student } = await setup();
    expect((await post(student, `/api/projects/${UNKNOWN_ID}/applications`)).status).toBe(404);
    expect((await post(student, '/api/projects/123/applications')).status).toBe(404);
  });

  it('rejects closed projects and passed deadlines with 409, but allows a deadline of today', async () => {
    const { company, student, project } = await setup();
    await patch(company, `/api/company/projects/${project.id}`, { status: 'closed' });
    const closed = await post(student, `/api/projects/${project.id}/applications`);
    expect(closed.status).toBe(409);
    expect(closed.body.error.code).toBe('CONFLICT');
    expect(closed.body.error.message).toBe('This project is closed and no longer accepts applications');

    await patch(company, `/api/company/projects/${project.id}`, { status: 'open' });
    await ctx.db.query('UPDATE projects SET deadline = $2 WHERE id = $1', [project.id, dateFromToday(-1)]);
    const late = await post(student, `/api/projects/${project.id}/applications`);
    expect(late.status).toBe(409);
    expect(late.body.error.message).toBe('The application deadline for this project has passed');

    await ctx.db.query('UPDATE projects SET deadline = $2 WHERE id = $1', [project.id, dateFromToday(0)]);
    expect((await post(student, `/api/projects/${project.id}/applications`)).status).toBe(201);
  });

  it('accepts exactly one of two simultaneous applications from the same student', async () => {
    const { student, project } = await setup();
    const path = `/api/projects/${project.id}/applications`;

    const results = await Promise.all([post(student, path, { motivation: 'one' }), post(student, path, { motivation: 'two' })]);

    expect(results.map((res) => res.status).sort()).toEqual([201, 409]);
    const { rows } = await ctx.db.query<{ n: number }>('SELECT count(*)::int AS n FROM applications');
    expect(rows[0]?.n).toBe(1);
  });

  it('rejects a second application to the same project with 409', async () => {
    const { student, project } = await setup();
    await applyTo(student, project.id);
    const again = await post(student, `/api/projects/${project.id}/applications`, { motivation: 'again' });
    expect(again.status).toBe(409);
    expect(again.body.error.message).toBe('You have already applied to this project');
  });

  it('re-activates a withdrawn application with the new motivation and clears old work', async () => {
    const { student, project } = await setup();
    const first = await applyTo(student, project.id, 'first try');
    await ctx.db.query(`INSERT INTO submissions (application_id, link_url) VALUES ($1, 'https://old.example')`, [first.id]);
    await ctx.db.query(`UPDATE applications SET status = 'withdrawn' WHERE id = $1`, [first.id]);

    const res = await post(student, `/api/projects/${project.id}/applications`, { motivation: 'second try' });

    expect(res.status).toBe(201);
    expect(res.body.data.application).toMatchObject({
      id: first.id,
      status: 'applied',
      motivation: 'second try',
      submission: null,
      review: null,
    });
  });
});

describe('apply rules (v0.0.2)', () => {
  const INVITED = "You're invited to this project, so accept the invitation instead";

  it('refuses while an open invitation exists and records an "applied" event otherwise', async () => {
    const { company, student, project } = await setup();
    const invitationId = await insertInvitation(ctx.db, {
      projectId: project.id,
      studentId: student.user.id,
      invitedBy: company.user.id,
    });
    const path = `/api/projects/${project.id}/applications`;

    const invited = await post(student, path);

    expect(invited.status).toBe(409);
    expect(invited.body.error.message).toBe(INVITED);
    await ctx.db.query('UPDATE project_invitations SET expires_on = $2 WHERE id = $1', [invitationId, dateFromToday(-1)]);
    const afterExpiry = await post(student, path);
    expect(afterExpiry.status).toBe(201);
    const events = (await student.agent.get(`/api/applications/${afterExpiry.body.data.application.id}/events`)).body.data;
    expect(events.map((event: { type: string; actorRole: string }) => [event.type, event.actorRole])).toEqual([
      ['applied', 'student'],
    ]);
  });

  it.each(['cancelled', 'declined'] as const)('ignores a %s invitation', async (status) => {
    const { student, project } = await setup();
    await insertInvitation(ctx.db, { projectId: project.id, studentId: student.user.id, status });
    expect((await post(student, `/api/projects/${project.id}/applications`)).status).toBe(201);
  });

  it('keeps the already-applied message ahead of the invitation rule', async () => {
    const { student, project } = await setup();
    await applyTo(student, project.id);
    await insertInvitation(ctx.db, { projectId: project.id, studentId: student.user.id });
    const again = await post(student, `/api/projects/${project.id}/applications`);
    expect(again.status).toBe(409);
    expect(again.body.error.message).toBe('You have already applied to this project');
  });

  it('allows at most 10 applications waiting for a decision', async () => {
    const { company, student } = await setup();
    const projectIds: string[] = [];
    for (let index = 0; index < 11; index += 1) {
      projectIds.push(await insertProject(ctx.db, { companyId: companyOf(company), title: `Listing ${index}` }));
    }
    const pending = [];
    for (const projectId of projectIds.slice(0, 10)) pending.push(await applyTo(student, projectId));
    const eleventhPath = `/api/projects/${projectIds[10]}/applications`;

    const eleventh = await post(student, eleventhPath);

    expect(eleventh.status).toBe(409);
    expect(eleventh.body.error.message).toBe('You have 10 pending applications. Wait for replies or withdraw one');
    await advanceTo('in_progress', { company, student }, pending[0]?.id ?? '');
    expect((await post(student, eleventhPath)).status).toBe(201);
  });
});

describe('GET /api/me/applications', () => {
  it('filters by tab and orders by the latest update', async () => {
    const { company, student } = await setup();
    const statuses = ['applied', 'in_progress', 'submitted', 'completed', 'declined', 'withdrawn'] as const;
    const ids: Record<string, string> = {};
    for (const status of statuses) {
      const project = await postProject(company, { title: `Project ${status}` });
      const application = await applyTo(student, project.id);
      ids[status] = application.id;
    }
    await advanceTo('in_progress', { company, student }, ids.in_progress ?? '');
    await advanceTo('submitted', { company, student }, ids.submitted ?? '');
    await advanceTo('completed', { company, student }, ids.completed ?? '');
    await advanceTo('declined', { company, student }, ids.declined ?? '');
    await post(student, `/api/applications/${ids.withdrawn}/withdraw`);

    const tab = async (name?: string) => {
      const res = await student.agent.get('/api/me/applications').query(name ? { tab: name } : {});
      expect(res.status).toBe(200);
      return res.body.data.map((application: { status: string }) => application.status);
    };

    expect(await tab()).toEqual(['declined', 'completed', 'submitted', 'in_progress', 'applied']);
    expect(await tab('all')).toEqual(['declined', 'completed', 'submitted', 'in_progress', 'applied']);
    expect(await tab('active')).toEqual(['in_progress', 'applied']);
    expect(await tab('submitted')).toEqual(['submitted']);
    expect(await tab('completed')).toEqual(['completed']);

    const completed = await student.agent.get('/api/me/applications?tab=completed');
    expect(completed.body.data[0].review).toMatchObject({ rating: 4.8, verifiedSkills: ['Figma', 'User Testing'] });
    expect(completed.body.data[0].submission).toMatchObject(submissionInput);
  });

  it('validates the tab and requires a student', async () => {
    const { company, student } = await setup();
    expect((await student.agent.get('/api/me/applications?tab=archived')).status).toBe(400);
    expect((await company.agent.get('/api/me/applications')).status).toBe(403);
    expect((await request(ctx.app).get('/api/me/applications')).status).toBe(401);
  });
});

describe('GET /api/applications/:id', () => {
  it('returns MyApplication to the student and CompanyApplicant to the owning company', async () => {
    const { company, student, project } = await setup();
    await patch(student, '/api/me/profile', { headline: 'IS Student', university: 'KBTU', skills: ['Python', 'Figma'] });
    const application = await applyTo(student, project.id, 'Pick me');

    const mine = await student.agent.get(`/api/applications/${application.id}`);
    expect(mine.status).toBe(200);
    expect(Object.keys(mine.body.data.application).sort()).toEqual(MY_APPLICATION_KEYS);

    const theirs = await company.agent.get(`/api/applications/${application.id}`);
    expect(theirs.status).toBe(200);
    const applicant = theirs.body.data.application;
    expect(Object.keys(applicant).sort()).toEqual(APPLICANT_KEYS);
    expect(applicant).toMatchObject({
      id: application.id,
      status: 'applied',
      motivation: 'Pick me',
      student: {
        id: student.user.id,
        fullName: 'Amir Zhanseitov',
        avatarUrl: null,
        headline: 'IS Student',
        university: 'KBTU',
        skills: ['Python', 'Figma'],
      },
      project: { id: project.id, title: 'UI Redesign for checkout', skills: ['Figma', 'User Testing', 'Prototyping'] },
      submission: null,
      review: null,
    });
  });

  it('hides the application from other students and other companies', async () => {
    const { student, project } = await setup();
    const application = await applyTo(student, project.id);
    const otherStudent = await signUpStudent(ctx.app, 'Eve Other');
    const otherCompany = await signUpCompany(ctx.app, 'Brex', 'Bob Brex');

    expect((await otherStudent.agent.get(`/api/applications/${application.id}`)).status).toBe(403);
    expect((await otherCompany.agent.get(`/api/applications/${application.id}`)).status).toBe(403);
    expect((await request(ctx.app).get(`/api/applications/${application.id}`)).status).toBe(401);
    expect((await student.agent.get(`/api/applications/${UNKNOWN_ID}`)).status).toBe(404);
    expect((await student.agent.get('/api/applications/nope')).status).toBe(404);
  });
});
