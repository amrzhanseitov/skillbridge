import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { todayIsoDate } from '../src/lib/dates.js';
import {
  applyTo,
  dateFromToday,
  insertCompany,
  insertInvitation,
  insertProject,
  patch,
  post,
  postProject,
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

const SUMMARY_KEYS = [
  'category',
  'company',
  'createdAt',
  'deadline',
  'durationWeeks',
  'id',
  'isPaid',
  'location',
  'skills',
  'status',
  'stipendUsd',
  'title',
  'workFormat',
];
const COMPANY_SUMMARY_KEYS = ['id', 'industry', 'isVerified', 'logoUrl', 'name'];

function titles(body: { data: Array<{ title: string }> }): string[] {
  return body.data.map((project) => project.title);
}

describe('GET /api/projects', () => {
  it('lists only open projects, newest first, as ProjectSummary with page meta', async () => {
    const companyId = await insertCompany(ctx.db, { name: 'Stripe', industry: 'Financial Technology', logoUrl: '/l.png' });
    await insertProject(ctx.db, { companyId, title: 'Older open project', ageMinutes: 60, deadline: '2030-10-15' });
    await insertProject(ctx.db, { companyId, title: 'Newer open project', ageMinutes: 30 });
    await insertProject(ctx.db, { companyId, title: 'Closed project', status: 'closed', ageMinutes: 1 });

    const res = await request(ctx.app).get('/api/projects');

    expect(res.status).toBe(200);
    expect(titles(res.body)).toEqual(['Newer open project', 'Older open project']);
    expect(res.body.meta).toEqual({ total: 2, page: 1, limit: 12 });
    const older = res.body.data[1];
    expect(Object.keys(older).sort()).toEqual(SUMMARY_KEYS);
    expect(Object.keys(older.company).sort()).toEqual(COMPANY_SUMMARY_KEYS);
    expect(older).toMatchObject({
      deadline: '2030-10-15',
      durationWeeks: 4,
      isPaid: true,
      stipendUsd: 1000,
      status: 'open',
      workFormat: 'remote',
      company: { name: 'Stripe', industry: 'Financial Technology', logoUrl: '/l.png', isVerified: true },
    });
    expect(new Date(older.createdAt).toISOString()).toBe(older.createdAt);
  });

  it('searches title, company name, category and skills case-insensitively', async () => {
    const stripe = await insertCompany(ctx.db, { name: 'Stripe' });
    const brex = await insertCompany(ctx.db, { name: 'Brex' });
    await insertProject(ctx.db, { companyId: stripe, title: 'Mobile checkout redesign', category: 'Design', skills: ['Figma'] });
    await insertProject(ctx.db, { companyId: brex, title: 'Spend dashboard', category: 'Engineering', skills: ['D3.js'] });
    await insertProject(ctx.db, { companyId: stripe, title: 'SEO plan', category: 'Marketing / Growth', skills: ['Python'] });

    const search = async (q: string) => titles((await request(ctx.app).get('/api/projects').query({ q })).body);

    expect(await search('CHECKOUT')).toEqual(['Mobile checkout redesign']);
    expect(await search('brex')).toEqual(['Spend dashboard']);
    expect(await search('marketing')).toEqual(['SEO plan']);
    expect(await search('python')).toEqual(['SEO plan']);
    expect(await search('  figma  ')).toEqual(['Mobile checkout redesign']);
    expect(await search('%')).toEqual([]);
    expect(await search('_')).toEqual([]);
  });

  it('filters by skill, duration bucket, paid and work format', async () => {
    const companyId = await insertCompany(ctx.db, { name: 'Acme' });
    await insertProject(ctx.db, { companyId, title: 'Short', durationWeeks: 3, skills: ['Figma'], workFormat: 'hybrid' });
    await insertProject(ctx.db, { companyId, title: 'Medium', durationWeeks: 4, isPaid: false, workFormat: 'onsite' });
    await insertProject(ctx.db, { companyId, title: 'Medium upper', durationWeeks: 6 });
    await insertProject(ctx.db, { companyId, title: 'Long', durationWeeks: 7, skills: ['figma', 'React'] });

    const list = async (query: Record<string, string>) =>
      titles((await request(ctx.app).get('/api/projects').query(query)).body).sort();

    expect(await list({ skill: 'FIGMA' })).toEqual(['Long', 'Short']);
    expect(await list({ duration: 'short' })).toEqual(['Short']);
    expect(await list({ duration: 'medium' })).toEqual(['Medium', 'Medium upper']);
    expect(await list({ duration: 'long' })).toEqual(['Long']);
    expect(await list({ paid: 'unpaid' })).toEqual(['Medium']);
    expect(await list({ paid: 'paid' })).toEqual(['Long', 'Medium upper', 'Short']);
    expect(await list({ format: 'hybrid' })).toEqual(['Short']);
    expect(await list({ skill: 'react', duration: 'long', paid: 'paid', format: 'remote' })).toEqual(['Long']);
  });

  it('paginates with page and limit and reports the total', async () => {
    const companyId = await insertCompany(ctx.db, { name: 'Acme' });
    for (const n of [1, 2, 3, 4, 5]) {
      await insertProject(ctx.db, { companyId, title: `Project ${n}`, ageMinutes: n });
    }

    const page2 = await request(ctx.app).get('/api/projects').query({ page: 2, limit: 2 });
    expect(titles(page2.body)).toEqual(['Project 3', 'Project 4']);
    expect(page2.body.meta).toEqual({ total: 5, page: 2, limit: 2 });

    const beyond = await request(ctx.app).get('/api/projects').query({ page: 4, limit: 2 });
    expect(beyond.body.data).toEqual([]);
    expect(beyond.body.meta).toEqual({ total: 5, page: 4, limit: 2 });
  });

  it.each([
    ['limit', '0'],
    ['limit', '51'],
    ['limit', 'ten'],
    ['page', '0'],
    ['page', '1.5'],
    ['duration', 'forever'],
    ['paid', 'maybe'],
    ['format', 'space'],
    ['q', 'x'.repeat(101)],
    ['sort', 'match'],
    ['sort', 'oldest'],
  ])('rejects an invalid %s=%s with 400', async (key, value) => {
    const res = await request(ctx.app).get('/api/projects').query({ [key]: value });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details[0].field).toBe(key);
  });

  it('treats empty query values as "not set"', async () => {
    const res = await request(ctx.app).get('/api/projects?q=&skill=&duration=&paid=&format=&page=&limit=');
    expect(res.status).toBe(200);
    expect(res.body.meta).toEqual({ total: 0, page: 1, limit: 12 });
  });
});

describe('GET /api/projects/filters', () => {
  it('returns distinct skills of open projects, most frequent first', async () => {
    const companyId = await insertCompany(ctx.db, { name: 'Acme' });
    await insertProject(ctx.db, { companyId, title: 'One', skills: ['React', 'Figma'] });
    await insertProject(ctx.db, { companyId, title: 'Two', skills: ['react', 'TypeScript'] });
    await insertProject(ctx.db, { companyId, title: 'Three', skills: ['Figma', 'React'] });
    await insertProject(ctx.db, { companyId, title: 'Closed', skills: ['Cobol'], status: 'closed' });

    const res = await request(ctx.app).get('/api/projects/filters');

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ skills: ['React', 'Figma', 'TypeScript'] });
  });
});

describe('GET /api/projects/:id', () => {
  it('returns ProjectDetails with company details, also for closed projects', async () => {
    const companyId = await insertCompany(ctx.db, { name: 'Linear', industry: 'Productivity Software' });
    const id = await insertProject(ctx.db, { companyId, title: 'Closed analysis', status: 'closed', location: 'SF' });

    const res = await request(ctx.app).get(`/api/projects/${id}`);

    expect(res.status).toBe(200);
    const project = res.body.data;
    expect(Object.keys(project).sort()).toEqual(
      [...SUMMARY_KEYS, 'applicantCount', 'deliverables', 'description', 'match', 'myApplication', 'myInvitation'].sort(),
    );
    expect(Object.keys(project.company).sort()).toEqual(
      [...COMPANY_SUMMARY_KEYS, 'description', 'headquarters', 'tagline', 'teamSize', 'website'].sort(),
    );
    expect(project).toMatchObject({
      id,
      status: 'closed',
      location: 'SF',
      applicantCount: 0,
      myApplication: null,
      match: null,
      myInvitation: null,
      deliverables: ['A working deliverable'],
      company: { name: 'Linear', website: 'https://example.com', description: 'Linear builds useful software.' },
    });
  });

  it('returns 404 for unknown and malformed ids', async () => {
    const unknown = await request(ctx.app).get(`/api/projects/${UNKNOWN_ID}`);
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('NOT_FOUND');

    const malformed = await request(ctx.app).get('/api/projects/not-a-uuid');
    expect(malformed.status).toBe(404);
  });

  it('counts non-withdrawn applicants and shows the signed-in student their own application', async () => {
    const company = await signUpCompany(ctx.app);
    const project = await postProject(company, { deadline: dateFromToday(10) });
    const alice = await signUpStudent(ctx.app, 'Alice Smith');
    const bob = await signUpStudent(ctx.app, 'Bob Stone');
    const carol = await signUpStudent(ctx.app, 'Carol White');
    const aliceApp = await applyTo(alice, project.id);
    await applyTo(bob, project.id);
    const carolApp = await applyTo(carol, project.id);
    await post(carol, `/api/applications/${carolApp.id}/withdraw`);

    const asAlice = await alice.agent.get(`/api/projects/${project.id}`);
    expect(asAlice.body.data.applicantCount).toBe(2);
    expect(asAlice.body.data.myApplication).toEqual({ id: aliceApp.id, status: 'applied' });

    const asCarol = await carol.agent.get(`/api/projects/${project.id}`);
    expect(asCarol.body.data.myApplication).toBeNull();

    const asCompany = await company.agent.get(`/api/projects/${project.id}`);
    expect(asCompany.body.data.myApplication).toBeNull();

    const anonymous = await request(ctx.app).get(`/api/projects/${project.id}`);
    expect(anonymous.body.data.myApplication).toBeNull();
  });
});

/** A closed project the student completed, with a review that verified `verifiedSkills`. */
async function insertCompletedWork(studentId: string, companyId: string, verifiedSkills: string[], rating = 4.8): Promise<void> {
  const projectId = await insertProject(ctx.db, { companyId, title: 'Finished work', skills: verifiedSkills, status: 'closed' });
  const { rows } = await ctx.db.query<{ id: string }>(
    `INSERT INTO applications (project_id, student_id, status) VALUES ($1, $2, 'completed') RETURNING id`,
    [projectId, studentId],
  );
  await ctx.db.query(`INSERT INTO reviews (application_id, rating, feedback, verified_skills) VALUES ($1, $2, 'Great', $3)`, [
    rows[0]?.id,
    rating,
    verifiedSkills,
  ]);
}

async function insertApplication(projectId: string, studentId: string, status: 'applied' | 'withdrawn'): Promise<void> {
  await ctx.db.query('INSERT INTO applications (project_id, student_id, status) VALUES ($1, $2, $3)', [projectId, studentId, status]);
}

/** A student with self-reported skills and, optionally, verified ones (4.8 average). */
async function studentWithSkills(skills: string[], verified: string[] = []) {
  const student = await signUpStudent(ctx.app, 'Mia Chen');
  expect((await patch(student, '/api/me/profile', { skills })).status).toBe(200);
  if (verified.length > 0) await insertCompletedWork(student.user.id, await insertCompany(ctx.db, { name: 'Past Co' }), verified);
  return student;
}

describe('listing hygiene and sort', () => {
  it('hides listings past their deadline from the list and the filters, but keeps them reachable by URL', async () => {
    const companyId = await insertCompany(ctx.db, { name: 'Acme' });
    await insertProject(ctx.db, { companyId, title: 'Live', skills: ['React'] });
    await insertProject(ctx.db, { companyId, title: 'Due today', deadline: todayIsoDate(), skills: ['Go'] });
    const expired = await insertProject(ctx.db, { companyId, title: 'Expired', deadline: dateFromToday(-1), skills: ['Cobol'] });

    const list = await request(ctx.app).get('/api/projects');
    expect(titles(list.body).sort()).toEqual(['Due today', 'Live']);
    expect(list.body.meta.total).toBe(2);
    expect(titles((await request(ctx.app).get('/api/projects').query({ q: 'Expired' })).body)).toEqual([]);
    expect((await request(ctx.app).get('/api/projects/filters')).body.data.skills.sort()).toEqual(['Go', 'React']);

    const details = await request(ctx.app).get(`/api/projects/${expired}`);
    expect(details.status).toBe(200);
    expect(details.body.data).toMatchObject({ title: 'Expired', status: 'open', deadline: dateFromToday(-1) });
  });

  it('sorts by newest (default) or by closing soonest, then newest', async () => {
    const companyId = await insertCompany(ctx.db, { name: 'Acme' });
    await insertProject(ctx.db, { companyId, title: 'A', deadline: dateFromToday(20), ageMinutes: 10 });
    await insertProject(ctx.db, { companyId, title: 'B', deadline: dateFromToday(5), ageMinutes: 30 });
    await insertProject(ctx.db, { companyId, title: 'C', deadline: dateFromToday(5), ageMinutes: 5 });
    await insertProject(ctx.db, { companyId, title: 'D', deadline: dateFromToday(40), ageMinutes: 1 });

    expect(titles((await request(ctx.app).get('/api/projects')).body)).toEqual(['D', 'C', 'A', 'B']);
    expect(titles((await request(ctx.app).get('/api/projects').query({ sort: 'newest' })).body)).toEqual(['D', 'C', 'A', 'B']);
    const byDeadline = await request(ctx.app).get('/api/projects').query({ sort: 'deadline', limit: 3 });
    expect(titles(byDeadline.body)).toEqual(['C', 'B', 'A']);
    expect(byDeadline.body.meta).toEqual({ total: 4, page: 1, limit: 3 });
  });
});

describe('student fit', () => {
  const pythonApiMatch = {
    score: 70,
    label: 'good',
    skills: [
      { skill: 'Python', level: 'self_reported', projectCount: 0, averageRating: null },
      { skill: 'FastAPI', level: 'verified', projectCount: 1, averageRating: 4.8 },
    ],
  };

  it('adds the match to every list item for students only', async () => {
    const company = await signUpCompany(ctx.app);
    const companyId = await insertCompany(ctx.db, { name: 'Acme' });
    await insertProject(ctx.db, { companyId, title: 'Python API', skills: ['Python', 'FastAPI'], ageMinutes: 5 });
    await insertProject(ctx.db, { companyId, title: 'No skills', skills: [], ageMinutes: 1 });
    const student = await studentWithSkills(['Python'], ['FastAPI']);

    const asStudent = (await student.agent.get('/api/projects')).body.data;
    expect(asStudent.map((item: { match: unknown }) => item.match)).toEqual([null, pythonApiMatch]);

    for (const res of [await request(ctx.app).get('/api/projects'), await company.agent.get('/api/projects')]) {
      expect(res.body.data).toHaveLength(2);
      expect(res.body.data.every((item: object) => !('match' in item))).toBe(true);
    }
  });

  it('fills ProjectDetails.match for students and null for everyone else', async () => {
    const company = await signUpCompany(ctx.app);
    const companyId = await insertCompany(ctx.db, { name: 'Acme' });
    const id = await insertProject(ctx.db, { companyId, title: 'Python API', skills: ['Python', 'FastAPI'] });
    const student = await studentWithSkills(['Python'], ['FastAPI']);

    expect((await student.agent.get(`/api/projects/${id}`)).body.data.match).toEqual(pythonApiMatch);
    expect((await company.agent.get(`/api/projects/${id}`)).body.data.match).toBeNull();
    expect((await request(ctx.app).get(`/api/projects/${id}`)).body.data.match).toBeNull();
  });
});

describe('ProjectDetails.myInvitation', () => {
  it('is the student’s pending invitation, expiring on the earlier of its expiry and the deadline', async () => {
    const company = await signUpCompany(ctx.app, 'Stripe', 'Sarah Chen');
    const soon = await postProject(company, { title: 'Soon project', deadline: dateFromToday(10) });
    const later = await postProject(company, { title: 'Later project', deadline: dateFromToday(30) });
    const student = await signUpStudent(ctx.app);
    const other = await signUpStudent(ctx.app, 'Other Student');
    const id = await insertInvitation(ctx.db, { projectId: soon.id, studentId: student.user.id, invitedBy: company.user.id, message: 'Join us' });
    await insertInvitation(ctx.db, { projectId: later.id, studentId: student.user.id, invitedBy: null });

    const invitation = (await student.agent.get(`/api/projects/${soon.id}`)).body.data.myInvitation;
    expect(invitation).toEqual({
      id,
      message: 'Join us',
      createdAt: expect.any(String),
      expiresOn: dateFromToday(10),
      invitedBy: { fullName: 'Sarah Chen', avatarUrl: null },
    });
    expect(new Date(invitation.createdAt).toISOString()).toBe(invitation.createdAt);
    expect((await student.agent.get(`/api/projects/${later.id}`)).body.data.myInvitation).toMatchObject({
      expiresOn: dateFromToday(14),
      invitedBy: null,
    });
    for (const res of [
      await other.agent.get(`/api/projects/${soon.id}`),
      await company.agent.get(`/api/projects/${soon.id}`),
      await request(ctx.app).get(`/api/projects/${soon.id}`),
    ]) {
      expect(res.body.data.myInvitation).toBeNull();
    }
  });

  it('is null once the invitation expired, was answered or the project closed', async () => {
    const company = await signUpCompany(ctx.app);
    const student = await signUpStudent(ctx.app);
    const expired = await postProject(company, { title: 'Expired invite' });
    const cancelled = await postProject(company, { title: 'Cancelled invite' });
    const closed = await postProject(company, { title: 'Closed project' });
    await insertInvitation(ctx.db, { projectId: expired.id, studentId: student.user.id, sentDaysAgo: 15 });
    await insertInvitation(ctx.db, { projectId: cancelled.id, studentId: student.user.id, status: 'cancelled' });
    await insertInvitation(ctx.db, { projectId: closed.id, studentId: student.user.id });
    await ctx.db.query(`UPDATE projects SET status = 'closed' WHERE id = $1`, [closed.id]);

    for (const project of [expired, cancelled, closed]) {
      expect((await student.agent.get(`/api/projects/${project.id}`)).body.data.myInvitation).toBeNull();
    }
  });
});

describe('GET /api/projects/recommended', () => {
  it('is only available to students', async () => {
    expect((await request(ctx.app).get('/api/projects/recommended')).status).toBe(401);
    const company = await signUpCompany(ctx.app);
    expect((await company.agent.get('/api/projects/recommended')).status).toBe(403);
  });

  it.each(['0', '13', 'six'])('rejects limit=%s', async (limit) => {
    const student = await signUpStudent(ctx.app);
    const res = await student.agent.get('/api/projects/recommended').query({ limit });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('limit');
  });

  it('recommends open, unexpired listings the student has not applied to, scoring 40 or more, best first', async () => {
    const companyId = await insertCompany(ctx.db, { name: 'Acme' });
    const student = await studentWithSkills(['SQL'], ['Python']);
    const project = (title: string, skills: string[], days = 30, extra: object = {}) =>
      insertProject(ctx.db, { companyId, title, skills, deadline: dateFromToday(days), ...extra });
    await project('Perfect', ['Python'], 30, { ageMinutes: 5 });
    await project('Good', ['Python', 'Figma'], 10);
    await project('Good sooner', ['Python', 'Go'], 5);
    await project('Self only', ['SQL']);
    await project('Too weak', ['SQL', 'Figma', 'Go']);
    await project('Expired', ['Python'], -1);
    await project('Closed', ['Python'], 30, { status: 'closed' });
    await insertApplication(await project('Applied', ['Python']), student.user.id, 'applied');
    await insertApplication(await project('Withdrawn', ['Python'], 30, { ageMinutes: 1 }), student.user.id, 'withdrawn');

    const res = await student.agent.get('/api/projects/recommended');

    expect(res.status).toBe(200);
    const items: Array<{ title: string; match: { score: number } }> = res.body.data;
    expect(items.map((item) => [item.title, item.match.score])).toEqual([
      ['Withdrawn', 100],
      ['Perfect', 100],
      ['Good sooner', 50],
      ['Good', 50],
      ['Self only', 40],
    ]);
    expect(Object.keys(items[0] ?? {}).sort()).toEqual([...SUMMARY_KEYS, 'match'].sort());
    const limited = await student.agent.get('/api/projects/recommended').query({ limit: 2 });
    expect(titles(limited.body)).toEqual(['Withdrawn', 'Perfect']);
  });

  it('returns at most 6 by default and nothing for a student without skills', async () => {
    const companyId = await insertCompany(ctx.db, { name: 'Acme' });
    for (const n of [1, 2, 3, 4, 5, 6, 7]) await insertProject(ctx.db, { companyId, title: `Python ${n}`, skills: ['Python'] });
    const student = await studentWithSkills(['Python']);
    expect((await student.agent.get('/api/projects/recommended')).body.data).toHaveLength(6);
    const newcomer = await signUpStudent(ctx.app);
    expect((await newcomer.agent.get('/api/projects/recommended')).body.data).toEqual([]);
  });
});
