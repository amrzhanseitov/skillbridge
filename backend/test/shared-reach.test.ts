import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  canCompanyReach,
  companyCanReach,
  demoStudentsVisibleTo,
  discoverableBy,
  isRelatedToCompany,
  loadCompanyRelation,
} from '../src/modules/shared/privacy.js';
import {
  type Actor,
  applyTo,
  blockCompany,
  companyOf,
  insertInvitation,
  makeDiscoverable,
  markDemo,
  post,
  postProject,
  setPrivacy,
  signUpCompany,
  signUpStudent,
  UNKNOWN_ID,
} from './fixtures.js';
import { createTestContext, resetDb } from './helpers.js';

const ctx = createTestContext();

interface Cast {
  readonly company: Actor;
  readonly otherCompany: Actor;
  readonly students: Record<string, Actor>;
}

let cast: Cast;

/** One company, one other company, and one student per case of the reach rule. */
beforeAll(async () => {
  await resetDb(ctx.db);
  const company = await signUpCompany(ctx.app, 'Reach Co', 'Rita Reach');
  const otherCompany = await signUpCompany(ctx.app, 'Other Co', 'Oscar Other');
  const project = await postProject(company, { title: 'Reach rule project' });
  const names = ['open', 'hidden', 'applied', 'withdrawn', 'invitedOnly', 'openBlocked', 'appliedBlocked', 'privateApplied'];
  const entries = await Promise.all(names.map(async (name) => [name, await signUpStudent(ctx.app, `Student ${name}`)] as const));
  const students = Object.fromEntries(entries) as Record<string, Actor>;
  const id = (name: string) => students[name]?.user.id ?? '';
  const companyId = companyOf(company);

  await makeDiscoverable(ctx.db, id('open'));
  await makeDiscoverable(ctx.db, id('openBlocked'));
  await blockCompany(ctx.db, id('openBlocked'), companyId);
  for (const name of ['applied', 'appliedBlocked', 'privateApplied', 'withdrawn']) {
    await applyTo(students[name] as Actor, project.id);
  }
  const withdrawn = await ctx.db.query<{ id: string }>('SELECT id FROM applications WHERE student_id = $1', [id('withdrawn')]);
  await post(students.withdrawn as Actor, `/api/applications/${withdrawn.rows[0]?.id}/withdraw`);
  await blockCompany(ctx.db, id('appliedBlocked'), companyId);
  await setPrivacy(ctx.db, id('privateApplied'), { profileVisibility: 'private' });
  await insertInvitation(ctx.db, { projectId: project.id, studentId: id('invitedOnly'), invitedBy: company.user.id });
  cast = { company, otherCompany, students };
});

afterAll(async () => {
  await ctx.db.end();
});

const studentId = (name: string): string => cast.students[name]?.user.id ?? '';

async function namesMatching(fragment: string, companyId: string, extraParams: readonly unknown[] = []): Promise<string[]> {
  const { rows } = await ctx.db.query<{ full_name: string }>(
    `SELECT u.full_name FROM users u LEFT JOIN student_profiles sp ON sp.user_id = u.id
     WHERE u.role = 'student' AND ${fragment} ORDER BY u.full_name`,
    [companyId, ...extraParams],
  );
  return rows.map((row) => row.full_name.replace('Student ', ''));
}

describe('companyCanReach (SQL)', () => {
  it('= NOT blocked AND (discoverable-and-public OR a non-withdrawn application)', async () => {
    expect(await namesMatching(companyCanReach('$1'), companyOf(cast.company))).toEqual([
      'applied',
      'open',
      'privateApplied',
    ]);
  });

  it('is per company: another company only reaches the discoverable, unblocked students', async () => {
    expect(await namesMatching(companyCanReach('$1'), companyOf(cast.otherCompany))).toEqual(['open', 'openBlocked']);
  });
});

describe('discoverableBy (Talent search candidates)', () => {
  it('only opted-in, public, unblocked students; being related is not enough', async () => {
    expect(await namesMatching(discoverableBy('$1'), companyOf(cast.company))).toEqual(['open']);
  });
});

describe('canCompanyReach', () => {
  it.each([
    ['open', true],
    ['hidden', false],
    ['applied', true],
    ['withdrawn', false],
    ['invitedOnly', false],
    ['openBlocked', false],
    ['appliedBlocked', false],
    ['privateApplied', true],
  ])('%s → %s', async (name, expected) => {
    expect(await canCompanyReach(ctx.db, studentId(name), companyOf(cast.company))).toBe(expected);
  });

  it('is false for company accounts and unknown ids', async () => {
    const companyId = companyOf(cast.company);
    expect(await canCompanyReach(ctx.db, cast.otherCompany.user.id, companyId)).toBe(false);
    expect(await canCompanyReach(ctx.db, UNKNOWN_ID, companyId)).toBe(false);
  });
});

describe('loadCompanyRelation / isRelatedToCompany', () => {
  it('reports the relation and the block separately', async () => {
    const companyId = companyOf(cast.company);
    expect(await loadCompanyRelation(ctx.db, studentId('appliedBlocked'), companyId)).toEqual({ related: true, blocked: true });
    expect(await loadCompanyRelation(ctx.db, studentId('open'), companyId)).toEqual({ related: false, blocked: false });
    expect(await isRelatedToCompany(ctx.db, studentId('applied'), companyId)).toBe(true);
    expect(await isRelatedToCompany(ctx.db, studentId('withdrawn'), companyId)).toBe(false);
    expect(await isRelatedToCompany(ctx.db, studentId('applied'), companyOf(cast.otherCompany))).toBe(false);
    expect(await loadCompanyRelation(ctx.db, UNKNOWN_ID, companyId)).toEqual({ related: false, blocked: false });
  });
});

describe('demoStudentsVisibleTo', () => {
  it('in production hides demo students from real companies but not from demo companies', async () => {
    const demoStudent = await signUpStudent(ctx.app, 'Student demo');
    await markDemo(ctx.db, demoStudent.user.id);
    await makeDiscoverable(ctx.db, demoStudent.user.id);
    const realCompany = companyOf(cast.otherCompany);
    const demoCompanyOwner = await signUpCompany(ctx.app, 'Demo Co', 'Dora Demo');
    await markDemo(ctx.db, demoCompanyOwner.user.id);

    const search = (env: 'production' | 'development', companyId: string) =>
      namesMatching(`${discoverableBy('$1')} AND ${demoStudentsVisibleTo(env, '$1')}`, companyId);

    expect(await search('production', realCompany)).toEqual(['open', 'openBlocked']);
    expect(await search('production', companyOf(demoCompanyOwner))).toEqual(['demo', 'open', 'openBlocked']);
    expect(await search('development', realCompany)).toEqual(['demo', 'open', 'openBlocked']);
  });
});
