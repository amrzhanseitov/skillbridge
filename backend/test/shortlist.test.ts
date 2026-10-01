import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  type Actor,
  addToShortlist,
  applyTo,
  blockCompany,
  companyOf,
  makeDiscoverable,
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

type Body = Record<string, unknown>;

function put(actor: Actor, studentId: string, body: Body = {}) {
  return actor.agent.put(`/api/company/shortlist/${studentId}`).set('Origin', ORIGIN).send(body);
}

function remove(actor: Actor, studentId: string) {
  return actor.agent.delete(`/api/company/shortlist/${studentId}`).set('Origin', ORIGIN);
}

async function discoverable(name: string): Promise<Actor> {
  const actor = await signUpStudent(ctx.app, name);
  await makeDiscoverable(ctx.db, actor.user.id);
  return actor;
}

async function setOptIn(studentId: string, on: boolean): Promise<void> {
  await ctx.db.query('UPDATE student_profiles SET is_discoverable = $2 WHERE user_id = $1', [studentId, on]);
}

describe('shortlist routes: access', () => {
  it('answers 401 to anonymous visitors and 403 to students on every route', async () => {
    const pupil = await discoverable('Pupil');
    const anonymous = request.agent(ctx.app);
    const calls = [
      (agent: typeof anonymous) => agent.get('/api/company/shortlist'),
      (agent: typeof anonymous) => agent.get('/api/company/shortlist/marks'),
      (agent: typeof anonymous) => agent.put(`/api/company/shortlist/${pupil.user.id}`).set('Origin', ORIGIN).send({}),
      (agent: typeof anonymous) => agent.delete(`/api/company/shortlist/${pupil.user.id}`).set('Origin', ORIGIN),
    ];
    for (const call of calls) {
      expect((await call(anonymous)).status).toBe(401);
      expect((await call(pupil.agent)).status).toBe(403);
    }
  });
});

describe('PUT /api/company/shortlist/:studentId', () => {
  it('upserts idempotently, trims the note, keeps omitted fields and returns the mark', async () => {
    const company = await signUpCompany(ctx.app);
    const alex = await discoverable('Alex Mercer');

    const first = await put(company, alex.user.id);
    expect(first.status).toBe(200);
    expect(first.body.data.entry).toEqual({ studentId: alex.user.id, note: '', tags: [], updatedAt: expect.any(String) });

    const saved = await put(company, alex.user.id, { note: '  dataviz  ', tags: [' frontend ', 'Data Viz'] });
    expect(saved.body.data.entry).toMatchObject({ note: 'dataviz', tags: ['frontend', 'Data Viz'] });
    const again = await put(company, alex.user.id, { note: 'dataviz', tags: ['frontend', 'Data Viz'] });
    expect(again.body.data.entry).toMatchObject({ note: 'dataviz', tags: ['frontend', 'Data Viz'] });
    expect((await put(company, alex.user.id, {})).body.data.entry).toMatchObject({ note: 'dataviz', tags: ['frontend', 'Data Viz'] });
    expect((await put(company, alex.user.id, { note: '' })).body.data.entry).toMatchObject({ note: '', tags: ['frontend', 'Data Viz'] });

    const { rows } = await ctx.db.query('SELECT added_by FROM company_shortlist WHERE company_id = $1', [companyOf(company)]);
    expect(rows).toEqual([{ added_by: company.user.id }]);
  });

  it('validates notes and tags (0–2000 chars; 0–8 unique tags of 1–24 chars)', async () => {
    const company = await signUpCompany(ctx.app);
    const alex = await discoverable('Alex Mercer');
    const bad: Body[] = [
      { note: 'n'.repeat(2001) },
      { note: 42 },
      { tags: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'] },
      { tags: ['x'.repeat(25)] },
      { tags: ['   '] },
      { tags: ['Frontend', 'frontend'] },
      { tags: 'frontend' },
    ];
    for (const body of bad) {
      const res = await put(company, alex.user.id, body);
      expect(res.status, JSON.stringify(body)).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
    const ok = await put(company, alex.user.id, { note: 'n'.repeat(2000), tags: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'x'.repeat(24)] });
    expect(ok.status).toBe(200);
  });

  it('answers 404 Student not found for unknown, malformed, company and unreachable ids', async () => {
    const company = await signUpCompany(ctx.app, 'Stripe');
    const other = await signUpCompany(ctx.app, 'Brex');
    const hidden = await signUpStudent(ctx.app, 'Not Opted In');
    const blocker = await discoverable('Blocker');
    await blockCompany(ctx.db, blocker.user.id, companyOf(company));
    for (const id of [UNKNOWN_ID, 'not-a-uuid', other.user.id, hidden.user.id, blocker.user.id]) {
      const res = await put(company, id);
      expect(res.status, id).toBe(404);
      expect(res.body.error.message).toBe('Student not found');
    }
  });

  it('accepts related students that are not discoverable (they applied to the company)', async () => {
    const company = await signUpCompany(ctx.app);
    const project = await postProject(company);
    const applicant = await signUpStudent(ctx.app, 'Applicant Amy');
    await applyTo(applicant, project.id);
    expect((await put(company, applicant.user.id, { note: 'Strong applicant' })).status).toBe(200);
  });

  it('holds at most 200 students (409 on the 201st, updates still allowed)', async () => {
    const company = await signUpCompany(ctx.app);
    const { rows } = await ctx.db.query<{ id: string }>(
      `INSERT INTO users (email, password_hash, full_name, role)
       SELECT 'bulk' || n || '@example.com', 'x', 'Bulk ' || n, 'student' FROM generate_series(1, 199) n RETURNING id`,
    );
    await ctx.db.query('INSERT INTO company_shortlist (company_id, student_id) SELECT $1, unnest($2::uuid[])', [
      companyOf(company),
      rows.map((row) => row.id),
    ]);
    const alex = await discoverable('Alex Mercer');
    const emily = await discoverable('Emily Stone');
    expect((await put(company, alex.user.id)).status).toBe(200);
    const full = await put(company, emily.user.id);
    expect(full.status).toBe(409);
    expect(full.body.error.message).toBe('Your shortlist is full (200)');
    expect((await put(company, alex.user.id, { note: 'update' })).status).toBe(200);
  });
});

describe('DELETE /api/company/shortlist/:studentId', () => {
  it('is idempotent and only touches the caller company', async () => {
    const company = await signUpCompany(ctx.app, 'Stripe');
    const other = await signUpCompany(ctx.app, 'Brex');
    const alex = await discoverable('Alex Mercer');
    await put(company, alex.user.id, { note: 'mine' });
    await put(other, alex.user.id, { note: 'theirs' });

    expect((await remove(company, alex.user.id)).body).toEqual({ success: true, data: { ok: true }, error: null });
    expect((await remove(company, alex.user.id)).status).toBe(200);
    expect((await remove(company, UNKNOWN_ID)).status).toBe(200);
    expect((await remove(company, 'nope')).status).toBe(404);
    expect((await company.agent.get('/api/company/shortlist/marks')).body.data).toEqual([]);
    expect((await other.agent.get('/api/company/shortlist/marks')).body.data).toMatchObject([{ note: 'theirs' }]);
  });
});

describe('GET /api/company/shortlist and /marks', () => {
  it('lists reachable rows newest first as cards with note and tags; filters by tag and name', async () => {
    const company = await signUpCompany(ctx.app);
    const companyId = companyOf(company);
    const alex = await discoverable('Alex Mercer');
    const emily = await discoverable('Emily Stone');
    await addToShortlist(ctx.db, { companyId, studentId: alex.user.id, note: 'dataviz', tags: ['Frontend', 'dataviz'], minutesAgo: 10 });
    await addToShortlist(ctx.db, { companyId, studentId: emily.user.id, note: 'react', tags: ['frontend'], minutesAgo: 5 });

    const res = await company.agent.get('/api/company/shortlist');
    expect(res.status).toBe(200);
    expect(res.body.data.map((entry: { student: { fullName: string } }) => entry.student.fullName)).toEqual(['Emily Stone', 'Alex Mercer']);
    const [entry] = res.body.data;
    expect(Object.keys(entry).sort()).toEqual(['addedAt', 'note', 'relation', 'signals', 'student', 'tags', 'updatedAt']);
    expect(entry.signals.match).toBeNull();
    expect(JSON.stringify(res.body)).not.toContain('@example.com');

    const byTag = await company.agent.get('/api/company/shortlist').query({ tag: 'DATAVIZ' });
    expect(byTag.body.data.map((row: { note: string }) => row.note)).toEqual(['dataviz']);
    const shared = await company.agent.get('/api/company/shortlist').query({ tag: 'frontend' });
    expect(shared.body.data).toHaveLength(2);
    expect((await company.agent.get('/api/company/shortlist').query({ tag: 'front' })).body.data).toEqual([]);
    const byName = await company.agent.get('/api/company/shortlist').query({ q: 'merc' });
    expect(byName.body.data.map((row: { note: string }) => row.note)).toEqual(['dataviz']);
    expect((await company.agent.get('/api/company/shortlist').query({ q: 'q'.repeat(101) })).status).toBe(400);

    const marks = await company.agent.get('/api/company/shortlist/marks');
    expect(marks.body.data).toEqual([
      { studentId: emily.user.id, note: 'react', tags: ['frontend'], updatedAt: expect.any(String) },
      { studentId: alex.user.id, note: 'dataviz', tags: ['Frontend', 'dataviz'], updatedAt: expect.any(String) },
    ]);
  });

  it('hides students who opted out (and are unrelated) or blocked, and shows them again once reachable', async () => {
    const company = await signUpCompany(ctx.app);
    const companyId = companyOf(company);
    const alex = await discoverable('Alex Mercer');
    const blocker = await discoverable('Blocking Ben');
    await addToShortlist(ctx.db, { companyId, studentId: alex.user.id, note: 'keep me' });
    await addToShortlist(ctx.db, { companyId, studentId: blocker.user.id, note: 'blocked' });
    await blockCompany(ctx.db, blocker.user.id, companyId);
    await setOptIn(alex.user.id, false);

    expect((await company.agent.get('/api/company/shortlist')).body.data).toEqual([]);
    expect((await company.agent.get('/api/company/shortlist/marks')).body.data).toEqual([]);

    await setOptIn(alex.user.id, true);
    expect((await company.agent.get('/api/company/shortlist/marks')).body.data).toMatchObject([{ note: 'keep me' }]);
  });
});

describe('shortlist privacy', () => {
  it('never leaks notes or tags through /api/students/*, /api/me/* or /api/projects/*', async () => {
    const company = await signUpCompany(ctx.app, 'Stripe');
    const project = await postProject(company, { title: 'Checkout' });
    const alex = await discoverable('Alex Mercer');
    await applyTo(alex, project.id);
    expect((await put(company, alex.user.id, { note: 'SECRET-NOTE-42', tags: ['secret-tag-42'] })).status).toBe(200);

    const anonymous = request.agent(ctx.app);
    const viewers = [anonymous, alex.agent, company.agent];
    const paths = [
      `/api/students/${alex.user.id}/profile`,
      `/api/students/${alex.user.id}/passport`,
      '/api/projects',
      `/api/projects/${project.id}`,
      '/api/projects/filters',
    ];
    const studentOnly = ['/api/me/profile', '/api/me/passport', '/api/me/applications', '/api/me/invitations', '/api/notifications'];
    const responses = [
      ...(await Promise.all(viewers.flatMap((viewer) => paths.map((path) => viewer.get(path))))),
      ...(await Promise.all(studentOnly.map((path) => alex.agent.get(path)))),
    ];
    for (const res of responses) {
      const text = JSON.stringify(res.body);
      expect(text).not.toContain('SECRET-NOTE-42');
      expect(text).not.toContain('secret-tag-42');
    }
    expect(responses.filter((res) => res.status === 200).length).toBeGreaterThan(10);
  });
});
