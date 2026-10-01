import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { addDays, todayIsoDate } from '../src/lib/dates.js';
import {
  type Actor,
  advanceTo,
  applyTo,
  patch,
  postProject,
  signUpCompany,
  signUpStudent,
  submissionInput,
  UNKNOWN_ID,
} from './fixtures.js';
import { createTestContext, ORIGIN, resetDb } from './helpers.js';

const ctx = createTestContext();

beforeEach(async () => {
  await resetDb(ctx.db);
});

afterAll(async () => {
  await ctx.db.end();
});

const ALL_TIPS = [
  'Add a profile photo',
  'Add your headline',
  'Add your location',
  'Write a short bio',
  'Add your education',
  'Add at least 3 skills',
  'Add custom portfolio project link',
  'Link verified GitHub repository',
];

describe('GET /api/me/profile', () => {
  it('returns an empty profile with 0% completion and every tip for a new student', async () => {
    const student = await signUpStudent(ctx.app, 'Jamie Doe');

    const res = await student.agent.get('/api/me/profile');

    expect(res.status).toBe(200);
    // toEqual on the whole payload also pins its exact key set (JSON has no undefined values).
    expect(res.body.data).toEqual({
      profile: {
        id: student.user.id,
        fullName: 'Jamie Doe',
        avatarUrl: null,
        headline: '',
        location: '',
        about: '',
        university: '',
        degree: '',
        studyStartYear: null,
        studyEndYear: null,
        gpa: null,
        skills: [],
        portfolioUrl: '',
        githubUrl: '',
        discoverable: false,
        availability: { weeklyHours: null, availableFrom: null },
      },
      stats: { completedProjects: 0, verifiedSkills: 0, averageRating: null },
      completion: { percent: 0, missing: ALL_TIPS },
      visibility: {
        discoverable: false,
        discoverableSince: null,
        profileVisibility: 'public',
        showGpa: true,
        availability: { weeklyHours: null, availableFrom: null },
        blockedCompanies: [],
      },
      verifiedSkills: [],
      completedProjects: [],
    });
  });

  it('is only available to signed-in students', async () => {
    expect((await request(ctx.app).get('/api/me/profile')).status).toBe(401);
    const company = await signUpCompany(ctx.app);
    expect((await company.agent.get('/api/me/profile')).status).toBe(403);
    expect((await company.agent.get('/api/me/passport')).status).toBe(403);
  });
});

describe('PATCH /api/me/profile', () => {
  it('updates the profile, returns the payload with recomputed completion and renames the user', async () => {
    const student = await signUpStudent(ctx.app, 'Jamie Doe');

    const res = await patch(student, '/api/me/profile', {
      fullName: ' Jamie Rivera ',
      headline: 'Information Systems Student',
      location: 'Almaty, Kazakhstan',
      about: 'I like building APIs.',
      university: 'Kazakh-British Technical University',
      degree: 'Bachelor of Information Systems',
      studyStartYear: 2023,
      studyEndYear: 2027,
      gpa: 3.456,
      skills: ['Python', 'FastAPI', 'PostgreSQL'],
      portfolioUrl: 'https://jamie.example.com',
    });

    expect(res.status).toBe(200);
    expect(res.body.data.profile).toMatchObject({
      fullName: 'Jamie Rivera',
      headline: 'Information Systems Student',
      gpa: 3.46,
      studyStartYear: 2023,
      studyEndYear: 2027,
      skills: ['Python', 'FastAPI', 'PostgreSQL'],
      portfolioUrl: 'https://jamie.example.com',
      githubUrl: '',
    });
    expect(res.body.data.completion).toEqual({
      percent: 83,
      missing: ['Add a profile photo', 'Link verified GitHub repository'],
    });
    const me = await student.agent.get('/api/auth/me');
    expect(me.body.data.user.fullName).toBe('Jamie Rivera');
  });

  it('applies partial updates and lets fields be cleared', async () => {
    const student = await signUpStudent(ctx.app);
    await patch(student, '/api/me/profile', { headline: 'Designer', gpa: 3.9, studyStartYear: 2022, skills: ['Figma'] });

    const res = await patch(student, '/api/me/profile', { gpa: null, studyStartYear: null, skills: [] });

    expect(res.status).toBe(200);
    expect(res.body.data.profile).toMatchObject({ headline: 'Designer', gpa: null, studyStartYear: null, skills: [] });
  });

  it.each([
    ['fullName', { fullName: '  ' }],
    ['fullName', { fullName: 'f'.repeat(121) }],
    ['headline', { headline: 'h'.repeat(121) }],
    ['location', { location: 'l'.repeat(121) }],
    ['about', { about: 'a'.repeat(2001) }],
    ['university', { university: 'u'.repeat(161) }],
    ['degree', { degree: 'd'.repeat(161) }],
    ['studyStartYear', { studyStartYear: 1949 }],
    ['studyEndYear', { studyEndYear: 2101 }],
    ['studyStartYear', { studyStartYear: 2020.5 }],
    ['studyEndYear', { studyStartYear: 2024, studyEndYear: 2023 }],
    ['gpa', { gpa: 4.01 }],
    ['gpa', { gpa: -1 }],
    ['skills', { skills: ['Go', 'go'] }],
    ['skills', { skills: Array.from({ length: 21 }, (_, i) => `Skill ${i}`) }],
    ['skills.0', { skills: [''] }],
    ['portfolioUrl', { portfolioUrl: 'ftp://files.example.com' }],
    ['githubUrl', { githubUrl: 'github.com/jamie' }],
    ['githubUrl', { githubUrl: `https://github.com/${'g'.repeat(290)}` }],
  ])('rejects an invalid %s', async (field, body) => {
    const student = await signUpStudent(ctx.app);
    const res = await patch(student, '/api/me/profile', body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details[0].field).toBe(field);
  });

  it('keeps both changes when two partial updates arrive at the same time', async () => {
    const student = await signUpStudent(ctx.app);

    const results = await Promise.all([
      patch(student, '/api/me/profile', { headline: 'Backend Developer' }),
      patch(student, '/api/me/profile', { location: 'Almaty, Kazakhstan' }),
      patch(student, '/api/me/profile', { skills: ['Python', 'SQL', 'Docker'] }),
    ]);

    expect(results.map((res) => res.status)).toEqual([200, 200, 200]);
    const { body } = await student.agent.get('/api/me/profile');
    expect(body.data.profile).toMatchObject({
      headline: 'Backend Developer',
      location: 'Almaty, Kazakhstan',
      skills: ['Python', 'SQL', 'Docker'],
    });
  });

  it('checks the study years against the stored values', async () => {
    const student = await signUpStudent(ctx.app);
    await patch(student, '/api/me/profile', { studyStartYear: 2023 });
    const res = await patch(student, '/api/me/profile', { studyEndYear: 2021 });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('studyEndYear');
  });
});

describe('public profile', () => {
  it('returns the same payload without completion, anonymously', async () => {
    const student = await signUpStudent(ctx.app, 'Jamie Doe');
    await patch(student, '/api/me/profile', { headline: 'Designer' });

    const res = await request(ctx.app).get(`/api/students/${student.user.id}/profile`);

    expect(res.status).toBe(200);
    expect(res.body.data.completion).toBeNull();
    expect(res.body.data.profile).toMatchObject({ id: student.user.id, fullName: 'Jamie Doe', headline: 'Designer' });
  });

  it('returns 404 for companies, unknown and malformed ids', async () => {
    const company = await signUpCompany(ctx.app);
    expect((await request(ctx.app).get(`/api/students/${company.user.id}/profile`)).status).toBe(404);
    expect((await request(ctx.app).get(`/api/students/${UNKNOWN_ID}/profile`)).status).toBe(404);
    expect((await request(ctx.app).get('/api/students/xyz/profile')).status).toBe(404);
    expect((await request(ctx.app).get(`/api/students/${company.user.id}/passport`)).status).toBe(404);
  });
});

const PASSPORT_PROJECT_SKILLS = ['Python', 'FastAPI', 'Docker', 'PostgreSQL'];

describe('skill passport', () => {
  async function completeProject(company: Actor, student: Actor, title: string, rating: number, skills: string[]) {
    // Reviews may only verify skills the project lists.
    const project = await postProject(company, { title, skills: [...PASSPORT_PROJECT_SKILLS], durationWeeks: 3 });
    const application = await applyTo(student, project.id);
    await advanceTo('completed', { company, student }, application.id, {
      rating,
      feedback: `Great work on ${title}`,
      verifiedSkills: skills,
    });
    return { project, application };
  }

  it('aggregates verified skills and evidence from completed projects', async () => {
    const company = await signUpCompany(ctx.app, 'DataPulse');
    const student = await signUpStudent(ctx.app, 'Amir Zhanseitov');
    await completeProject(company, student, 'First API', 4.6, ['Python', 'Docker', 'PostgreSQL']);
    await completeProject(company, student, 'Second API', 5, ['python', 'FastAPI']);
    const third = await completeProject(company, student, 'Third API', 4.8, ['Python', 'FastAPI', 'PostgreSQL']);
    const inProgress = await postProject(company, { title: 'Unfinished' });
    const pending = await applyTo(student, inProgress.id);
    await advanceTo('submitted', { company, student }, pending.id);

    const res = await student.agent.get('/api/me/passport');

    expect(res.status).toBe(200);
    const passport = res.body.data;
    expect(Object.keys(passport).sort()).toEqual(['completedProjects', 'profile', 'stats', 'verifiedSkills']);
    expect(passport.stats).toEqual({ completedProjects: 3, verifiedSkills: 4, averageRating: 4.8 });
    expect(passport.verifiedSkills).toEqual([
      { name: 'Python', projectCount: 3, matchPercent: 90 },
      { name: 'FastAPI', projectCount: 2, matchPercent: 75 },
      { name: 'PostgreSQL', projectCount: 2, matchPercent: 75 },
      { name: 'Docker', projectCount: 1, matchPercent: 50 },
    ]);
    expect(passport.completedProjects.map((p: { project: { title: string } }) => p.project.title)).toEqual([
      'Third API',
      'Second API',
      'First API',
    ]);
    const newest = passport.completedProjects[0];
    expect(Object.keys(newest).sort()).toEqual(['applicationId', 'company', 'completedAt', 'project', 'review', 'submission']);
    expect(newest).toMatchObject({
      applicationId: third.application.id,
      project: { id: third.project.id, title: 'Third API', skills: PASSPORT_PROJECT_SKILLS, durationWeeks: 3 },
      company: { name: 'DataPulse', isVerified: false, logoUrl: null, industry: '' },
      submission: submissionInput,
      review: { rating: 4.8, feedback: 'Great work on Third API', verifiedSkills: ['Python', 'FastAPI', 'PostgreSQL'] },
    });
    expect(newest.completedAt).toBe(newest.review.createdAt);
  });

  it('is public and matches the profile payload', async () => {
    const company = await signUpCompany(ctx.app);
    const student = await signUpStudent(ctx.app);
    await completeProject(company, student, 'Only project', 4.24, ['Python']);

    const passport = await request(ctx.app).get(`/api/students/${student.user.id}/passport`);
    const profile = await student.agent.get('/api/me/profile');

    expect(passport.status).toBe(200);
    expect(passport.body.data.stats).toEqual({ completedProjects: 1, verifiedSkills: 1, averageRating: 4.2 });
    const { completion: _completion, visibility: _visibility, ...ownerOnlyFieldsRemoved } = profile.body.data;
    expect(passport.body.data).toEqual(ownerOnlyFieldsRemoved);
  });
});

describe('PATCH /api/me/visibility', () => {
  const today = todayIsoDate();

  it('opts in, records the first opt-in once and keeps it after opting out', async () => {
    const student = await signUpStudent(ctx.app);

    const on = await patch(student, '/api/me/visibility', { discoverable: true, weeklyHours: 10 });
    expect(on.status, JSON.stringify(on.body)).toBe(200);
    expect(Object.keys(on.body.data)).toEqual(['visibility']);
    const since: string = on.body.data.visibility.discoverableSince;
    expect(new Date(since).toISOString()).toBe(since);
    expect(on.body.data.visibility).toEqual({
      discoverable: true,
      discoverableSince: since,
      profileVisibility: 'public',
      showGpa: true,
      availability: { weeklyHours: 10, availableFrom: null },
      blockedCompanies: [],
    });

    const off = await patch(student, '/api/me/visibility', { discoverable: false });
    expect(off.body.data.visibility).toMatchObject({ discoverable: false, discoverableSince: since });
    const again = await patch(student, '/api/me/visibility', { discoverable: true });
    expect(again.body.data.visibility.discoverableSince).toBe(since);

    const own = (await student.agent.get('/api/me/profile')).body.data;
    expect(own.visibility).toEqual(again.body.data.visibility);
    expect(own.profile).toMatchObject({ discoverable: true, availability: { weeklyHours: 10, availableFrom: null } });
  });

  it('refuses discoverable together with private; private alone turns discovery off', async () => {
    const student = await signUpStudent(ctx.app);
    const both = await patch(student, '/api/me/visibility', { discoverable: true, profileVisibility: 'private' });
    expect(both.status).toBe(400);
    expect(both.body.error.code).toBe('VALIDATION_ERROR');
    expect(both.body.error.details).toEqual([{ field: 'discoverable', message: "Private profiles can't be discoverable" }]);

    await patch(student, '/api/me/visibility', { discoverable: true });
    const hidden = await patch(student, '/api/me/visibility', { profileVisibility: 'private' });
    expect(hidden.body.data.visibility).toMatchObject({ discoverable: false, profileVisibility: 'private' });

    const refused = await patch(student, '/api/me/visibility', { discoverable: true });
    expect(refused.status).toBe(400);
    expect(refused.body.error.details[0].field).toBe('discoverable');

    const reopened = await patch(student, '/api/me/visibility', { discoverable: true, profileVisibility: 'public' });
    expect(reopened.body.data.visibility).toMatchObject({ discoverable: true, profileVisibility: 'public' });
  });

  it('keeps omitted fields, stores GPA visibility and availability, and clears them with null', async () => {
    const student = await signUpStudent(ctx.app);
    const availableFrom = addDays(today, 30);
    await patch(student, '/api/me/visibility', { showGpa: false, weeklyHours: 20, availableFrom });

    const partial = await patch(student, '/api/me/visibility', { weeklyHours: 5 });
    expect(partial.body.data.visibility).toMatchObject({ showGpa: false, availability: { weeklyHours: 5, availableFrom } });

    const cleared = await patch(student, '/api/me/visibility', { weeklyHours: null, availableFrom: null });
    expect(cleared.body.data.visibility.availability).toEqual({ weeklyHours: null, availableFrom: null });
  });

  it.each([
    ['discoverable', { discoverable: 'yes' }],
    ['profileVisibility', { profileVisibility: 'companies' }],
    ['showGpa', { showGpa: 1 }],
    ['weeklyHours', { weeklyHours: 0 }],
    ['weeklyHours', { weeklyHours: 61 }],
    ['weeklyHours', { weeklyHours: 2.5 }],
    ['availableFrom', { availableFrom: '2026-02-30' }],
    ['availableFrom', { availableFrom: 'next week' }],
    ['availableFrom', { availableFrom: addDays(todayIsoDate(), -1) }],
    ['availableFrom', { availableFrom: addDays(todayIsoDate(), 366) }],
  ])('rejects an invalid %s', async (field, body) => {
    const student = await signUpStudent(ctx.app);
    const res = await patch(student, '/api/me/visibility', body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details[0].field).toBe(field);
  });

  it('accepts today and one year ahead, and re-saving a stored date that has since passed', async () => {
    const student = await signUpStudent(ctx.app);
    expect((await patch(student, '/api/me/visibility', { availableFrom: today })).status).toBe(200);
    expect((await patch(student, '/api/me/visibility', { availableFrom: addDays(today, 365) })).status).toBe(200);

    const past = addDays(today, -20);
    await ctx.db.query('UPDATE student_profiles SET available_from = $2 WHERE user_id = $1', [student.user.id, past]);
    const resaved = await patch(student, '/api/me/visibility', { availableFrom: past, weeklyHours: 15 });
    expect(resaved.status, JSON.stringify(resaved.body)).toBe(200);
    expect(resaved.body.data.visibility.availability).toEqual({ weeklyHours: 15, availableFrom: past });
  });

  it('creates the profile row for a student who has none', async () => {
    const student = await signUpStudent(ctx.app);
    await ctx.db.query('DELETE FROM student_profiles WHERE user_id = $1', [student.user.id]);

    const res = await patch(student, '/api/me/visibility', { discoverable: true });

    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.data.visibility).toMatchObject({ discoverable: true, profileVisibility: 'public' });
  });

  it('is only available to signed-in students', async () => {
    const anonymous = await request(ctx.app).patch('/api/me/visibility').set('Origin', ORIGIN).send({ showGpa: false });
    expect(anonymous.status).toBe(401);
    const company = await signUpCompany(ctx.app);
    expect((await patch(company, '/api/me/visibility', { showGpa: false })).status).toBe(403);
  });
});
