import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  type Actor,
  advanceTo,
  applyTo,
  companyOf,
  dateFromToday,
  insertProject,
  type Json,
  patch,
  postProject,
  reviewInput,
  setPrivacy,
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

const PROFILE_KEYS = ['company', 'openProjects', 'recentReviews', 'stats'];
const STATS_KEYS = ['averageRatingGiven', 'memberSince', 'openProjects', 'projectsCompleted', 'studentsVerified'];
const EXCERPT_KEYS = ['completedAt', 'excerpt', 'projectTitle', 'rating', 'studentFirstName'];

function publicPage(companyId: string) {
  return request(ctx.app).get(`/api/companies/${companyId}`);
}

/** A new student applies to the project and the company completes it with the given review. */
async function completeWith(company: Actor, projectId: string, fullName: string, review: Json = reviewInput) {
  const student = await signUpStudent(ctx.app, fullName);
  const application = await applyTo(student, projectId);
  await advanceTo('completed', { company, student }, application.id, review);
  return student;
}

describe('GET /api/companies/:id', () => {
  it('returns 404 "Company not found" for an unknown or malformed id', async () => {
    for (const id of [UNKNOWN_ID, 'not-a-uuid', '1']) {
      const res = await publicPage(id);
      expect(res.status).toBe(404);
      expect(res.body.error).toMatchObject({ code: 'NOT_FOUND', message: 'Company not found' });
    }
  });

  it('is public: the company details with brand fields, empty lists and zero stats for a new company', async () => {
    const company = await signUpCompany(ctx.app, 'Acme Labs');
    await patch(company, '/api/company/profile', {
      description: 'We build friendly robots.',
      website: 'https://acme.example.com',
      tagline: 'Robots for everyone',
      headquarters: 'Almaty, Kazakhstan',
      teamSize: '11-50',
    });

    const res = await publicPage(companyOf(company));

    expect(res.status).toBe(200);
    expect(Object.keys(res.body.data).sort()).toEqual(PROFILE_KEYS);
    expect(res.body.data.company).toEqual({
      id: companyOf(company),
      name: 'Acme Labs',
      logoUrl: null,
      isVerified: false,
      industry: '',
      description: 'We build friendly robots.',
      website: 'https://acme.example.com',
      tagline: 'Robots for everyone',
      headquarters: 'Almaty, Kazakhstan',
      teamSize: '11-50',
    });
    expect(Object.keys(res.body.data.stats).sort()).toEqual(STATS_KEYS);
    expect(res.body.data.stats).toMatchObject({
      openProjects: 0,
      projectsCompleted: 0,
      studentsVerified: 0,
      averageRatingGiven: null,
    });
    const { rows } = await ctx.db.query<{ created_at: Date }>('SELECT created_at FROM companies WHERE id = $1', [
      companyOf(company),
    ]);
    expect(res.body.data.stats.memberSince).toBe(rows[0]?.created_at.toISOString());
    expect(res.body.data.openProjects).toEqual([]);
    expect(res.body.data.recentReviews).toEqual([]);
  });

  it('lists only open listings whose deadline has not passed, newest first, at most 12', async () => {
    const company = await signUpCompany(ctx.app, 'Stripe');
    const other = await signUpCompany(ctx.app, 'Other Co');
    const companyId = companyOf(company);
    const titles = Array.from({ length: 13 }, (_, i) => `Open listing ${String(i + 1).padStart(2, '0')}`);
    // Oldest first, so "Open listing 13" is the newest.
    for (const [index, title] of titles.entries()) {
      await insertProject(ctx.db, { companyId, title, ageMinutes: 100 - index });
    }
    await insertProject(ctx.db, { companyId, title: 'Closes today', deadline: dateFromToday(0), ageMinutes: 1 });
    await insertProject(ctx.db, { companyId, title: 'Expired listing', deadline: dateFromToday(-1) });
    await insertProject(ctx.db, { companyId, title: 'Closed listing', status: 'closed' });
    await insertProject(ctx.db, { companyId: companyOf(other), title: 'Someone else' });

    const res = await publicPage(companyId);

    expect(res.status).toBe(200);
    const listed: Array<{ title: string; status: string; company: { id: string } }> = res.body.data.openProjects;
    expect(listed).toHaveLength(12);
    expect(listed.map((project) => project.title)).toEqual([
      'Closes today',
      ...titles.slice(2).reverse(),
    ]);
    expect(listed.every((project) => project.status === 'open' && project.company.id === companyId)).toBe(true);
    expect(res.body.data.stats.openProjects).toBe(14);
    expect(res.body.data.openProjects[0]).not.toHaveProperty('match');
  });

  it('counts reviews, verified students and the average rating the company gave', async () => {
    const company = await signUpCompany(ctx.app, 'Stripe');
    const first = await postProject(company, { title: 'Checkout redesign' });
    const second = await postProject(company, { title: 'Onboarding research' });
    const repeat = await completeWith(company, first.id, 'Amir Zhanseitov', { ...reviewInput, rating: 5 });
    const again = await applyTo(repeat, second.id);
    await advanceTo('completed', { company, student: repeat }, again.id, { ...reviewInput, rating: 4 });
    await completeWith(company, second.id, 'Bea Unverified', { rating: 4, feedback: 'Solid work.', verifiedSkills: [] });
    // Another company's reviews never count.
    const other = await signUpCompany(ctx.app, 'Other Co');
    const otherProject = await postProject(other);
    await completeWith(other, otherProject.id, 'Carl Elsewhere', { ...reviewInput, rating: 1 });

    const res = await publicPage(companyOf(company));

    expect(res.body.data.stats).toMatchObject({
      openProjects: 2,
      projectsCompleted: 3,
      studentsVerified: 1,
      averageRatingGiven: 4.3,
    });
  });

  it('quotes at most 3 recent reviews: first name only, 160-character excerpts, public profiles only', async () => {
    const company = await signUpCompany(ctx.app, 'Stripe');
    const project = await postProject(company, { title: 'Checkout redesign' });
    const long = `${'Thorough research and a polished prototype. '.repeat(5)}The end.`;
    await completeWith(company, project.id, 'Oldest Reviewee', { ...reviewInput, feedback: 'Oldest review.' });
    await completeWith(company, project.id, 'Amir Zhanseitov', { ...reviewInput, rating: 4.8, feedback: long });
    await completeWith(company, project.id, 'Bea Stone', { ...reviewInput, rating: 4, feedback: 'Great   communication.' });
    const hidden = await completeWith(company, project.id, 'Private Person', { ...reviewInput, feedback: 'Hidden.' });
    await setPrivacy(ctx.db, hidden.user.id, { profileVisibility: 'private' });
    await completeWith(company, project.id, 'Dana Newest', { ...reviewInput, rating: 5, feedback: 'Newest review.' });

    const res = await publicPage(companyOf(company));

    const reviews: Array<Record<string, unknown>> = res.body.data.recentReviews;
    expect(reviews.map((review) => review.studentFirstName)).toEqual(['Dana', 'Bea', 'Amir']);
    expect(Object.keys(reviews[0] ?? {}).sort()).toEqual(EXCERPT_KEYS);
    expect(reviews[0]).toMatchObject({ projectTitle: 'Checkout redesign', rating: 5, excerpt: 'Newest review.' });
    expect(reviews[1]?.excerpt).toBe('Great communication.');
    const excerpt = String(reviews[2]?.excerpt);
    expect(Array.from(excerpt)).toHaveLength(160);
    expect(excerpt.endsWith('…')).toBe(true);
    expect(long.startsWith(excerpt.slice(0, -1))).toBe(true);
    expect(new Date(String(reviews[0]?.completedAt)).toISOString()).toBe(reviews[0]?.completedAt);
    // The private student still counts in the stats, but is never quoted or named.
    expect(res.body.data.stats.projectsCompleted).toBe(5);
    const body = JSON.stringify(res.body.data);
    expect(body).not.toContain('Private');
    expect(body).not.toContain('Zhanseitov');
    expect(body).not.toContain('@example.com');
  });

  it('shows new brand fields and logos on the public page right after an edit', async () => {
    const company = await signUpCompany(ctx.app, 'Stripe');
    await ctx.db.query('UPDATE companies SET logo_url = $2, is_verified = true WHERE id = $1', [
      companyOf(company),
      '/images/logos/stripe.png',
    ]);
    await patch(company, '/api/company/profile', { tagline: 'Payments infrastructure for the internet' });

    const res = await publicPage(companyOf(company));

    expect(res.body.data.company).toMatchObject({
      logoUrl: '/images/logos/stripe.png',
      isVerified: true,
      tagline: 'Payments infrastructure for the internet',
    });
  });
});
