import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { type ApplicationAction, nextStatus } from '../src/modules/applications/application-rules.js';
import type { ApplicationStatus } from '../src/types/api.js';
import {
  advanceTo,
  APPLICANT_KEYS,
  applyTo,
  createWorld,
  notificationsOf,
  post,
  reviewInput,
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

describe('POST /api/applications/:id/withdraw', () => {
  it('withdraws an application that is still waiting for a decision', async () => {
    const { student, project } = await setup();
    const application = await applyTo(student, project.id);

    const res = await post(student, `/api/applications/${application.id}/withdraw`);

    expect(res.status).toBe(200);
    expect(res.body.data.application).toMatchObject({ id: application.id, status: 'withdrawn' });
  });

  it('enforces owner, role and state', async () => {
    const { company, student, project } = await setup();
    const application = await applyTo(student, project.id);
    const other = await signUpStudent(ctx.app, 'Eve Other');

    expect((await post(other, `/api/applications/${application.id}/withdraw`)).status).toBe(403);
    expect((await post(company, `/api/applications/${application.id}/withdraw`)).status).toBe(403);
    expect((await post(student, `/api/applications/${UNKNOWN_ID}/withdraw`)).status).toBe(404);

    await advanceTo('in_progress', { company, student }, application.id);
    const late = await post(student, `/api/applications/${application.id}/withdraw`);
    expect(late.status).toBe(409);
    expect(late.body.error.code).toBe('CONFLICT');
  });
});

describe('accept and decline', () => {
  it('accepting moves the application to in_progress and notifies the student', async () => {
    const { company, student, project } = await setup();
    const application = await applyTo(student, project.id);

    const res = await post(company, `/api/applications/${application.id}/accept`);

    expect(res.status).toBe(200);
    expect(Object.keys(res.body.data.applicant).sort()).toEqual(APPLICANT_KEYS);
    expect(res.body.data.applicant.status).toBe('in_progress');
    expect(await notificationsOf(student)).toEqual([
      expect.objectContaining({
        message: 'Stripe accepted your application for UI Redesign for checkout',
        link: '/my-projects?tab=active',
      }),
    ]);
    const again = await post(company, `/api/applications/${application.id}/accept`);
    expect(again.status).toBe(409);
  });

  it('declining moves the application to declined and notifies the student', async () => {
    const { company, student, project } = await setup();
    const application = await applyTo(student, project.id);

    const res = await post(company, `/api/applications/${application.id}/decline`);

    expect(res.status).toBe(200);
    expect(res.body.data.applicant.status).toBe('declined');
    const [notification] = await notificationsOf(student);
    expect(notification?.message).toBe('Stripe declined your application for UI Redesign for checkout');
    expect((await post(company, `/api/applications/${application.id}/decline`)).status).toBe(409);
    expect((await post(company, `/api/applications/${application.id}/accept`)).status).toBe(409);
  });

  it('only the owning company may decide', async () => {
    const { student, project } = await setup();
    const application = await applyTo(student, project.id);
    const otherCompany = await signUpCompany(ctx.app, 'Brex', 'Bob Brex');

    expect((await post(otherCompany, `/api/applications/${application.id}/accept`)).status).toBe(403);
    expect((await post(otherCompany, `/api/applications/${application.id}/decline`)).status).toBe(403);
    expect((await post(student, `/api/applications/${application.id}/accept`)).status).toBe(403);
    expect((await post(otherCompany, `/api/applications/${UNKNOWN_ID}/accept`)).status).toBe(404);
    expect((await request(ctx.app).post(`/api/applications/${application.id}/decline`)).status).toBe(401);
  });
});

describe('POST /api/applications/:id/submission', () => {
  it('requires the application to be in progress', async () => {
    const { student, project } = await setup();
    const application = await applyTo(student, project.id);
    const res = await post(student, `/api/applications/${application.id}/submission`, submissionInput);
    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/in progress/i);
  });

  it.each([
    [{ linkUrl: 'ftp://files.example.com/work.zip', notes: '' }, 'linkUrl'],
    [{ linkUrl: 'javascript:alert(1)', notes: '' }, 'linkUrl'],
    [{ linkUrl: 'not a url', notes: '' }, 'linkUrl'],
    [{ linkUrl: `https://example.com/${'a'.repeat(490)}`, notes: '' }, 'linkUrl'],
    [{ linkUrl: 'https://example.com', notes: 'n'.repeat(2001) }, 'notes'],
  ])('validates the submission %#', async (body, field) => {
    const { company, student, project } = await setup();
    const application = await applyTo(student, project.id);
    await advanceTo('in_progress', { company, student }, application.id);
    const res = await post(student, `/api/applications/${application.id}/submission`, body);
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe(field);
  });

  it('stores the deliverables, moves to submitted and notifies the company', async () => {
    const { company, student, project } = await setup();
    const application = await applyTo(student, project.id);
    await advanceTo('in_progress', { company, student }, application.id);
    const other = await signUpStudent(ctx.app, 'Eve Other');
    expect((await post(other, `/api/applications/${application.id}/submission`, submissionInput)).status).toBe(403);
    expect((await post(company, `/api/applications/${application.id}/submission`, submissionInput)).status).toBe(403);

    const res = await post(student, `/api/applications/${application.id}/submission`, submissionInput);

    expect(res.status).toBe(200);
    expect(res.body.data.application.status).toBe('submitted');
    expect(res.body.data.application.submission).toMatchObject(submissionInput);
    expect(typeof res.body.data.application.submission.submittedAt).toBe('string');
    const [latest] = await notificationsOf(company);
    expect(latest).toMatchObject({
      message: 'Amir Zhanseitov submitted deliverables for UI Redesign for checkout',
      link: `/company/projects/${project.id}`,
    });
    expect((await post(student, `/api/applications/${application.id}/submission`, submissionInput)).status).toBe(409);
  });
});

describe('POST /api/applications/:id/review', () => {
  it('requires submitted work', async () => {
    const { company, student, project } = await setup();
    const application = await applyTo(student, project.id);
    await advanceTo('in_progress', { company, student }, application.id);
    const res = await post(company, `/api/applications/${application.id}/review`, reviewInput);
    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/submitted/i);
  });

  it.each([
    [{ ...reviewInput, rating: 0.9 }, 'rating'],
    [{ ...reviewInput, rating: 5.1 }, 'rating'],
    [{ ...reviewInput, rating: 'five' }, 'rating'],
    [{ ...reviewInput, feedback: '   ' }, 'feedback'],
    [{ ...reviewInput, feedback: 'f'.repeat(2001) }, 'feedback'],
    [{ ...reviewInput, verifiedSkills: Array.from({ length: 11 }, (_, i) => `Skill ${i}`) }, 'verifiedSkills'],
    [{ ...reviewInput, verifiedSkills: ['Figma', 'figma'] }, 'verifiedSkills'],
    [{ ...reviewInput, verifiedSkills: ['s'.repeat(41)] }, 'verifiedSkills.0'],
  ])('validates the review %#', async (body, field) => {
    const { company, student, project } = await setup();
    const application = await applyTo(student, project.id);
    await advanceTo('submitted', { company, student }, application.id);
    const res = await post(company, `/api/applications/${application.id}/review`, body);
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe(field);
  });

  it('completes the application, stores the rounded review and notifies the student', async () => {
    const { company, student, project } = await setup();
    const application = await applyTo(student, project.id);
    await advanceTo('submitted', { company, student }, application.id);

    const res = await post(company, `/api/applications/${application.id}/review`, {
      rating: 4.44,
      feedback: '  Great job  ',
      verifiedSkills: [' figma ', 'USER TESTING'],
    });

    expect(res.status).toBe(200);
    const applicant = res.body.data.applicant;
    expect(applicant.status).toBe('completed');
    // v0.0.2: verified skills are matched case-insensitively and stored with the project's spelling.
    expect(applicant.review).toMatchObject({ rating: 4.4, feedback: 'Great job', verifiedSkills: ['Figma', 'User Testing'] });
    expect(typeof applicant.review.createdAt).toBe('string');
    const [latest] = await notificationsOf(student);
    expect(latest).toMatchObject({ message: 'Stripe verified your skills: Figma, User Testing', link: '/passport' });
    expect((await post(company, `/api/applications/${application.id}/review`, reviewInput)).status).toBe(409);
  });

  it('refuses verified skills that are not skills of the project (v0.0.2)', async () => {
    const { company, student, project } = await setup();
    const application = await applyTo(student, project.id);
    await advanceTo('submitted', { company, student }, application.id);

    const res = await post(company, `/api/applications/${application.id}/review`, {
      ...reviewInput,
      verifiedSkills: ['Figma', 'Research'],
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual([
      { field: 'verifiedSkills', message: 'Verified skills must be skills of this project' },
    ]);
    const state = await company.agent.get(`/api/applications/${application.id}`);
    expect(state.body.data.application).toMatchObject({ status: 'submitted', review: null });
    const { rows } = await ctx.db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM application_events WHERE application_id = $1 AND type = 'reviewed'`,
      [application.id],
    );
    expect(rows[0]?.n).toBe(0);
  });

  it("defaults the verified skills to the project's skills", async () => {
    const { company, student, project } = await setup();
    const application = await applyTo(student, project.id);
    await advanceTo('submitted', { company, student }, application.id);

    const res = await post(company, `/api/applications/${application.id}/review`, { rating: 5, feedback: 'Superb' });

    expect(res.status).toBe(200);
    expect(res.body.data.applicant.review.verifiedSkills).toEqual(['Figma', 'User Testing', 'Prototyping']);
  });

  it('stores exactly one review when two arrive at the same time', async () => {
    const { company, student, project } = await setup();
    const application = await applyTo(student, project.id);
    await advanceTo('submitted', { company, student }, application.id);
    const path = `/api/applications/${application.id}/review`;

    const results = await Promise.all([post(company, path, reviewInput), post(company, path, reviewInput)]);

    expect(results.map((res) => res.status).sort()).toEqual([200, 409]);
    const { rows } = await ctx.db.query<{ n: number }>('SELECT count(*)::int AS n FROM reviews');
    expect(rows[0]?.n).toBe(1);
  });

  it('allows an explicit empty list of verified skills', async () => {
    const { company, student, project } = await setup();
    const application = await applyTo(student, project.id);
    await advanceTo('submitted', { company, student }, application.id);

    const res = await post(company, `/api/applications/${application.id}/review`, { ...reviewInput, verifiedSkills: [] });

    expect(res.status).toBe(200);
    expect(res.body.data.applicant.review.verifiedSkills).toEqual([]);
    const [latest] = await notificationsOf(student);
    expect(latest?.message).toBe('Stripe reviewed your work on UI Redesign for checkout');
  });

  it('only the owning company may review', async () => {
    const { company, student, project } = await setup();
    const application = await applyTo(student, project.id);
    await advanceTo('submitted', { company, student }, application.id);
    const otherCompany = await signUpCompany(ctx.app, 'Brex', 'Bob Brex');

    expect((await post(otherCompany, `/api/applications/${application.id}/review`, reviewInput)).status).toBe(403);
    expect((await post(student, `/api/applications/${application.id}/review`, reviewInput)).status).toBe(403);
  });
});

describe('nextStatus: the transition table (v0.0.2)', () => {
  const STATUSES: readonly ApplicationStatus[] = ['applied', 'in_progress', 'submitted', 'completed', 'declined', 'withdrawn'];
  const EDGES: Record<ApplicationAction, Partial<Record<ApplicationStatus, ApplicationStatus>>> = {
    accept: { applied: 'in_progress' },
    decline: { applied: 'declined' },
    withdraw: { applied: 'withdrawn' },
    submit: { in_progress: 'submitted' },
    review: { submitted: 'completed' },
    request_changes: { submitted: 'in_progress' },
    end: { in_progress: 'declined' },
    leave: { in_progress: 'withdrawn' },
  };
  // v0.0.1 rules stay word-for-word; the last three are new.
  const RULES: Record<ApplicationAction, string> = {
    accept: 'Only applications waiting for a decision can be accepted',
    decline: 'Only applications waiting for a decision can be declined',
    withdraw: 'Only applications waiting for a decision can be withdrawn',
    submit: 'Deliverables can only be submitted while the project is in progress',
    review: 'Only submitted work can be reviewed',
    request_changes: 'Changes can only be requested on submitted work',
    end: 'Only projects in progress can be ended',
    leave: 'You can only leave a project that is in progress',
  };
  const DESCRIPTIONS: Record<ApplicationStatus, string> = {
    applied: 'waiting for a decision',
    in_progress: 'in progress',
    submitted: 'submitted for review',
    completed: 'already completed',
    declined: 'declined',
    withdrawn: 'withdrawn',
  };
  const cases = (Object.keys(EDGES) as ApplicationAction[]).flatMap((action) =>
    STATUSES.map((status) => [action, status] as const),
  );

  it.each(cases)('%s from %s', (action, status) => {
    const target = EDGES[action][status];
    if (target) {
      expect(nextStatus(action, status)).toBe(target);
      return;
    }
    expect(() => nextStatus(action, status)).toThrow(
      expect.objectContaining({ status: 409, message: `${RULES[action]} (this application is ${DESCRIPTIONS[status]}).` }),
    );
  });
});
