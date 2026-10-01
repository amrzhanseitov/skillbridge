import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { isDatabaseEmpty, seedDatabase } from '../src/db/seed.js';
import { seedDate } from '../src/db/seed-dates.js';
import { applicationId, certificateCode, companyId, userId } from '../src/db/seed-ids.js';
import { invitationId } from '../src/db/seed-v002.js';
import { todayIsoDate } from '../src/lib/dates.js';
import type { Agent } from './fixtures.js';
import { createTestContext, ORIGIN, resetDb } from './helpers.js';

const ctx = createTestContext();
const PASSWORD = 'skillbridge';

async function login(email: string): Promise<Agent> {
  const agent = request.agent(ctx.app);
  const res = await agent.post('/api/auth/login').set('Origin', ORIGIN).send({ email, password: PASSWORD });
  expect(res.status, `${email}: ${JSON.stringify(res.body)}`).toBe(200);
  return agent;
}

async function projectIds(): Promise<string[]> {
  const { rows } = await ctx.db.query<{ id: string }>('SELECT id FROM projects ORDER BY id');
  return rows.map((row) => row.id);
}

async function certificateCodes(): Promise<string[]> {
  const { rows } = await ctx.db.query<{ code: string }>('SELECT certificate_code AS code FROM reviews ORDER BY id');
  return rows.map((row) => row.code);
}

/** Threads with messages from the other side newer than the viewer side's last read (what `unreadMessages` counts). */
async function unreadThreads(readerRole: 'student' | 'company', ownerFilter: string, ownerId: string): Promise<string[]> {
  const { rows } = await ctx.db.query<{ id: string }>(
    `SELECT a.id
     FROM applications a
     JOIN projects p ON p.id = a.project_id
     JOIN companies c ON c.id = p.company_id
     LEFT JOIN application_thread_reads r ON r.application_id = a.id AND r.reader_role = $1
     WHERE ${ownerFilter} = $2
       AND EXISTS (SELECT 1 FROM application_messages m
                   WHERE m.application_id = a.id AND m.sender_role <> $1
                     AND m.created_at > COALESCE(r.last_read_at, '-infinity'::timestamptz))
     ORDER BY a.id`,
    [readerRole, ownerId],
  );
  return rows.map((row) => row.id);
}

const MARKETPLACE_ORDER = [
  'UI Redesign for Mobile E-Commerce checkout flow',
  'Financial Dashboard Data Visualization',
  'Growth & SEO Marketing Campaign Strategy',
  'Automated Regression Test Suite Scripting',
  'Customer Support Sentiment Analysis Engine',
  'Developer Documentation & API Auditing',
  'Customer Success Automation Workflow Map',
];

beforeAll(async () => {
  await resetDb(ctx.db);
  expect(await isDatabaseEmpty(ctx.db)).toBe(true);
  await seedDatabase(ctx.db);
});

afterAll(async () => {
  await ctx.db.end();
});

describe('demo seed', () => {
  it('marks the database as non-empty', async () => {
    expect(await isDatabaseEmpty(ctx.db)).toBe(false);
  });

  it('shows the six Figma projects on the marketplace, then the seventh', async () => {
    const res = await request(ctx.app).get('/api/projects');
    expect(res.body.meta.total).toBe(7);
    expect(res.body.data.map((p: { title: string }) => p.title)).toEqual(MARKETPLACE_ORDER);
    const firstSix = await request(ctx.app).get('/api/projects?limit=6');
    expect(firstSix.body.data.map((p: { title: string }) => p.title)).toEqual(MARKETPLACE_ORDER.slice(0, 6));
    expect(res.body.data[0]).toMatchObject({
      category: 'Design / UX Research',
      skills: ['Figma', 'Mobile UI', 'User Testing', 'Interactive Prototyping'],
      durationWeeks: 4,
      deadline: seedDate('2026-10-15'),
      workFormat: 'remote',
      isPaid: true,
      stipendUsd: 1200,
      company: { name: 'Stripe', industry: 'Financial Technology', isVerified: true, logoUrl: null },
    });
    expect(res.body.data[2]).toMatchObject({ workFormat: 'hybrid', location: 'SF', stipendUsd: 1000 });
  });

  it('matches the Stripe company console numbers', async () => {
    const sarah = await login('company@skillbridge.dev');
    const me = await sarah.get('/api/auth/me');
    expect(me.body.data.user).toMatchObject({ fullName: 'Sarah Chen', avatarUrl: '/images/avatars/sarah.png' });

    const dashboard = (await sarah.get('/api/company/dashboard')).body.data;

    expect(dashboard.stats).toEqual({ activeListings: 2, totalApplications: 22, completedVerifications: 14 });
    expect(dashboard.company.description).toMatch(/^Stripe is a financial infrastructure platform for the internet\./);
    expect(dashboard.recentApplicants.map((a: { student: { fullName: string } }) => a.student.fullName)).toEqual([
      'Johnathan Higgins',
      'Emily Zhao',
    ]);
    expect(dashboard.activeProjects).toMatchObject([
      { title: MARKETPLACE_ORDER[0], applicantCount: 18, pendingCount: 1, submittedCount: 2 },
      { title: MARKETPLACE_ORDER[6], applicantCount: 4, pendingCount: 1, submittedCount: 0 },
    ]);

    const details = (await sarah.get(`/api/company/projects/${dashboard.activeProjects[0].id}`)).body.data;
    const statuses = details.applicants.map((a: { status: string }) => a.status);
    expect(statuses).toEqual([
      'submitted',
      'submitted',
      'applied',
      'in_progress',
      ...Array.from({ length: 11 }, () => 'completed'),
      'declined',
      'declined',
      'declined',
    ]);
    expect(details.applicants[2].student.fullName).toBe('Johnathan Higgins');
    expect(details.applicants[3].student.fullName).toBe('Amir Zhanseitov');
  });

  it("matches Amir's Figma profile: 3 projects, 5 verified skills, 4.8 rating, 85% complete", async () => {
    const amir = await login('student@skillbridge.dev');

    const payload = (await amir.get('/api/me/profile')).body.data;

    expect(payload.profile).toMatchObject({
      fullName: 'Amir Zhanseitov',
      avatarUrl: '/images/avatars/amir.png',
      headline: 'Information Systems Student',
      location: 'Almaty, Kazakhstan',
      university: 'Kazakh-British Technical University',
      degree: 'Bachelor of Information Systems',
      studyStartYear: 2023,
      studyEndYear: 2027,
      gpa: 3.7,
      skills: ['Python', 'FastAPI', 'PostgreSQL', 'Git', 'Figma', 'Docker', 'REST APIs', 'SQLAlchemy'],
      portfolioUrl: '',
      githubUrl: '',
      discoverable: true,
      availability: { weeklyHours: 15, availableFrom: null },
    });
    expect(payload.stats).toEqual({ completedProjects: 3, verifiedSkills: 5, averageRating: 4.8 });
    expect(payload.completion).toEqual({
      percent: 85,
      missing: ['Add custom portfolio project link', 'Link verified GitHub repository'],
    });
    expect(payload.verifiedSkills).toEqual([
      { name: 'Python', projectCount: 3, matchPercent: 90 },
      { name: 'FastAPI', projectCount: 2, matchPercent: 75 },
      { name: 'PostgreSQL', projectCount: 2, matchPercent: 75 },
      { name: 'Docker', projectCount: 1, matchPercent: 50 },
      { name: 'REST APIs', projectCount: 1, matchPercent: 50 },
    ]);
    expect(payload.completedProjects.map((p: { company: { name: string } }) => p.company.name)).toEqual([
      'Supabase',
      'DataPulse Analytics',
      'TechFlow Solutions',
    ]);
    expect(payload.completedProjects[0].completedAt).toBe(seedDate('2026-09-01T15:00:00.000Z'));
  });

  it("orders Amir's applications by the latest update", async () => {
    const amir = await login('student@skillbridge.dev');

    const all = (await amir.get('/api/me/applications')).body.data;

    expect(all.map((a: { status: string; project: { company: { name: string } } }) => `${a.project.company.name}:${a.status}`)).toEqual([
      'Stripe:in_progress',
      'Vercel:applied',
      'Brex:submitted',
      'Supabase:completed',
      'DataPulse Analytics:completed',
      'TechFlow Solutions:completed',
    ]);
    expect(all[0]).toMatchObject({
      source: 'marketplace',
      acceptedAt: seedDate('2026-09-22T10:00:00.000Z'),
      dueDate: seedDate('2026-10-20'),
      revisionCount: 0,
      decisionReason: '',
    });
    expect(all[2].submission.linkUrl).toBe('https://github.com/amir-zh/brex-dashboard-viz');
    expect(all[3].review).toMatchObject({
      rating: 4.8,
      verifiedSkills: ['Python', 'FastAPI', 'PostgreSQL'],
      certificateCode: certificateCode('amir-supabase-docs'),
    });
  });

  it("matches Alex's skill passport", async () => {
    const alex = await login('alex@skillbridge.dev');
    const me = (await alex.get('/api/auth/me')).body.data.user;

    const passport = (await request(ctx.app).get(`/api/students/${me.id}/passport`)).body.data;

    expect(passport.profile).toMatchObject({ fullName: 'Alex Mercer', university: 'Stanford University' });
    expect(passport.verifiedSkills).toEqual([
      { name: 'React & TypeScript', projectCount: 3, matchPercent: 90 },
      { name: 'UI Design & Prototyping', projectCount: 2, matchPercent: 75 },
      { name: 'REST API Integration', projectCount: 1, matchPercent: 50 },
    ]);
    expect(passport.stats.completedProjects).toBe(3);
  });

  it('seeds the demo notifications', async () => {
    const amir = (await (await login('student@skillbridge.dev')).get('/api/notifications')).body.data;
    expect(amir.unreadCount).toBe(2);
    expect(amir.items).toMatchObject([
      { message: 'Stripe invited you to Customer Success Automation Workflow Map', link: '/my-projects?tab=invitations', readAt: null },
      {
        message: 'Stripe accepted your application for UI Redesign for Mobile E-Commerce checkout flow',
        link: '/my-projects?tab=active',
        readAt: null,
      },
      { message: 'Supabase verified your skills: Python, FastAPI, PostgreSQL', link: '/passport' },
    ]);
    expect(amir.items[2].readAt).not.toBeNull();

    const sarah = (await (await login('company@skillbridge.dev')).get('/api/notifications')).body.data;
    expect(sarah.unreadCount).toBe(4);
    expect(sarah.items.map((n: { message: string }) => n.message)).toEqual([
      'New message from Amir Zhanseitov about UI Redesign for Mobile E-Commerce checkout flow',
      'New message from Johnathan Higgins about UI Redesign for Mobile E-Commerce checkout flow',
      'Johnathan Higgins applied to UI Redesign for Mobile E-Commerce checkout flow',
      'Emily Zhao applied to Customer Success Automation Workflow Map',
      'Madina Karimova declined your invitation to UI Redesign for Mobile E-Commerce checkout flow',
    ]);
    expect(sarah.items[0].link).toBe(`/messages?application=${applicationId('amir-stripe-checkout')}`);
    expect(sarah.items[2].link).toMatch(/^\/company\/projects\/[0-9a-f-]{36}$/);
    expect(sarah.items[4].readAt).not.toBeNull();
  });

  it('reports unreadMessages = 2 for Sarah and 0 for Amir on GET /api/notifications', async () => {
    const sarah = (await (await login('company@skillbridge.dev')).get('/api/notifications')).body.data;
    expect(sarah.unreadMessages).toBe(2);
    expect(sarah.unreadMessages).toBe((await unreadThreads('company', 'c.owner_id', userId('sarah'))).length);

    const amir = (await (await login('student@skillbridge.dev')).get('/api/notifications')).body.data;
    expect(amir.unreadMessages).toBe(0);
  });

  it('seeds the v0.0.2 extras: discoverability, invitations, shortlist and message threads', async () => {
    const discoverable = await ctx.db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM student_profiles sp JOIN users u ON u.id = sp.user_id WHERE u.is_demo AND sp.is_discoverable`,
    );
    expect(discoverable.rows[0]?.n).toBe(16);

    const today = todayIsoDate();
    const pending = await ctx.db.query<{ id: string }>(
      `SELECT i.id FROM project_invitations i JOIN projects p ON p.id = i.project_id
       WHERE p.company_id = $1 AND i.status = 'pending' AND i.expires_on >= $2 AND p.deadline >= $2 AND p.status = 'open'
       ORDER BY i.created_at DESC`,
      [companyId('stripe'), today],
    );
    expect(pending.rows.map((row) => row.id)).toEqual([invitationId('stripe-cs-amir'), invitationId('stripe-checkout-alex')]);

    const shortlist = await ctx.db.query<{ n: number }>('SELECT count(*)::int AS n FROM company_shortlist WHERE company_id = $1', [
      companyId('stripe'),
    ]);
    expect(shortlist.rows[0]?.n).toBe(4);

    expect(await unreadThreads('company', 'c.owner_id', userId('sarah'))).toEqual(
      [applicationId('amir-stripe-checkout'), applicationId('johnathan-stripe-checkout')].sort(),
    );
    expect(await unreadThreads('student', 'a.student_id', userId('amir'))).toEqual([]);

    const events = await ctx.db.query<{ type: string }>(
      'SELECT type FROM application_events WHERE application_id = $1 ORDER BY created_at',
      [applicationId('amir-stripe-checkout')],
    );
    expect(events.rows.map((row) => row.type)).toEqual(['applied', 'accepted']);
  });

  it('lets every generated student sign in with the demo password', async () => {
    await login('student01@skillbridge.dev');
    await login('student20@skillbridge.dev');
  });

  it('keeps closed projects off the marketplace but reachable by id', async () => {
    const { rows } = await ctx.db.query<{ id: string }>(`SELECT id FROM projects WHERE status = 'closed'`);
    expect(rows).toHaveLength(3);
    const res = await request(ctx.app).get(`/api/projects/${rows[0]?.id}`);
    expect(res.body.data.status).toBe('closed');
  });

  it('is deterministic: re-seeding produces the same ids and certificate codes', async () => {
    const before = await projectIds();
    const codes = await certificateCodes();
    await resetDb(ctx.db);
    await seedDatabase(ctx.db);
    expect(await projectIds()).toEqual(before);
    expect(await certificateCodes()).toEqual(codes);
    expect(codes.every((code) => /^[0-9A-F]{12}$/.test(code))).toBe(true);
  });
});
