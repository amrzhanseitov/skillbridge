import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { withTransaction } from '../src/db/pool.js';
import { dueDateFor, todayIsoDate } from '../src/lib/dates.js';
import { createApplicationRepository } from '../src/modules/applications/application-repository.js';
import { ALREADY_APPLIED, createOrReactivate } from '../src/modules/applications/application-service.js';
import { listEvents, recordEvent, recordEvents } from '../src/modules/shared/events.js';
import { type Actor, advanceTo, applyTo, createWorld, post, postProject, signUpStudent, type World } from './fixtures.js';
import { createTestContext, resetDb } from './helpers.js';

const ctx = createTestContext();
const apps = createApplicationRepository(ctx.db);

beforeEach(async () => {
  await resetDb(ctx.db);
});

afterAll(async () => {
  await ctx.db.end();
});

async function worldWithApplication(): Promise<World & { applicationId: string }> {
  const world = await createWorld(ctx.app);
  const application = await applyTo(world.student, world.project.id);
  return { ...world, applicationId: application.id };
}

describe('ApplicationState and ApplyTarget (v0.0.2 fields)', () => {
  it('start out as a fresh marketplace application', async () => {
    const { project, applicationId } = await worldWithApplication();
    expect(await apps.findApplyTarget(project.id)).toMatchObject({ id: project.id, durationWeeks: 4 });
    expect(await apps.findState(applicationId, { lock: false })).toMatchObject({
      status: 'applied',
      durationWeeks: 4,
      revisionCount: 0,
      dueDate: null,
      source: 'marketplace',
      acceptedAt: null,
      reviewedAt: null,
    });
  });

  it('expose when the work was reviewed', async () => {
    const { company, student, applicationId } = await worldWithApplication();
    await advanceTo('completed', { company, student }, applicationId);
    const state = await apps.findState(applicationId, { lock: false });
    expect(state?.reviewedAt).toEqual(expect.any(String));
    expect(Date.parse(state?.reviewedAt ?? '')).toBeLessThanOrEqual(Date.now());
  });
});

describe('markStarted', () => {
  it('starts the work with its source, accepted_at and due date, visible on both read models', async () => {
    const { applicationId } = await worldWithApplication();
    const dueDate = dueDateFor(todayIsoDate(), 4);

    await apps.markStarted(applicationId, { source: 'invitation', dueDate });

    const state = await apps.findState(applicationId, { lock: false });
    expect(state).toMatchObject({ status: 'in_progress', source: 'invitation', dueDate, acceptedAt: expect.any(String) });
    const mine = await apps.findMine(applicationId);
    expect(mine).toMatchObject({
      status: 'in_progress',
      source: 'invitation',
      dueDate,
      acceptedAt: state?.acceptedAt,
      revisionCount: 0,
      decisionReason: '',
      lastChangeRequest: null,
    });
    expect(await apps.findApplicant(applicationId)).toMatchObject({ source: 'invitation', dueDate });
  });
});

describe('declineAllApplied', () => {
  it('declines only the applied applications of that project, with the reason, oldest first', async () => {
    const { company, student, project, applicationId } = await worldWithApplication();
    const others = await Promise.all(['Bea Brown', 'Cy Clark', 'Di Dunn'].map((name) => signUpStudent(ctx.app, name)));
    const started = await applyTo(others[0] as Actor, project.id);
    const second = await applyTo(others[1] as Actor, project.id);
    const third = await applyTo(others[2] as Actor, project.id);
    await advanceTo('in_progress', { company, student: others[0] as Actor }, started?.id ?? '');
    const elsewhere = await postProject(company, { title: 'Another open listing' });
    const untouched = await applyTo(student, elsewhere.id);

    const declined = await apps.declineAllApplied(project.id, 'The company closed this listing');

    expect(declined.map((state) => state.id)).toEqual([applicationId, second?.id, third?.id]);
    expect(declined.every((state) => state.status === 'declined')).toBe(true);
    expect(declined[0]).toMatchObject({ studentId: student.user.id, projectTitle: project.title, companyName: 'Stripe' });
    expect(await apps.findApplicant(applicationId)).toMatchObject({
      status: 'declined',
      decisionReason: 'The company closed this listing',
    });
    expect((await apps.findState(started?.id ?? '', { lock: false }))?.status).toBe('in_progress');
    expect((await apps.findState(untouched.id, { lock: false }))?.status).toBe('applied');
    expect(await apps.declineAllApplied(project.id, 'Again')).toEqual([]);
  });
});

describe('createOrReactivate', () => {
  it('refuses a second live application with the exported ALREADY_APPLIED message', async () => {
    const { project, student } = await worldWithApplication();
    await expect(
      withTransaction(ctx.db, (client) =>
        createOrReactivate(createApplicationRepository(client), project.id, student.user.id, 'Again'),
      ),
    ).rejects.toMatchObject({ status: 409, message: ALREADY_APPLIED });
    expect(ALREADY_APPLIED).toBe('You have already applied to this project');
  });

  it('resets every v0.0.2 workflow field when a withdrawn application is reactivated', async () => {
    const { project, student, applicationId } = await worldWithApplication();
    await apps.markStarted(applicationId, { source: 'invitation', dueDate: dueDateFor(todayIsoDate(), 2) });
    await ctx.db.query(
      `UPDATE applications SET status = 'withdrawn', revision_count = 1, decision_reason = 'Old reason' WHERE id = $1`,
      [applicationId],
    );

    const id = await withTransaction(ctx.db, (client) =>
      createOrReactivate(createApplicationRepository(client), project.id, student.user.id, 'Fresh start'),
    );

    expect(id).toBe(applicationId);
    expect(await apps.findMine(applicationId)).toMatchObject({
      status: 'applied',
      motivation: 'Fresh start',
      source: 'marketplace',
      acceptedAt: null,
      dueDate: null,
      revisionCount: 0,
      decisionReason: '',
    });
  });

  it('keeps the plain withdraw → apply-again flow working through the API', async () => {
    const { project, student, applicationId } = await worldWithApplication();
    await post(student, `/api/applications/${applicationId}/withdraw`);
    const again = await applyTo(student, project.id, 'Second try');
    expect(again).toMatchObject({ id: applicationId, status: 'applied', source: 'marketplace', acceptedAt: null });
  });
});

describe('events', () => {
  it('records events and lists them oldest first, also within one transaction', async () => {
    // Applying through the API already recorded the 'applied' event.
    const { company, student, applicationId } = await worldWithApplication();
    await withTransaction(ctx.db, async (client) => {
      await recordEvent(client, { applicationId, actorId: company.user.id, actorRole: 'company', type: 'accepted' });
      await recordEvents(client, [
        { applicationId, actorId: student.user.id, actorRole: 'student', type: 'submitted' },
        { applicationId, actorId: company.user.id, actorRole: 'company', type: 'changes_requested', note: 'Add tests' },
      ]);
    });
    await recordEvent(ctx.db, { applicationId, actorId: null, actorRole: null, type: 'reviewed' });

    const events = await listEvents(ctx.db, applicationId);
    expect(events.map((event) => [event.type, event.actorRole, event.note])).toEqual([
      ['applied', 'student', ''],
      ['accepted', 'company', ''],
      ['submitted', 'student', ''],
      ['changes_requested', 'company', 'Add tests'],
      ['reviewed', null, ''],
    ]);
    expect(Object.keys(events[0] ?? {}).sort()).toEqual(['actorRole', 'createdAt', 'id', 'note', 'type']);
  });

  it('ignores an empty batch', async () => {
    await expect(recordEvents(ctx.db, [])).resolves.toBeUndefined();
  });
});
