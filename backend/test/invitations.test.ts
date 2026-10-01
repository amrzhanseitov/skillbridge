import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { addDays, todayIsoDate } from '../src/lib/dates.js';
import type { AuthUser } from '../src/modules/auth/types.js';
import { quotaLimits } from '../src/modules/invitations/invitation-rules.js';
import { createInvitationService } from '../src/modules/invitations/invitation-service.js';
import { discoverableBy } from '../src/modules/shared/privacy.js';
import {
  type Actor,
  applyTo,
  blockCompany,
  companyOf,
  createWorld,
  dateFromToday,
  insertInvitation,
  insertProject,
  type Json,
  makeDiscoverable,
  notificationsOf,
  post,
  setPrivacy,
  signUpCompany,
  signUpStudent,
  UNKNOWN_ID,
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

const MESSAGE = 'Hi Amir, your checkout audit was great. Join us? SECRET-BODY-42';
const TODAY = todayIsoDate();

const invite = (company: Actor, projectId: string, studentId: string, message = MESSAGE) =>
  post(company, `/api/company/projects/${projectId}/invitations`, { studentId, message });

async function invited(world: World): Promise<Json & { id: string }> {
  await makeDiscoverable(ctx.db, world.student.user.id);
  const res = await invite(world.company, world.project.id, world.student.user.id);
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body.data.invitation;
}

async function myInvitations(student: Actor, status = 'all'): Promise<Array<Json & { id: string; status: string }>> {
  const res = await student.agent.get(`/api/me/invitations?status=${status}`);
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body.data;
}

async function companyList(company: Actor, query = '') {
  const res = await company.agent.get(`/api/company/invitations${query}`);
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body.data as { items: Array<Json & { id: string; status: string }>; quota: Json; unavailableProjects: Json[] };
}

/** Students written straight to the database (and opted in), for quota tests that need many of them. */
async function bulkStudents(count: number): Promise<string[]> {
  const { rows } = await ctx.db.query<{ id: string }>(
    `INSERT INTO users (email, password_hash, full_name, role)
     SELECT 'bulk-' || g || '-' || gen_random_uuid() || '@example.com', 'x', 'Bulk Student ' || g, 'student'
     FROM generate_series(1, $1) g RETURNING id`,
    [count],
  );
  for (const row of rows) await makeDiscoverable(ctx.db, row.id);
  return rows.map((row) => row.id);
}

function expectError(res: { status: number; body: { error?: { message?: string } } }, status: number, message?: string) {
  expect(res.status, JSON.stringify(res.body)).toBe(status);
  if (message) expect(res.body.error?.message).toBe(message);
}

describe('invitation rules (pure)', () => {
  it('gives unverified companies 5 pending and 20 a day, verified ones 30 and no daily cap', () => {
    expect(quotaLimits(false)).toEqual({ limit: 5, dailyLimit: 20 });
    expect(quotaLimits(true)).toEqual({ limit: 30, dailyLimit: null });
  });
});

describe('POST /api/company/projects/:id/invitations', () => {
  it('invites a discoverable student and notifies them without the message body', async () => {
    const world = await createWorld(ctx.app);
    const invitation = await invited(world);
    expect(Object.keys(invitation).sort()).toEqual(
      ['applicationId', 'createdAt', 'declineReason', 'expiresOn', 'id', 'message', 'project', 'respondedAt', 'status', 'student'].sort(),
    );
    expect(invitation).toMatchObject({
      status: 'pending',
      message: MESSAGE,
      expiresOn: addDays(TODAY, 14),
      declineReason: null,
      applicationId: null,
      project: { id: world.project.id, title: world.project.title },
      student: { id: world.student.user.id, fullName: 'Amir Zhanseitov' },
    });
    expect(JSON.stringify(invitation)).not.toContain('@example.com');
    const [notice] = await notificationsOf(world.student);
    expect(notice).toMatchObject({ message: `Stripe invited you to ${world.project.title}`, link: '/my-projects?tab=invitations' });
    const stored = await ctx.db.query('SELECT kind, ref_id FROM notifications WHERE user_id = $1', [world.student.user.id]);
    expect(stored.rows).toEqual([{ kind: 'invitation', ref_id: invitation.id }]);
  });

  it('guards the route: anonymous 401, students 403, bad input 400', async () => {
    const world = await createWorld(ctx.app);
    const path = `/api/company/projects/${world.project.id}/invitations`;
    expect((await request(ctx.app).post(path).set('Origin', 'http://localhost:5173').send({})).status).toBe(401);
    expect((await post(world.student, path, { studentId: world.student.user.id, message: '' })).status).toBe(403);
    expectError(await post(world.company, path, { message: 'hi' }), 400);
    expectError(await post(world.company, path, { studentId: 'nope', message: 'hi' }), 400);
    expectError(await invite(world.company, world.project.id, world.student.user.id, 'x'.repeat(1001)), 400);
  });

  it('check 1: the project must belong to the caller (404 Project not found)', async () => {
    const world = await createWorld(ctx.app);
    await makeDiscoverable(ctx.db, world.student.user.id);
    const other = await signUpCompany(ctx.app, 'Brex', 'Pat Doe');
    expectError(await invite(other, world.project.id, world.student.user.id), 404, 'Project not found');
    expectError(await invite(world.company, UNKNOWN_ID, world.student.user.id), 404, 'Project not found');
    expectError(await invite(world.company, 'not-a-uuid', world.student.user.id), 404, 'Project not found');
  });

  it("check 2: an ownerless company can't invite (409)", async () => {
    const world = await createWorld(ctx.app);
    await makeDiscoverable(ctx.db, world.student.user.id);
    const companyId = companyOf(world.company);
    await ctx.db.query('UPDATE companies SET owner_id = NULL WHERE id = $1', [companyId]);
    const caller: AuthUser = {
      id: world.company.user.id,
      email: 'sarah@example.com',
      fullName: 'Sarah Chen',
      role: 'company',
      avatarUrl: null,
      company: { id: companyId, name: 'Stripe' },
    };
    const service = createInvitationService(ctx.db);
    await expect(
      service.invite(caller, world.project.id, { studentId: world.student.user.id, message: '' }),
    ).rejects.toMatchObject({ status: 409, message: "This company can't take new people yet" });
  });

  it('check 3: closed or past-deadline projects are refused with the Apply messages', async () => {
    const world = await createWorld(ctx.app);
    await makeDiscoverable(ctx.db, world.student.user.id);
    const companyId = companyOf(world.company);
    const closed = await insertProject(ctx.db, { companyId, title: 'Closed', status: 'closed' });
    const late = await insertProject(ctx.db, { companyId, title: 'Late', deadline: dateFromToday(-1) });
    expectError(await invite(world.company, closed, world.student.user.id), 409, 'This project is closed and no longer accepts applications');
    expectError(await invite(world.company, late, world.student.user.id), 409, 'The application deadline for this project has passed');
  });

  it('check 4: only reachable students (discoverable or related, never blocked) can be invited', async () => {
    const world = await createWorld(ctx.app);
    const { id: studentId } = world.student.user;
    expectError(await invite(world.company, world.project.id, studentId), 404, 'Student not found');
    expectError(await invite(world.company, world.project.id, world.company.user.id), 404, 'Student not found');
    expectError(await invite(world.company, world.project.id, UNKNOWN_ID), 404, 'Student not found');

    await makeDiscoverable(ctx.db, studentId);
    await blockCompany(ctx.db, studentId, companyOf(world.company));
    expectError(await invite(world.company, world.project.id, studentId), 404, 'Student not found');

    const related = await signUpStudent(ctx.app, 'Madina Karimova');
    await setPrivacy(ctx.db, related.user.id, { profileVisibility: 'private' });
    const second = await insertProject(ctx.db, { companyId: companyOf(world.company), title: 'Second project' });
    await applyTo(related, second);
    expect((await invite(world.company, world.project.id, related.user.id)).status).toBe(201);
  });

  it('check 5: a student who applied is reviewed instead (a withdrawn application does not count)', async () => {
    const world = await createWorld(ctx.app);
    await makeDiscoverable(ctx.db, world.student.user.id);
    const application = await applyTo(world.student, world.project.id);
    expectError(
      await invite(world.company, world.project.id, world.student.user.id),
      409,
      'This student already applied, so review their application instead',
    );
    expect((await post(world.student, `/api/applications/${application.id}/withdraw`)).status).toBe(200);
    expect((await invite(world.company, world.project.id, world.student.user.id)).status).toBe(201);
  });

  it('check 6: pending, declined and accepted invitations block a new one', async () => {
    const world = await createWorld(ctx.app);
    const first = await invited(world);
    const again = () => invite(world.company, world.project.id, world.student.user.id);
    expectError(await again(), 409, 'You already invited this student to this project');
    await ctx.db.query(`UPDATE project_invitations SET status = 'declined', decline_reason = 'busy' WHERE id = $1`, [first.id]);
    expectError(await again(), 409, 'This student declined this invitation');
    await ctx.db.query(`UPDATE project_invitations SET status = 'accepted', decline_reason = NULL WHERE id = $1`, [first.id]);
    expectError(await again(), 409, 'This student already accepted an invitation to this project');
  });

  it('reopens a cancelled invitation once, then refuses', async () => {
    const world = await createWorld(ctx.app);
    const first = await invited(world);
    expect((await post(world.company, `/api/company/invitations/${first.id}/cancel`)).status).toBe(200);
    const reopened = await invite(world.company, world.project.id, world.student.user.id, 'Second try');
    expect(reopened.status).toBe(201);
    expect(reopened.body.data.invitation).toMatchObject({ id: first.id, status: 'pending', message: 'Second try', respondedAt: null });
    const row = await ctx.db.query('SELECT reopen_count FROM project_invitations WHERE id = $1', [first.id]);
    expect(row.rows[0]).toEqual({ reopen_count: 1 });

    expect((await post(world.company, `/api/company/invitations/${first.id}/cancel`)).status).toBe(200);
    expectError(
      await invite(world.company, world.project.id, world.student.user.id),
      409,
      'You can re-invite a student to the same project only once',
    );
  });

  it('reopens an expired invitation with a fresh 14-day expiry', async () => {
    const world = await createWorld(ctx.app);
    await makeDiscoverable(ctx.db, world.student.user.id);
    const id = await insertInvitation(ctx.db, { projectId: world.project.id, studentId: world.student.user.id, sentDaysAgo: 15 });
    const res = await invite(world.company, world.project.id, world.student.user.id);
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    expect(res.body.data.invitation).toMatchObject({ id, status: 'pending', expiresOn: addDays(TODAY, 14) });
  });

  it('never notifies the same student about the same project twice within 7 days', async () => {
    const world = await createWorld(ctx.app);
    const first = await invited(world);
    await post(world.company, `/api/company/invitations/${first.id}/cancel`);
    expect((await invite(world.company, world.project.id, world.student.user.id)).status).toBe(201);
    expect(await notificationsOf(world.student)).toHaveLength(1);

    const other = await createWorld(ctx.app);
    const second = await invited(other);
    await post(other.company, `/api/company/invitations/${second.id}/cancel`);
    await ctx.db.query(`UPDATE notifications SET created_at = now() - interval '8 days' WHERE user_id = $1`, [other.student.user.id]);
    expect((await invite(other.company, other.project.id, other.student.user.id)).status).toBe(201);
    const notices = await notificationsOf(other.student);
    expect(notices).toHaveLength(1);
    expect(Date.now() - new Date(String((notices[0] as Json).createdAt)).getTime()).toBeLessThan(60_000);
  });

  it('check 7: an unverified company keeps fewer than 5 pending invitations (409, expired ones free a slot)', async () => {
    const world = await createWorld(ctx.app);
    const students = await bulkStudents(6);
    for (const studentId of students.slice(0, 5)) {
      expect((await invite(world.company, world.project.id, studentId)).status).toBe(201);
    }
    expectError(
      await invite(world.company, world.project.id, students[5] ?? ''),
      409,
      'You have 5 pending invitations. Wait for replies or cancel one',
    );
    await ctx.db.query('UPDATE project_invitations SET expires_on = $1 WHERE student_id = $2', [addDays(TODAY, -1), students[0]]);
    expect((await invite(world.company, world.project.id, students[5] ?? '')).status).toBe(201);
    expect((await companyList(world.company)).quota).toEqual({ pending: 5, limit: 5, sentLast24h: 6, dailyLimit: 20 });
  });

  it('check 7: an unverified company sends at most 20 a day; verified companies have 30 and no daily cap', async () => {
    const world = await createWorld(ctx.app);
    const students = await bulkStudents(21);
    for (const studentId of students.slice(0, 20)) {
      await insertInvitation(ctx.db, { projectId: world.project.id, studentId, status: 'cancelled' });
    }
    expectError(
      await invite(world.company, world.project.id, students[20] ?? ''),
      409,
      'Unverified companies can send up to 20 invitations a day. Try again tomorrow',
    );
    await ctx.db.query('UPDATE companies SET is_verified = true WHERE id = $1', [companyOf(world.company)]);
    expect((await invite(world.company, world.project.id, students[20] ?? '')).status).toBe(201);
    expect((await companyList(world.company)).quota).toEqual({ pending: 1, limit: 30, sentLast24h: 21, dailyLimit: null });
  });

  it('two concurrent invites of the same pair give one success and one 409', async () => {
    const world = await createWorld(ctx.app);
    await makeDiscoverable(ctx.db, world.student.user.id);
    const results = await Promise.all([1, 2].map(() => invite(world.company, world.project.id, world.student.user.id)));
    expect(results.map((res) => res.status).sort()).toEqual([201, 409]);
  });
});

describe('GET /api/company/invitations', () => {
  it('lists newest first with filters, the derived status and the quota', async () => {
    const world = await createWorld(ctx.app);
    const companyId = companyOf(world.company);
    const [a, b] = await bulkStudents(2);
    const second = await insertProject(ctx.db, { companyId, title: 'Second project' });
    const old = await insertInvitation(ctx.db, { projectId: world.project.id, studentId: a ?? '', sentDaysAgo: 20 });
    const fresh = await insertInvitation(ctx.db, { projectId: second, studentId: b ?? '', sentDaysAgo: 1 });

    const all = await companyList(world.company);
    expect(all.items.map((item) => [item.id, item.status])).toEqual([[fresh, 'pending'], [old, 'expired']]);
    expect(all.quota).toEqual({ pending: 1, limit: 5, sentLast24h: 0, dailyLimit: 20 });
    expect(all.unavailableProjects).toEqual([]);
    expect((await companyList(world.company, `?projectId=${second}`)).items.map((item) => item.id)).toEqual([fresh]);
    expect((await companyList(world.company, `?status=expired`)).items.map((item) => item.id)).toEqual([old]);
    expect((await companyList(world.company, `?studentId=${a}`)).items.map((item) => item.id)).toEqual([old]);
    expectError(await world.company.agent.get('/api/company/invitations?studentId=nope'), 400);
    expectError(await world.company.agent.get('/api/company/invitations?status=gone'), 400);
    expectError(await world.student.agent.get('/api/company/invitations'), 403);
    const others = await signUpCompany(ctx.app, 'Brex', 'Pat Doe');
    expect((await companyList(others)).items).toEqual([]);
  });

  it('derives expired from the stored expiry, the deadline and a closed listing', async () => {
    const world = await createWorld(ctx.app);
    const companyId = companyOf(world.company);
    const [a, b, c] = await bulkStudents(3);
    const closed = await insertProject(ctx.db, { companyId, title: 'Closed', status: 'closed' });
    const late = await insertProject(ctx.db, { companyId, title: 'Late', deadline: dateFromToday(-1) });
    const lastDay = await insertInvitation(ctx.db, { projectId: world.project.id, studentId: a ?? '', expiresOn: TODAY });
    const onClosed = await insertInvitation(ctx.db, { projectId: closed, studentId: b ?? '' });
    const onLate = await insertInvitation(ctx.db, { projectId: late, studentId: c ?? '' });
    const byId = Object.fromEntries((await companyList(world.company)).items.map((item) => [item.id, item.status]));
    expect(byId).toEqual({ [lastDay]: 'pending', [onClosed]: 'expired', [onLate]: 'expired' });
  });

  it('returns unavailableProjects for a student, first matching reason wins', async () => {
    const world = await createWorld(ctx.app);
    const companyId = companyOf(world.company);
    const studentId = world.student.user.id;
    const project = (title: string) => insertProject(ctx.db, { companyId, title });
    const [invitedTo, declinedTo, limitTo, freeTo] = await Promise.all(['A', 'B', 'C', 'D'].map(project));
    await applyTo(world.student, world.project.id);
    await insertInvitation(ctx.db, { projectId: invitedTo ?? '', studentId });
    await insertInvitation(ctx.db, { projectId: declinedTo ?? '', studentId, status: 'declined', declineReason: 'busy' });
    await insertInvitation(ctx.db, { projectId: limitTo ?? '', studentId, status: 'cancelled', reopenCount: 1 });
    await insertInvitation(ctx.db, { projectId: freeTo ?? '', studentId, status: 'cancelled' });

    const { unavailableProjects } = await companyList(world.company, `?studentId=${studentId}`);
    const byProject = Object.fromEntries(unavailableProjects.map((entry) => [entry.projectId, entry.reason]));
    expect(byProject).toEqual({
      [world.project.id]: 'already_applied',
      [invitedTo ?? '']: 'already_invited',
      [declinedTo ?? '']: 'declined',
      [limitTo ?? '']: 'reinvite_limit',
    });
  });
});

describe('POST /api/company/invitations/:id/cancel', () => {
  it('cancels only own pending invitations; the student reads it as cancelled without a notification', async () => {
    const world = await createWorld(ctx.app);
    const invitation = await invited(world);
    const other = await signUpCompany(ctx.app, 'Brex', 'Pat Doe');
    expectError(await post(other, `/api/company/invitations/${invitation.id}/cancel`), 404, 'Invitation not found');
    expectError(await post(world.company, '/api/company/invitations/nope/cancel'), 404, 'Invitation not found');
    expectError(await post(world.student, `/api/company/invitations/${invitation.id}/cancel`), 403);

    const res = await post(world.company, `/api/company/invitations/${invitation.id}/cancel`);
    expect(res.status).toBe(200);
    expect(res.body.data.invitation).toMatchObject({ id: invitation.id, status: 'cancelled' });
    expect(res.body.data.invitation.respondedAt).toEqual(expect.any(String));
    expectError(await post(world.company, `/api/company/invitations/${invitation.id}/cancel`), 409, 'Only pending invitations can be cancelled');
    expect((await myInvitations(world.student)).map((item) => item.status)).toEqual(['cancelled']);
    expect(await notificationsOf(world.student)).toHaveLength(1);
  });
});

describe('GET /api/me/invitations', () => {
  it('lists pending first, then the rest by response time, with the project, sender and match', async () => {
    const world = await createWorld(ctx.app);
    const companyId = companyOf(world.company);
    const studentId = world.student.user.id;
    await ctx.db.query(`INSERT INTO student_profiles (user_id, skills) VALUES ($1, '{Figma}')
                        ON CONFLICT (user_id) DO UPDATE SET skills = '{Figma}'`, [studentId]);
    const project = (title: string, deadline = dateFromToday(30)) => insertProject(ctx.db, { companyId, title, deadline, skills: ['Figma', 'SQL'] });
    const soon = await project('Soon', dateFromToday(5));
    const declined = await project('Declined');
    const expired = await project('Expired');
    const pending = await insertInvitation(ctx.db, { projectId: world.project.id, studentId, invitedBy: world.company.user.id, sentDaysAgo: 2 });
    const newest = await insertInvitation(ctx.db, { projectId: soon, studentId, sentDaysAgo: 1 });
    const done = await insertInvitation(ctx.db, { projectId: declined, studentId, status: 'declined', sentDaysAgo: 3 });
    const gone = await insertInvitation(ctx.db, { projectId: expired, studentId, sentDaysAgo: 16 });

    const all = await myInvitations(world.student);
    expect(all.map((item) => item.id)).toEqual([newest, pending, done, gone]);
    expect(all.map((item) => item.status)).toEqual(['pending', 'pending', 'declined', 'expired']);
    expect(all[0]).toMatchObject({
      expiresOn: dateFromToday(5),
      invitedBy: null,
      applicationId: null,
      project: { id: soon, title: 'Soon', deliverables: ['A working deliverable'], company: { name: 'Stripe', isVerified: false } },
      match: { score: 20, label: 'partial' },
    });
    expect(all[1]).toMatchObject({ invitedBy: { fullName: 'Sarah Chen', avatarUrl: null }, expiresOn: dateFromToday(12) });
    expect((await myInvitations(world.student, 'pending')).map((item) => item.id)).toEqual([newest, pending]);
    expectError(await world.student.agent.get('/api/me/invitations?status=open'), 400);
    expectError(await world.company.agent.get('/api/me/invitations'), 403);
  });
});

describe('POST /api/invitations/:id/accept', () => {
  it('starts the work at once: in_progress, source invitation, due date, event, owner notified', async () => {
    const world = await createWorld(ctx.app);
    const invitation = await invited(world);
    const res = await post(world.student, `/api/invitations/${invitation.id}/accept`, { motivation: 'Count me in!' });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const application = res.body.data.application;
    expect(application).toMatchObject({ status: 'in_progress', source: 'invitation', motivation: 'Count me in!', dueDate: addDays(TODAY, 28) });
    expect(application.acceptedAt).toEqual(expect.any(String));

    const events = await ctx.db.query('SELECT type, actor_role FROM application_events WHERE application_id = $1', [application.id]);
    expect(events.rows).toEqual([{ type: 'invitation_accepted', actor_role: 'student' }]);
    const [mine] = await myInvitations(world.student);
    expect(mine).toMatchObject({ id: invitation.id, status: 'accepted', applicationId: application.id });
    const [notice] = await notificationsOf(world.company);
    expect(notice).toMatchObject({
      message: `Amir Zhanseitov accepted your invitation to ${world.project.title}`,
      link: `/company/projects/${world.project.id}`,
    });
    const all = [...(await notificationsOf(world.company)), ...(await notificationsOf(world.student))];
    expect(JSON.stringify(all)).not.toContain('SECRET-BODY-42');
    expectError(await post(world.student, `/api/invitations/${invitation.id}/accept`), 409, 'This invitation is no longer open');
  });

  it('reactivates a withdrawn application instead of creating a second one', async () => {
    const world = await createWorld(ctx.app);
    await makeDiscoverable(ctx.db, world.student.user.id);
    const earlier = await applyTo(world.student, world.project.id);
    await post(world.student, `/api/applications/${earlier.id}/withdraw`);
    const invitation = (await invite(world.company, world.project.id, world.student.user.id)).body.data.invitation;
    const res = await post(world.student, `/api/invitations/${invitation.id}/accept`);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.data.application).toMatchObject({ id: earlier.id, status: 'in_progress', source: 'invitation', motivation: '' });
  });

  it('refuses expired, cancelled, foreign and ownerless invitations', async () => {
    const world = await createWorld(ctx.app);
    const studentId = world.student.user.id;
    const expired = await insertInvitation(ctx.db, { projectId: world.project.id, studentId, sentDaysAgo: 15 });
    expectError(await post(world.student, `/api/invitations/${expired}/accept`), 409, 'This invitation is no longer open');
    await ctx.db.query(`UPDATE project_invitations SET status = 'cancelled' WHERE id = $1`, [expired]);
    expectError(await post(world.student, `/api/invitations/${expired}/accept`), 409, 'This invitation is no longer open');

    const second = await insertProject(ctx.db, { companyId: companyOf(world.company), title: 'Second' });
    const open = await insertInvitation(ctx.db, { projectId: second, studentId });
    const stranger = await signUpStudent(ctx.app, 'Someone Else');
    expectError(await post(stranger, `/api/invitations/${open}/accept`), 404, 'Invitation not found');
    expectError(await post(world.student, '/api/invitations/nope/accept'), 404, 'Invitation not found');
    expectError(await post(world.company, `/api/invitations/${open}/accept`), 403);
    expectError(await post(world.student, `/api/invitations/${open}/accept`, { motivation: 'x'.repeat(2001) }), 400);

    await ctx.db.query('UPDATE companies SET owner_id = NULL WHERE id = $1', [companyOf(world.company)]);
    expectError(await post(world.student, `/api/invitations/${open}/accept`), 409, "This company can't take new people yet");
  });

  it('apply vs accept race: exactly one succeeds and one application exists', async () => {
    const world = await createWorld(ctx.app);
    const invitation = await invited(world);
    const [apply, accept] = await Promise.all([
      post(world.student, `/api/projects/${world.project.id}/applications`, { motivation: 'Racing' }),
      post(world.student, `/api/invitations/${invitation.id}/accept`),
    ]);
    expect([apply.status, accept.status].filter((status) => status < 300)).toHaveLength(1);
    expect([apply.status, accept.status].filter((status) => status === 409)).toHaveLength(1);
    const rows = await ctx.db.query('SELECT count(*)::int AS n FROM applications WHERE project_id = $1', [world.project.id]);
    expect(rows.rows[0]).toEqual({ n: 1 });
  });

  it('two concurrent accepts give exactly one success', async () => {
    const world = await createWorld(ctx.app);
    const invitation = await invited(world);
    const results = await Promise.all([1, 2].map(() => post(world.student, `/api/invitations/${invitation.id}/accept`)));
    expect(results.map((res) => res.status).sort()).toEqual([200, 409]);
  });
});

describe('POST /api/invitations/:id/decline', () => {
  it('stores the reason, notifies the owner and shows the reason to the company', async () => {
    const world = await createWorld(ctx.app);
    const invitation = await invited(world);
    expectError(await post(world.student, `/api/invitations/${invitation.id}/decline`, { reason: 'nope' }), 400);
    const res = await post(world.student, `/api/invitations/${invitation.id}/decline`, { reason: 'busy' });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.data.invitation).toMatchObject({ id: invitation.id, status: 'declined' });
    expect((await companyList(world.company)).items[0]).toMatchObject({ status: 'declined', declineReason: 'busy' });
    const [notice] = await notificationsOf(world.company);
    expect(notice).toMatchObject({ message: `Amir Zhanseitov declined your invitation to ${world.project.title}` });
    expect(JSON.stringify(notice)).not.toContain('SECRET-BODY-42');
    expectError(await post(world.student, `/api/invitations/${invitation.id}/decline`), 409, 'This invitation is no longer open');
    const stranger = await signUpStudent(ctx.app, 'Someone Else');
    expectError(await post(stranger, `/api/invitations/${invitation.id}/decline`), 404, 'Invitation not found');
  });

  it('with blockCompany the company can no longer find or invite the student', async () => {
    const world = await createWorld(ctx.app);
    const invitation = await invited(world);
    const companyId = companyOf(world.company);
    const res = await post(world.student, `/api/invitations/${invitation.id}/decline`, { blockCompany: true });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.data.invitation.status).toBe('declined');
    const second = await insertProject(ctx.db, { companyId, title: 'Second' });
    expectError(await invite(world.company, second, world.student.user.id), 404, 'Student not found');
    const search = await ctx.db.query(
      `SELECT u.id FROM users u LEFT JOIN student_profiles sp ON sp.user_id = u.id WHERE u.role = 'student' AND ${discoverableBy('$1')}`,
      [companyId],
    );
    expect(search.rows).toEqual([]);
    const [notice] = await notificationsOf(world.company);
    expect(notice?.message).toBe(`Amir Zhanseitov declined your invitation to ${world.project.title}`);
  });
});
