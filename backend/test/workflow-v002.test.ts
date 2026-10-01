import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  type Actor,
  advanceTo,
  APPLICANT_KEYS,
  applyTo,
  createWorld,
  dateFromToday,
  MY_APPLICATION_KEYS,
  notificationsOf,
  post,
  signUpCompany,
  signUpStudent,
  submissionInput,
  UNKNOWN_ID,
  type World,
} from './fixtures.js';
import { createTestContext, resetDb } from './helpers.js';

/** v0.0.2 workflow: request changes, decline reasons, end engagement, leave, due dates and the event log. */

const ctx = createTestContext();

beforeEach(async () => {
  await resetDb(ctx.db);
});

afterAll(async () => {
  await ctx.db.end();
});

const CHANGE_NOTE = 'Please add the mobile breakpoints and a short test report.';
const resubmission = { linkUrl: 'https://github.com/amir/checkout-redesign-v2', notes: 'Added breakpoints.' };

interface Started extends World {
  readonly applicationId: string;
}

async function startedAt(stage: 'in_progress' | 'submitted'): Promise<Started> {
  const world = await createWorld(ctx.app);
  const application = await applyTo(world.student, world.project.id);
  await advanceTo(stage, world, application.id);
  return { ...world, applicationId: application.id };
}

const requestChanges = (actor: Actor, id: string, note: unknown = CHANGE_NOTE) =>
  post(actor, `/api/applications/${id}/request-changes`, { note } as Record<string, unknown>);

async function eventsOf(actor: Actor, id: string): Promise<Array<{ type: string; note: string; actorRole: string | null }>> {
  const res = await actor.agent.get(`/api/applications/${id}/events`);
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body.data;
}

async function dueDateOf(id: string): Promise<string | null> {
  const { rows } = await ctx.db.query<{ due: string | null }>(
    `SELECT to_char(due_date, 'YYYY-MM-DD') AS due FROM applications WHERE id = $1`,
    [id],
  );
  return rows[0]?.due ?? null;
}

describe('accept (v0.0.2 fields)', () => {
  it('sets acceptedAt and a due date of today + the project duration, and records one event', async () => {
    const { company, student, project } = await createWorld(ctx.app);
    const application = await applyTo(student, project.id);

    const res = await post(company, `/api/applications/${application.id}/accept`);

    expect(res.status).toBe(200);
    expect(res.body.data.applicant).toMatchObject({
      status: 'in_progress',
      source: 'marketplace',
      acceptedAt: expect.any(String),
      dueDate: dateFromToday(28),
      revisionCount: 0,
    });
    expect((await eventsOf(student, application.id)).map((event) => event.type)).toEqual(['applied', 'accepted']);
  });
});

describe('POST /api/applications/:id/request-changes', () => {
  it('sends submitted work back with the note, keeps the submission and notifies the student', async () => {
    const { company, student, project, applicationId } = await startedAt('submitted');

    const res = await requestChanges(company, applicationId, `  ${CHANGE_NOTE}  `);

    expect(res.status).toBe(200);
    const applicant = res.body.data.applicant;
    expect(Object.keys(applicant).sort()).toEqual(APPLICANT_KEYS);
    expect(applicant).toMatchObject({
      status: 'in_progress',
      revisionCount: 1,
      submission: expect.objectContaining(submissionInput),
      lastChangeRequest: { note: CHANGE_NOTE, requestedAt: expect.any(String) },
    });
    const [latest] = await notificationsOf(student);
    expect(latest).toMatchObject({
      message: `Stripe requested changes on ${project.title}`,
      link: '/my-projects?tab=active',
    });
    const mine = (await student.agent.get('/api/me/applications?tab=active')).body.data[0];
    expect(Object.keys(mine).sort()).toEqual(MY_APPLICATION_KEYS);
    expect(mine.lastChangeRequest).toEqual(applicant.lastChangeRequest);
    expect((await eventsOf(company, applicationId)).at(-1)).toMatchObject({
      type: 'changes_requested',
      note: CHANGE_NOTE,
      actorRole: 'company',
    });
  });

  it('moves the due date to at least today + 7 and never earlier', async () => {
    const late = await startedAt('submitted');
    await ctx.db.query('UPDATE applications SET due_date = $2 WHERE id = $1', [late.applicationId, dateFromToday(-3)]);
    expect((await requestChanges(late.company, late.applicationId)).body.data.applicant.dueDate).toBe(dateFromToday(7));

    await resetDb(ctx.db);
    const early = await startedAt('submitted');
    await ctx.db.query('UPDATE applications SET due_date = $2 WHERE id = $1', [early.applicationId, dateFromToday(20)]);
    await requestChanges(early.company, early.applicationId);
    expect(await dueDateOf(early.applicationId)).toBe(dateFromToday(20));
  });

  it('allows at most 2 rounds, then the work has to be reviewed', async () => {
    const { company, student, applicationId } = await startedAt('submitted');
    for (let round = 1; round <= 2; round += 1) {
      expect((await requestChanges(company, applicationId)).body.data.applicant.revisionCount).toBe(round);
      expect((await post(student, `/api/applications/${applicationId}/submission`, resubmission)).status).toBe(200);
    }

    const third = await requestChanges(company, applicationId);

    expect(third.status).toBe(409);
    expect(third.body.error.message).toBe('Revision limit reached (2 rounds), so please review the work');
    const review = await post(company, `/api/applications/${applicationId}/review`, { rating: 5, feedback: 'Great' });
    expect(review.body.data.applicant).toMatchObject({ status: 'completed', revisionCount: 2, lastChangeRequest: null });
    // Refused transitions write nothing: exactly one event per successful transition.
    expect((await eventsOf(student, applicationId)).map((event) => event.type)).toEqual([
      'applied',
      'accepted',
      'submitted',
      'changes_requested',
      'resubmitted',
      'changes_requested',
      'resubmitted',
      'reviewed',
    ]);
  });

  it('validates the note and requires the owning company and submitted work', async () => {
    const { company, student, applicationId } = await startedAt('submitted');
    for (const body of [{ note: 'too short' }, { note: ' '.repeat(12) }, { note: 'n'.repeat(2001) }, {}, { note: 42 }]) {
      const res = await post(company, `/api/applications/${applicationId}/request-changes`, body);
      expect(res.status).toBe(400);
      expect(res.body.error.details[0].field).toBe('note');
    }
    const other = await signUpCompany(ctx.app, 'Brex', 'Bob Brex');
    expect((await requestChanges(other, applicationId)).status).toBe(403);
    expect((await requestChanges(student, applicationId)).status).toBe(403);
    expect((await requestChanges(company, UNKNOWN_ID)).status).toBe(404);
    expect((await requestChanges(company, 'nope')).status).toBe(404);

    await requestChanges(company, applicationId);
    const again = await requestChanges(company, applicationId);
    expect(again.status).toBe(409);
    expect(again.body.error.message).toBe(
      'Changes can only be requested on submitted work (this application is in progress).',
    );
  });
});

describe('resubmission', () => {
  it('replaces the deliverables, records "resubmitted" and says so in the notification', async () => {
    const { company, student, project, applicationId } = await startedAt('submitted');
    await requestChanges(company, applicationId);

    const res = await post(student, `/api/applications/${applicationId}/submission`, resubmission);

    expect(res.status).toBe(200);
    expect(res.body.data.application).toMatchObject({
      status: 'submitted',
      revisionCount: 1,
      submission: expect.objectContaining(resubmission),
      lastChangeRequest: null,
    });
    const [latest] = await notificationsOf(company);
    expect(latest).toMatchObject({
      message: `Amir Zhanseitov resubmitted deliverables for ${project.title}`,
      link: `/company/projects/${project.id}`,
    });
    expect((await eventsOf(student, applicationId)).map((event) => event.type)).toEqual([
      'applied',
      'accepted',
      'submitted',
      'changes_requested',
      'resubmitted',
    ]);
    const { rows } = await ctx.db.query<{ n: number }>('SELECT count(*)::int AS n FROM submissions');
    expect(rows[0]?.n).toBe(1);
  });

  it('never replaces a submission while it waits for review', async () => {
    const { student, applicationId } = await startedAt('submitted');
    const res = await post(student, `/api/applications/${applicationId}/submission`, resubmission);
    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe(
      'Deliverables can only be submitted while the project is in progress (this application is submitted for review).',
    );
  });
});

describe('POST /api/applications/:id/decline (optional reason)', () => {
  it('stores a trimmed reason, records it on the event and points the student to the feedback', async () => {
    const { company, student, project } = await createWorld(ctx.app);
    const application = await applyTo(student, project.id);

    const res = await post(company, `/api/applications/${application.id}/decline`, { reason: '  Missing portfolio  ' });

    expect(res.status).toBe(200);
    expect(res.body.data.applicant).toMatchObject({ status: 'declined', decisionReason: 'Missing portfolio', acceptedAt: null });
    const [latest] = await notificationsOf(student);
    expect(latest).toMatchObject({
      message: `Stripe declined your application for ${project.title}, see their feedback`,
      link: '/my-projects?tab=all',
    });
    expect((await eventsOf(student, application.id)).at(-1)).toMatchObject({ type: 'declined', note: 'Missing portfolio' });
  });

  it('still works without a body or with a blank reason, and limits the reason to 500 characters', async () => {
    const { company, student, project } = await createWorld(ctx.app);
    const first = await applyTo(student, project.id);
    const tooLong = await post(company, `/api/applications/${first.id}/decline`, { reason: 'r'.repeat(501) });
    expect(tooLong.status).toBe(400);
    expect(tooLong.body.error.details[0].field).toBe('reason');

    const bare = await company.agent.post(`/api/applications/${first.id}/decline`).set('Origin', 'http://localhost:5173');
    expect(bare.status).toBe(200);
    expect(bare.body.data.applicant.decisionReason).toBe('');
    expect((await notificationsOf(student))[0]?.message).toBe(`Stripe declined your application for ${project.title}`);
  });
});

describe('POST /api/applications/:id/end', () => {
  const REASON = 'The scope changed and we paused the project.';

  it('ends work in progress with the reason; acceptedAt stays so the student sees "Ended"', async () => {
    const { company, student, project, applicationId } = await startedAt('in_progress');

    const res = await post(company, `/api/applications/${applicationId}/end`, { reason: REASON });

    expect(res.status).toBe(200);
    expect(res.body.data.applicant).toMatchObject({ status: 'declined', decisionReason: REASON, acceptedAt: expect.any(String) });
    expect((await notificationsOf(student))[0]).toMatchObject({
      message: `Stripe ended the engagement on ${project.title}`,
      link: '/my-projects?tab=all',
    });
    expect((await eventsOf(student, applicationId)).at(-1)).toMatchObject({ type: 'engagement_ended', note: REASON });
  });

  it('requires a reason of 10–500 characters, the owning company and work in progress', async () => {
    const { company, student, applicationId } = await startedAt('submitted');
    for (const body of [{}, { reason: 'Too short' }, { reason: 'r'.repeat(501) }]) {
      const res = await post(company, `/api/applications/${applicationId}/end`, body);
      expect(res.status).toBe(400);
      expect(res.body.error.details[0].field).toBe('reason');
    }
    expect((await post(student, `/api/applications/${applicationId}/end`, { reason: REASON })).status).toBe(403);
    const submitted = await post(company, `/api/applications/${applicationId}/end`, { reason: REASON });
    expect(submitted.status).toBe(409);
    expect(submitted.body.error.message).toBe('Only projects in progress can be ended (this application is submitted for review).');
  });
});

describe('POST /api/applications/:id/leave', () => {
  it('lets the student leave work in progress, notifies the owner and keeps the row in "all" as Left', async () => {
    const { company, student, project, applicationId } = await startedAt('in_progress');

    const res = await post(student, `/api/applications/${applicationId}/leave`, { reason: '  Exams came up  ' });

    expect(res.status).toBe(200);
    expect(res.body.data.application).toMatchObject({ status: 'withdrawn', acceptedAt: expect.any(String), decisionReason: '' });
    expect((await notificationsOf(company))[0]).toMatchObject({
      message: `Amir Zhanseitov left ${project.title}`,
      link: `/company/projects/${project.id}`,
    });
    expect((await eventsOf(company, applicationId)).at(-1)).toMatchObject({ type: 'left', note: 'Exams came up', actorRole: 'student' });
    const all = (await student.agent.get('/api/me/applications?tab=all')).body.data;
    expect(all.map((row: { id: string; status: string }) => [row.id, row.status])).toEqual([[applicationId, 'withdrawn']]);
    expect((await student.agent.get('/api/me/applications?tab=active')).body.data).toEqual([]);
    const applicants = (await company.agent.get(`/api/company/projects/${project.id}`)).body.data.applicants;
    expect(applicants.map((row: { id: string; status: string }) => [row.id, row.status])).toEqual([[applicationId, 'withdrawn']]);
  });

  it('works without a reason, limits it to 500 characters and needs the owner student', async () => {
    const { company, student, applicationId } = await startedAt('in_progress');
    const tooLong = await post(student, `/api/applications/${applicationId}/leave`, { reason: 'r'.repeat(501) });
    expect(tooLong.status).toBe(400);
    expect(tooLong.body.error.details[0].field).toBe('reason');
    expect((await post(company, `/api/applications/${applicationId}/leave`)).status).toBe(403);
    expect((await post(await signUpStudent(ctx.app, 'Eve'), `/api/applications/${applicationId}/leave`)).status).toBe(403);
    expect((await post(student, `/api/applications/${UNKNOWN_ID}/leave`)).status).toBe(404);

    const bare = await student.agent.post(`/api/applications/${applicationId}/leave`).set('Origin', 'http://localhost:5173');

    expect(bare.status).toBe(200);
    expect((await eventsOf(student, applicationId)).at(-1)).toMatchObject({ type: 'left', note: '' });
  });

  it.each([
    ['applied', 'waiting for a decision'],
    ['submitted', 'submitted for review'],
  ] as const)('refuses to leave a %s application', async (stage, description) => {
    const world = await createWorld(ctx.app);
    const application = await applyTo(world.student, world.project.id);
    if (stage === 'submitted') await advanceTo('submitted', world, application.id);
    const res = await post(world.student, `/api/applications/${application.id}/leave`);
    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe(`You can only leave a project that is in progress (this application is ${description}).`);
  });

  it('resets every workflow field when the student applies again after leaving', async () => {
    const { company, student, project, applicationId } = await startedAt('submitted');
    await requestChanges(company, applicationId);
    await post(student, `/api/applications/${applicationId}/leave`);

    const again = await applyTo(student, project.id, 'Back again');

    expect(again).toMatchObject({
      id: applicationId,
      status: 'applied',
      source: 'marketplace',
      acceptedAt: null,
      dueDate: null,
      revisionCount: 0,
      decisionReason: '',
      lastChangeRequest: null,
      submission: null,
    });
  });
});

describe('GET /api/applications/:id/events', () => {
  it('lists one event per transition, oldest first, with the actor role', async () => {
    const { company, student, applicationId } = await startedAt('submitted');
    await requestChanges(company, applicationId);
    await post(student, `/api/applications/${applicationId}/submission`, resubmission);
    await post(company, `/api/applications/${applicationId}/review`, { rating: 4.5, feedback: 'Solid work' });

    const events = await eventsOf(student, applicationId);

    expect(events.map((event) => [event.type, event.actorRole])).toEqual([
      ['applied', 'student'],
      ['accepted', 'company'],
      ['submitted', 'student'],
      ['changes_requested', 'company'],
      ['resubmitted', 'student'],
      ['reviewed', 'company'],
    ]);
    expect(Object.keys(events[0] ?? {}).sort()).toEqual(['actorRole', 'createdAt', 'id', 'note', 'type']);
    expect(await eventsOf(company, applicationId)).toEqual(events);
  });

  it('records withdraw and apply-again on the same timeline', async () => {
    const { student, project } = await createWorld(ctx.app);
    const application = await applyTo(student, project.id);
    await post(student, `/api/applications/${application.id}/withdraw`);
    await applyTo(student, project.id);
    expect((await eventsOf(student, application.id)).map((event) => event.type)).toEqual(['applied', 'withdrawn', 'applied']);
  });

  it('is only visible to the two participants', async () => {
    const { student, project } = await createWorld(ctx.app);
    const application = await applyTo(student, project.id);
    const path = `/api/applications/${application.id}/events`;
    expect((await (await signUpStudent(ctx.app, 'Eve')).agent.get(path)).status).toBe(403);
    expect((await (await signUpCompany(ctx.app, 'Brex', 'Bob')).agent.get(path)).status).toBe(403);
    expect((await request(ctx.app).get(path)).status).toBe(401);
    expect((await student.agent.get(`/api/applications/${UNKNOWN_ID}/events`)).status).toBe(404);
    expect((await student.agent.get('/api/applications/nope/events')).status).toBe(404);
  });
});
