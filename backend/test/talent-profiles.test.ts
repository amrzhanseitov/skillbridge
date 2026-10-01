import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildSignals, loadTalentProfiles } from '../src/modules/shared/talent-profiles.js';
import {
  type Actor,
  advanceTo,
  applyTo,
  makeDiscoverable,
  patch,
  postProject,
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

async function completeProject(
  company: Actor,
  student: Actor,
  skills: readonly string[],
  rating: number,
  verifiedSkills: readonly string[],
): Promise<string> {
  const project = await postProject(company, { title: `Project ${skills.join(' ')}`, skills });
  const application = await applyTo(student, project.id);
  await advanceTo('completed', { company, student }, application.id, {
    rating,
    feedback: 'Solid, well-tested work.',
    verifiedSkills,
  });
  return application.id;
}

describe('loadTalentProfiles', () => {
  it('aggregates verified evidence per skill and the review stats, matching the passport', async () => {
    const company = await signUpCompany(ctx.app);
    const alex = await signUpStudent(ctx.app, 'Alex Mercer');
    await patch(alex, '/api/me/profile', { skills: ['React', 'D3.js'], location: 'Stanford, CA' });
    await completeProject(company, alex, ['React & TypeScript', 'Figma'], 4.6, ['React & TypeScript']);
    await completeProject(company, alex, ['React & TypeScript', 'D3.js'], 5, ['React & TypeScript', 'D3.js']);
    const inProgress = await postProject(company, { title: 'Still going', skills: ['Figma'] });
    await advanceTo('in_progress', { company, student: alex }, (await applyTo(alex, inProgress.id)).id);

    const profiles = await loadTalentProfiles(ctx.db, [alex.user.id]);
    const profile = profiles.get(alex.user.id);

    expect(profile).toEqual({
      studentId: alex.user.id,
      skills: ['React', 'D3.js'],
      location: 'Stanford, CA',
      discoverable: false,
      profileVisibility: 'public',
      availability: { weeklyHours: null, availableFrom: null },
      completedProjects: 2,
      averageRating: 4.8,
      verified: [
        { name: 'React & TypeScript', projectCount: 2, averageRating: 4.8 },
        { name: 'D3.js', projectCount: 1, averageRating: 5 },
      ],
    });

    const passport = await request(ctx.app).get(`/api/students/${alex.user.id}/passport`);
    const signals = buildSignals(profile as NonNullable<typeof profile>, ['React', 'D3.js', 'Data Viz']);
    expect(signals.stats).toEqual(passport.body.data.stats);
    expect(signals.topVerifiedSkills).toEqual(passport.body.data.verifiedSkills);
    expect(signals.match).toMatchObject({ score: 67, label: 'good' });
  });

  it('loads any number of students in two queries and skips unknown ids and companies', async () => {
    const company = await signUpCompany(ctx.app);
    const students = await Promise.all(['Ann One', 'Ben Two', 'Cat Three'].map((name) => signUpStudent(ctx.app, name)));
    await completeProject(company, students[0] as Actor, ['Python'], 4.2, ['Python']);
    const ids = [...students.map((student) => student.user.id), company.user.id, UNKNOWN_ID];

    const spy = vi.spyOn(ctx.db, 'query');
    const profiles = await loadTalentProfiles(ctx.db, [...ids, ...ids]);
    expect(spy).toHaveBeenCalledTimes(2);
    spy.mockRestore();

    expect([...profiles.keys()].sort()).toEqual(students.map((student) => student.user.id).sort());
    expect(profiles.get(students[1]?.user.id ?? '')).toMatchObject({ completedProjects: 0, averageRating: null, verified: [] });
  });

  it('runs no query for an empty list', async () => {
    const spy = vi.spyOn(ctx.db, 'query');
    expect((await loadTalentProfiles(ctx.db, [])).size).toBe(0);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('counts a skill once per project even when a review lists it twice, keeping the newest spelling', async () => {
    const company = await signUpCompany(ctx.app);
    const student = await signUpStudent(ctx.app);
    const older = await completeProject(company, student, ['react'], 4, ['react']);
    const newer = await completeProject(company, student, ['React', 'Figma'], 5, ['React']);
    await ctx.db.query(`UPDATE reviews SET verified_skills = ARRAY['React', 'REACT'] WHERE application_id = $1`, [newer]);
    await ctx.db.query(`UPDATE reviews SET created_at = now() - interval '2 days' WHERE application_id = $1`, [older]);

    const profile = (await loadTalentProfiles(ctx.db, [student.user.id])).get(student.user.id);
    expect(profile?.verified).toEqual([{ name: 'React', projectCount: 2, averageRating: 4.5 }]);
  });

  it('returns the stored availability of a discoverable student', async () => {
    const student = await signUpStudent(ctx.app);
    await makeDiscoverable(ctx.db, student.user.id, { weeklyHours: 15, availableFrom: '2030-01-15' });

    const profile = (await loadTalentProfiles(ctx.db, [student.user.id])).get(student.user.id);
    expect(profile).toMatchObject({ discoverable: true, availability: { weeklyHours: 15, availableFrom: '2030-01-15' } });
    expect(buildSignals(profile as NonNullable<typeof profile>, null).availability).toEqual({
      weeklyHours: 15,
      availableFrom: '2030-01-15',
    });
  });
});
