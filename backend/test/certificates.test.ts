import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { CERTIFICATE_FEEDBACK_MAX } from '../src/modules/certificates/certificate-repository.js';
import { parseCertificateCode } from '../src/modules/certificates/certificate-code.js';
import {
  type Actor,
  advanceTo,
  applyTo,
  companyOf,
  createWorld,
  reviewInput,
  setPrivacy,
  signUpStudent,
  type World,
} from './fixtures.js';
import { createTestContext, resetDb } from './helpers.js';

const ctx = createTestContext();

beforeEach(async () => {
  await resetDb(ctx.db);
});

afterAll(async () => {
  await ctx.db.end();
});

const CERTIFICATE_KEYS = ['code', 'company', 'feedback', 'issuedAt', 'project', 'rating', 'student', 'verifiedSkills'];
const NOT_FOUND = { code: 'NOT_FOUND', message: 'Certificate not found' };

interface Completed {
  readonly world: World;
  readonly applicationId: string;
  readonly code: string;
}

/** Stripe reviews Amir's work on "UI Redesign for checkout" and returns the review's certificate code. */
async function completedWorld(review: Record<string, unknown> = reviewInput): Promise<Completed> {
  const world = await createWorld(ctx.app);
  const application = await applyTo(world.student, world.project.id);
  await advanceTo('completed', world, application.id, review);
  const code = await certificateCodeOf(world.student, application.id);
  return { world, applicationId: application.id, code };
}

async function certificateCodeOf(student: Actor, applicationId: string): Promise<string> {
  const res = await student.agent.get('/api/me/applications?tab=completed');
  const row = res.body.data.find((item: { id: string }) => item.id === applicationId);
  return row.review.certificateCode;
}

/** Anonymous visitor: a fresh supertest request without any session cookie or Origin header. */
function anonymousGet(code: string) {
  return request(ctx.app).get(`/api/certificates/${code}`);
}

describe('parseCertificateCode', () => {
  it('accepts 12 hex characters in any case and normalises them to upper case', () => {
    expect(parseCertificateCode('a1b2c3d4e5f6')).toBe('A1B2C3D4E5F6');
    expect(parseCertificateCode('A1b2C3d4E5f6')).toBe('A1B2C3D4E5F6');
  });

  it.each(['', 'A1B2C3D4E5F', 'A1B2C3D4E5F60', 'G1B2C3D4E5F6', 'A1B2-C3D4-E5F6', ' A1B2C3D4E5F6', 42, null, undefined])(
    'rejects %j with a 404 "Certificate not found"',
    (value) => {
      expect(() => parseCertificateCode(value)).toThrowError(
        expect.objectContaining({ status: 404, code: 'NOT_FOUND', message: 'Certificate not found' }),
      );
    },
  );
});

describe('GET /api/certificates/:code', () => {
  it('shows an anonymous visitor the certificate of a completed project', async () => {
    const { world, code } = await completedWorld();
    expect(code).toMatch(/^[0-9A-F]{12}$/);

    const res = await anonymousGet(code);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const certificate = res.body.data;
    expect(Object.keys(certificate).sort()).toEqual(CERTIFICATE_KEYS);
    expect(certificate).toEqual({
      code,
      student: { id: world.student.user.id, fullName: 'Amir Zhanseitov' },
      project: { id: world.project.id, title: 'UI Redesign for checkout', durationWeeks: 4 },
      company: { id: companyOf(world.company), name: 'Stripe', logoUrl: null, isVerified: false, industry: '' },
      rating: 4.8,
      feedback: 'Excellent research and a polished prototype.',
      verifiedSkills: ['Figma', 'User Testing'],
      issuedAt: expect.any(String),
    });
    expect(new Date(certificate.issuedAt).toISOString()).toBe(certificate.issuedAt);
  });

  it('matches the code case-insensitively', async () => {
    const { code } = await completedWorld();

    const res = await anonymousGet(code.toLowerCase());

    expect(res.status).toBe(200);
    expect(res.body.data.code).toBe(code);
  });

  it('issues the certificate at the review date, the same one the student sees on the review', async () => {
    const { world, applicationId, code } = await completedWorld();
    const mine = await world.student.agent.get('/api/me/applications?tab=completed');
    const review = mine.body.data.find((item: { id: string }) => item.id === applicationId).review;

    const res = await anonymousGet(code);

    expect(res.body.data.issuedAt).toBe(review.createdAt);
  });

  it('shows the company summary with its logo and verified badge', async () => {
    const { world, code } = await completedWorld();
    await ctx.db.query(`UPDATE companies SET is_verified = true, logo_url = '/images/logos/stripe.png', industry = 'Fintech' WHERE id = $1`, [
      companyOf(world.company),
    ]);

    const res = await anonymousGet(code);

    expect(res.body.data.company).toEqual({
      id: companyOf(world.company),
      name: 'Stripe',
      logoUrl: '/images/logos/stripe.png',
      isVerified: true,
      industry: 'Fintech',
    });
  });

  it('keeps the verified skills in the project spelling, in review order', async () => {
    const { code } = await completedWorld({ ...reviewInput, verifiedSkills: ['prototyping', 'figma'] });

    const res = await anonymousGet(code);

    expect(res.body.data.verifiedSkills).toEqual(['Prototyping', 'Figma']);
  });

  it('hides the student id (the passport link) but keeps the full name while the profile is private', async () => {
    const { world, code } = await completedWorld();
    await setPrivacy(ctx.db, world.student.user.id, { profileVisibility: 'private' });

    const res = await anonymousGet(code);

    expect(res.status).toBe(200);
    expect(res.body.data.student).toEqual({ id: null, fullName: 'Amir Zhanseitov' });
  });

  it('links the passport again once the profile is public', async () => {
    const { world, code } = await completedWorld();
    await setPrivacy(ctx.db, world.student.user.id, { profileVisibility: 'private' });
    await setPrivacy(ctx.db, world.student.user.id, { profileVisibility: 'public' });

    const res = await anonymousGet(code);

    expect(res.body.data.student.id).toBe(world.student.user.id);
  });

  it(`returns an excerpt of long feedback (at most ${CERTIFICATE_FEEDBACK_MAX} characters, ending with an ellipsis)`, async () => {
    const feedback = `${'Thorough, well documented work.\n\n'.repeat(20)}The end.`;
    const { code } = await completedWorld({ ...reviewInput, feedback });

    const res = await anonymousGet(code);

    const excerpt: string = res.body.data.feedback;
    expect(Array.from(excerpt).length).toBeLessThanOrEqual(CERTIFICATE_FEEDBACK_MAX);
    expect(excerpt.endsWith('…')).toBe(true);
    expect(excerpt.startsWith('Thorough, well documented work. Thorough')).toBe(true);
    expect(excerpt).not.toContain('\n');
  });

  it('is public for signed-in users of either role too', async () => {
    const { world, code } = await completedWorld();
    const otherStudent = await signUpStudent(ctx.app, 'Jamie Doe');

    const asCompany = await world.company.agent.get(`/api/certificates/${code}`);
    const asOtherStudent = await otherStudent.agent.get(`/api/certificates/${code}`);

    expect(asCompany.status).toBe(200);
    expect(asOtherStudent.status).toBe(200);
    expect(asOtherStudent.body.data.student.fullName).toBe('Amir Zhanseitov');
  });

  it('gives every review its own code', async () => {
    const { world, code } = await completedWorld();
    const second = await signUpStudent(ctx.app, 'Jamie Doe');
    const application = await applyTo(second, world.project.id);
    await advanceTo('completed', { company: world.company, student: second }, application.id);
    const secondCode = await certificateCodeOf(second, application.id);

    const res = await anonymousGet(secondCode);

    expect(secondCode).not.toBe(code);
    expect(res.body.data.student.fullName).toBe('Jamie Doe');
  });

  it('returns 404 for an unknown code', async () => {
    await completedWorld();

    const res = await anonymousGet('0123456789AB');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ success: false, data: null, error: NOT_FOUND });
  });

  it.each(['A1B2C3D4E5F', 'A1B2C3D4E5F60', 'ZZZZZZZZZZZZ', 'A1B2C3D4E5F%21', '%20A1B2C3D4E5F6'])(
    'returns 404 for the malformed code %s',
    async (code) => {
      const res = await anonymousGet(code);

      expect(res.status).toBe(404);
      expect(res.body.error).toEqual(NOT_FOUND);
    },
  );

  it('returns 404 when the reviewed application is no longer completed', async () => {
    const { applicationId, code } = await completedWorld();
    await ctx.db.query(`UPDATE applications SET status = 'declined' WHERE id = $1`, [applicationId]);

    const res = await anonymousGet(code);

    expect(res.status).toBe(404);
    expect(res.body.error).toEqual(NOT_FOUND);
  });

  it('has no certificate before the review', async () => {
    const world = await createWorld(ctx.app);
    const application = await applyTo(world.student, world.project.id);
    await advanceTo('submitted', world, application.id);
    const mine = await world.student.agent.get('/api/me/applications?tab=submitted');

    expect(mine.body.data[0].review).toBeNull();
    const { rows } = await ctx.db.query('SELECT count(*)::int AS count FROM reviews');
    expect(rows[0].count).toBe(0);
  });
});
