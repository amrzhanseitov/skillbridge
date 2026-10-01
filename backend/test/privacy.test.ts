import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { addDays, todayIsoDate } from '../src/lib/dates.js';
import { presentProfile, viewerFor } from '../src/modules/students/profile-viewer.js';
import { applyVisibilityChanges, type VisibilitySettings } from '../src/modules/students/visibility-rules.js';
import type { StudentProfile } from '../src/types/api.js';
import {
  type Actor,
  applyTo,
  blockCompany,
  companyOf,
  insertCompany,
  insertInvitation,
  patch,
  post,
  postProject,
  signUpCompany,
  signUpStudent,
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

const VIEWERS = [
  'anonymous',
  'owner',
  'otherStudent',
  'unrelated',
  'related',
  'blockedRelated',
  'withdrawnOnly',
  'invitedOnly',
] as const;
type Viewer = (typeof VIEWERS)[number];
type Cast = Record<Exclude<Viewer, 'anonymous'>, Actor>;

async function companyWithApplication(owner: Actor, name: string): Promise<{ company: Actor; applicationId: string }> {
  const company = await signUpCompany(ctx.app, name, `${name} Recruiter`);
  const project = await postProject(company, { title: `${name} project` });
  const application = await applyTo(owner, project.id);
  return { company, applicationId: application.id };
}

/**
 * The student (owner) and one viewer per case: another student, an unrelated company, a related company (live
 * application), a related company the student blocked, a company whose only application was withdrawn, and a
 * company that only sent a pending invitation (which never grants access).
 */
async function buildCast(): Promise<Cast> {
  const owner = await signUpStudent(ctx.app, 'Mia Chen');
  expect((await patch(owner, '/api/me/profile', { gpa: 3.8, skills: ['Python'] })).status).toBe(200);
  const otherStudent = await signUpStudent(ctx.app, 'Other Student');
  const unrelated = await signUpCompany(ctx.app, 'Unrelated Co', 'Una Moss');
  const { company: related } = await companyWithApplication(owner, 'Related Co');
  const { company: blockedRelated } = await companyWithApplication(owner, 'Blocked Co');
  await blockCompany(ctx.db, owner.user.id, companyOf(blockedRelated));
  const withdrawn = await companyWithApplication(owner, 'Withdrawn Co');
  expect((await post(owner, `/api/applications/${withdrawn.applicationId}/withdraw`)).status).toBe(200);
  const invitedOnly = await signUpCompany(ctx.app, 'Invited Co', 'Ivy Fox');
  const invitedProject = await postProject(invitedOnly, { title: 'Invited Co project' });
  await insertInvitation(ctx.db, { projectId: invitedProject.id, studentId: owner.user.id, invitedBy: invitedOnly.user.id });
  return { owner, otherStudent, unrelated, related, blockedRelated, withdrawnOnly: withdrawn.company, invitedOnly };
}

function getAs(cast: Cast, viewer: Viewer, path: string) {
  return viewer === 'anonymous' ? request(ctx.app).get(path) : cast[viewer].agent.get(path);
}

async function setVisibility(actor: Actor, body: Record<string, unknown>) {
  const res = await patch(actor, '/api/me/visibility', body);
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body.data.visibility;
}

async function statusesFor(cast: Cast, path: string): Promise<Record<Viewer, number>> {
  const entries = await Promise.all(VIEWERS.map(async (viewer) => [viewer, (await getAs(cast, viewer, path)).status] as const));
  return Object.fromEntries(entries) as Record<Viewer, number>;
}

describe('viewer matrix for /api/students/:id/{profile,passport}', () => {
  it.each(['profile', 'passport'])('a public %s is visible to every viewer', async (kind) => {
    const cast = await buildCast();
    const statuses = await statusesFor(cast, `/api/students/${cast.owner.user.id}/${kind}`);
    expect(statuses).toEqual(Object.fromEntries(VIEWERS.map((viewer) => [viewer, 200])));
  });

  it.each(['profile', 'passport'])('a private %s is visible only to the owner and related companies', async (kind) => {
    const cast = await buildCast();
    await setVisibility(cast.owner, { profileVisibility: 'private' });
    const path = `/api/students/${cast.owner.user.id}/${kind}`;

    expect(await statusesFor(cast, path)).toEqual({
      anonymous: 404,
      owner: 200,
      otherStudent: 404,
      unrelated: 404,
      related: 200,
      blockedRelated: 404,
      withdrawnOnly: 404,
      invitedOnly: 404,
    });
    const hidden = await request(ctx.app).get(path);
    expect(hidden.body.error).toMatchObject({ code: 'NOT_FOUND', message: 'Student not found' });
  });

  it('a block removes a related company’s access to a private profile until the student unblocks it', async () => {
    const cast = await buildCast();
    await setVisibility(cast.owner, { profileVisibility: 'private' });
    const path = `/api/students/${cast.owner.user.id}/profile`;
    const relatedId = companyOf(cast.related);

    await cast.owner.agent.put(`/api/me/blocks/${relatedId}`).set('Origin', ORIGIN);
    expect((await cast.related.agent.get(path)).status).toBe(404);

    await cast.owner.agent.delete(`/api/me/blocks/${relatedId}`).set('Origin', ORIGIN);
    expect((await cast.related.agent.get(path)).status).toBe(200);
  });
});

describe('payload rules', () => {
  it('hides GPA from everyone but the owner when showGpa is false (related companies too)', async () => {
    const cast = await buildCast();
    const publicPath = `/api/students/${cast.owner.user.id}/profile`;
    expect((await request(ctx.app).get(publicPath)).body.data.profile.gpa).toBe(3.8);

    await setVisibility(cast.owner, { showGpa: false });

    expect((await request(ctx.app).get(publicPath)).body.data.profile.gpa).toBeNull();
    expect((await cast.related.agent.get(publicPath)).body.data.profile.gpa).toBeNull();
    expect((await cast.related.agent.get(`${publicPath.replace('/profile', '/passport')}`)).body.data.profile.gpa).toBeNull();
    expect((await cast.owner.agent.get('/api/me/profile')).body.data.profile.gpa).toBe(3.8);
    expect((await cast.owner.agent.get('/api/me/passport')).body.data.profile.gpa).toBe(3.8);
    expect((await cast.owner.agent.get(publicPath)).body.data.profile.gpa).toBe(3.8);
  });

  it('shows availability to others only while the student is discoverable; the owner always sees it', async () => {
    const student = await signUpStudent(ctx.app);
    const availability = { weeklyHours: 15, availableFrom: addDays(todayIsoDate(), 10) };
    await setVisibility(student, availability);
    const publicPath = `/api/students/${student.user.id}/passport`;

    const hidden = (await request(ctx.app).get(publicPath)).body.data.profile;
    expect(hidden).toMatchObject({ discoverable: false, availability: { weeklyHours: null, availableFrom: null } });
    expect((await student.agent.get('/api/me/profile')).body.data.profile.availability).toEqual(availability);

    await setVisibility(student, { discoverable: true });
    const shown = (await request(ctx.app).get(publicPath)).body.data.profile;
    expect(shown).toMatchObject({ discoverable: true, availability });
  });

  it('fills visibility only on the owner’s own endpoints', async () => {
    const student = await signUpStudent(ctx.app);
    const own = (await student.agent.get('/api/me/profile')).body.data;
    expect(own.visibility).toMatchObject({ profileVisibility: 'public', blockedCompanies: [] });
    const asOwnerOnPublicUrl = (await student.agent.get(`/api/students/${student.user.id}/profile`)).body.data;
    expect(asOwnerOnPublicUrl).toMatchObject({ visibility: null, completion: null });
  });
});

describe('PUT/DELETE /api/me/blocks/:companyId', () => {
  it('blocks idempotently and lists blocked companies, most recent first', async () => {
    const student = await signUpStudent(ctx.app);
    const first = await insertCompany(ctx.db, { name: 'First Block', logoUrl: '/f.png', industry: 'Fintech' });
    const second = await insertCompany(ctx.db, { name: 'Second Block', isVerified: false });

    const once = await student.agent.put(`/api/me/blocks/${first}`).set('Origin', ORIGIN);
    expect(once.status).toBe(200);
    expect(once.body.data.visibility.blockedCompanies).toEqual([
      { id: first, name: 'First Block', logoUrl: '/f.png', isVerified: true, industry: 'Fintech' },
    ]);
    const again = await student.agent.put(`/api/me/blocks/${first}`).set('Origin', ORIGIN);
    expect(again.body.data.visibility.blockedCompanies).toHaveLength(1);

    const both = await student.agent.put(`/api/me/blocks/${second}`).set('Origin', ORIGIN);
    expect(both.body.data.visibility.blockedCompanies.map((c: { name: string }) => c.name)).toEqual([
      'Second Block',
      'First Block',
    ]);
  });

  it('lists blocked companies on the owner payload, most recent first', async () => {
    const student = await signUpStudent(ctx.app);
    const older = await insertCompany(ctx.db, { name: 'Older Co' });
    const newer = await insertCompany(ctx.db, { name: 'Newer Co' });
    await blockCompany(ctx.db, student.user.id, older);
    await ctx.db.query(`UPDATE company_blocks SET created_at = now() - interval '1 day' WHERE company_id = $1`, [older]);
    await blockCompany(ctx.db, student.user.id, newer);

    const own = (await student.agent.get('/api/me/profile')).body.data;

    expect(own.visibility.blockedCompanies.map((company: { name: string }) => company.name)).toEqual(['Newer Co', 'Older Co']);
  });

  it('unblocks idempotently', async () => {
    const student = await signUpStudent(ctx.app);
    const companyId = await insertCompany(ctx.db, { name: 'Unblock Me' });
    await blockCompany(ctx.db, student.user.id, companyId);

    const removed = await student.agent.delete(`/api/me/blocks/${companyId}`).set('Origin', ORIGIN);
    expect(removed.status).toBe(200);
    expect(removed.body.data.visibility.blockedCompanies).toEqual([]);
    const again = await student.agent.delete(`/api/me/blocks/${companyId}`).set('Origin', ORIGIN);
    expect(again.status).toBe(200);
    const unknown = await student.agent.delete(`/api/me/blocks/${UNKNOWN_ID}`).set('Origin', ORIGIN);
    expect(unknown.status).toBe(200);
  });

  it('answers 404 Company not found for unknown and malformed ids', async () => {
    const student = await signUpStudent(ctx.app);
    const unknown = await student.agent.put(`/api/me/blocks/${UNKNOWN_ID}`).set('Origin', ORIGIN);
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.message).toBe('Company not found');
    expect((await student.agent.put('/api/me/blocks/not-a-uuid').set('Origin', ORIGIN)).status).toBe(404);
    expect((await student.agent.delete('/api/me/blocks/not-a-uuid').set('Origin', ORIGIN)).status).toBe(404);
  });

  it('is only available to signed-in students', async () => {
    const companyId = await insertCompany(ctx.db, { name: 'Guarded' });
    expect((await request(ctx.app).put(`/api/me/blocks/${companyId}`).set('Origin', ORIGIN)).status).toBe(401);
    const company = await signUpCompany(ctx.app);
    expect((await company.agent.put(`/api/me/blocks/${companyId}`).set('Origin', ORIGIN)).status).toBe(403);
    expect((await company.agent.delete(`/api/me/blocks/${companyId}`).set('Origin', ORIGIN)).status).toBe(403);
  });
});

// ---------- pure rules ----------

const SETTINGS: VisibilitySettings = {
  discoverable: false,
  discoverableSince: null,
  profileVisibility: 'public',
  showGpa: true,
  availability: { weeklyHours: null, availableFrom: null },
};
const TODAY = '2026-09-26';

describe('applyVisibilityChanges', () => {
  it('keeps omitted fields and applies the given ones', () => {
    const next = applyVisibilityChanges(SETTINGS, { showGpa: false, weeklyHours: 20 }, TODAY);
    expect(next).toEqual({ ...SETTINGS, showGpa: false, availability: { weeklyHours: 20, availableFrom: null } });
  });

  it('refuses a request that would leave the profile discoverable and private', () => {
    expect(() => applyVisibilityChanges(SETTINGS, { discoverable: true, profileVisibility: 'private' }, TODAY)).toThrow(
      "Private profiles can't be discoverable",
    );
    const stored = { ...SETTINGS, profileVisibility: 'private' as const };
    expect(() => applyVisibilityChanges(stored, { discoverable: true }, TODAY)).toThrow("Private profiles can't be discoverable");
  });

  it('turns discoverability off when the profile becomes private', () => {
    const discoverable = { ...SETTINGS, discoverable: true };
    expect(applyVisibilityChanges(discoverable, { profileVisibility: 'private' }, TODAY)).toMatchObject({
      discoverable: false,
      profileVisibility: 'private',
    });
  });

  it('validates availableFrom only when it changes', () => {
    expect(() => applyVisibilityChanges(SETTINGS, { availableFrom: '2026-09-25' }, TODAY)).toThrow(/between today/);
    expect(() => applyVisibilityChanges(SETTINGS, { availableFrom: '2027-09-27' }, TODAY)).toThrow(/between today/);
    expect(applyVisibilityChanges(SETTINGS, { availableFrom: '2027-09-26' }, TODAY).availability.availableFrom).toBe('2027-09-26');
    const past = { ...SETTINGS, availability: { weeklyHours: 10, availableFrom: '2026-01-10' } };
    expect(applyVisibilityChanges(past, { availableFrom: '2026-01-10' }, TODAY).availability.availableFrom).toBe('2026-01-10');
  });
});

describe('viewerFor and presentProfile', () => {
  const profile: StudentProfile = {
    id: 'student-1',
    fullName: 'Mia Chen',
    avatarUrl: null,
    headline: '',
    location: '',
    about: '',
    university: '',
    degree: '',
    studyStartYear: null,
    studyEndYear: null,
    gpa: 3.5,
    skills: [],
    portfolioUrl: '',
    githubUrl: '',
    discoverable: false,
    availability: { weeklyHours: 10, availableFrom: null },
  };
  const company = { id: 'user-c', role: 'company', company: { id: 'company-1', name: 'Co' } } as const;
  const hiddenSettings = { ...SETTINGS, showGpa: false, availability: profile.availability };

  it('classifies viewers', () => {
    expect(viewerFor(undefined, 'student-1', null)).toEqual({ kind: 'anonymous' });
    expect(viewerFor({ id: 'student-1', role: 'student', company: null }, 'student-1', null)).toEqual({ kind: 'owner' });
    expect(viewerFor({ id: 'student-2', role: 'student', company: null }, 'student-1', null)).toEqual({ kind: 'student' });
    expect(viewerFor(company, 'student-1', { related: true, blocked: false })).toEqual({
      kind: 'company',
      related: true,
      blocked: false,
    });
    expect(viewerFor(company, 'student-1', null)).toEqual({ kind: 'company', related: false, blocked: false });
  });

  it('masks GPA and availability for everyone but the owner', () => {
    expect(presentProfile(profile, hiddenSettings, { kind: 'owner' })).toEqual(profile);
    expect(presentProfile(profile, hiddenSettings, { kind: 'anonymous' })).toMatchObject({
      gpa: null,
      availability: { weeklyHours: null, availableFrom: null },
    });
    const discoverable = { ...profile, discoverable: true };
    expect(presentProfile(discoverable, { ...hiddenSettings, discoverable: true }, { kind: 'student' })).toMatchObject({
      gpa: null,
      availability: profile.availability,
    });
  });
});
