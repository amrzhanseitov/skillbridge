import type { Server } from 'node:http';
import type request from 'supertest';
import { expect } from 'vitest';
import type { Db } from '../src/db/pool.js';
import { addDays, todayIsoDate } from '../src/lib/dates.js';
import { ORIGIN, registerAgent } from './helpers.js';

export * from './builders.js';

export type Agent = ReturnType<typeof request.agent>;

export interface Actor {
  readonly agent: Agent;
  readonly user: { readonly id: string; readonly fullName: string; readonly company: { id: string; name: string } | null };
}

export type Json = Record<string, unknown>;

/** A local calendar date `days` away from today, as the API expects deadlines. */
export function dateFromToday(days: number): string {
  return addDays(todayIsoDate(), days);
}

export function projectInput(overrides: Json = {}): Json {
  return {
    title: 'Checkout flow redesign',
    category: 'Design / UX Research',
    description: 'Rethink our mobile checkout experience and validate it with real users.',
    skills: ['Figma', 'User Testing', 'Prototyping'],
    deliverables: ['Audit of the current flow', 'Interactive high-fidelity prototype'],
    durationWeeks: 4,
    deadline: dateFromToday(30),
    workFormat: 'remote',
    location: '',
    isPaid: true,
    stipendUsd: 1200,
    ...overrides,
  };
}

export async function signUpCompany(app: Server, companyName = 'Acme Labs', fullName = 'Dana Lee'): Promise<Actor> {
  const { agent, user } = await registerAgent(app, { role: 'company', companyName, fullName });
  return { agent, user };
}

export async function signUpStudent(app: Server, fullName = 'Alex Johnson'): Promise<Actor> {
  const { agent, user } = await registerAgent(app, { role: 'student', fullName });
  return { agent, user };
}

export async function postProject(company: Actor, overrides: Json = {}): Promise<Json & { id: string }> {
  const res = await company.agent.post('/api/company/projects').set('Origin', ORIGIN).send(projectInput(overrides));
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body.data.project;
}

export async function applyTo(
  student: Actor,
  projectId: string,
  motivation = 'I would love to work on this.',
): Promise<Json & { id: string; status: string }> {
  const res = await student.agent
    .post(`/api/projects/${projectId}/applications`)
    .set('Origin', ORIGIN)
    .send({ motivation });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body.data.application;
}

export function post(actor: Actor, path: string, body: Json = {}) {
  return actor.agent.post(path).set('Origin', ORIGIN).send(body);
}

export function patch(actor: Actor, path: string, body: Json = {}) {
  return actor.agent.patch(path).set('Origin', ORIGIN).send(body);
}

export const submissionInput = {
  linkUrl: 'https://github.com/alex/checkout-redesign',
  notes: 'Prototype and usability report are in the repository README.',
};

export const reviewInput = {
  rating: 4.8,
  feedback: 'Excellent research and a polished prototype.',
  verifiedSkills: ['Figma', 'User Testing'],
};

type Stage = 'in_progress' | 'submitted' | 'completed' | 'declined';

/** Moves an `applied` application forward through the workflow via the API. */
export async function advanceTo(
  stage: Stage,
  actors: { readonly company: Actor; readonly student: Actor },
  applicationId: string,
  review: Json = reviewInput,
): Promise<void> {
  const expectOk = (res: { status: number; body: unknown }) => expect(res.status, JSON.stringify(res.body)).toBe(200);
  if (stage === 'declined') {
    expectOk(await post(actors.company, `/api/applications/${applicationId}/decline`));
    return;
  }
  expectOk(await post(actors.company, `/api/applications/${applicationId}/accept`));
  if (stage === 'in_progress') return;
  expectOk(await post(actors.student, `/api/applications/${applicationId}/submission`, submissionInput));
  if (stage === 'submitted') return;
  expectOk(await post(actors.company, `/api/applications/${applicationId}/review`, review));
}

export interface CompanyRowInput {
  readonly name: string;
  readonly ownerId?: string | null;
  readonly industry?: string;
  readonly logoUrl?: string | null;
  readonly isVerified?: boolean;
}

export async function insertCompany(db: Db, input: CompanyRowInput): Promise<string> {
  const { rows } = await db.query<{ id: string }>(
    `INSERT INTO companies (name, owner_id, industry, description, website, logo_url, is_verified)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [
      input.name,
      input.ownerId ?? null,
      input.industry ?? 'Software',
      `${input.name} builds useful software.`,
      'https://example.com',
      input.logoUrl ?? null,
      input.isVerified ?? true,
    ],
  );
  return rows[0]?.id ?? '';
}

export interface ProjectRowInput {
  readonly companyId: string;
  readonly title: string;
  readonly category?: string;
  readonly skills?: readonly string[];
  readonly durationWeeks?: number;
  readonly deadline?: string;
  readonly workFormat?: 'remote' | 'onsite' | 'hybrid';
  readonly location?: string;
  readonly isPaid?: boolean;
  readonly stipendUsd?: number | null;
  readonly status?: 'open' | 'closed';
  /** Minutes before now, used to control "newest first" ordering. */
  readonly ageMinutes?: number;
}

export async function insertProject(db: Db, input: ProjectRowInput): Promise<string> {
  const isPaid = input.isPaid ?? true;
  const { rows } = await db.query<{ id: string }>(
    `INSERT INTO projects (company_id, title, category, description, skills, deliverables, duration_weeks,
                           deadline, work_format, location, is_paid, stipend_usd, status, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, now() - make_interval(mins => $14))
     RETURNING id`,
    [
      input.companyId,
      input.title,
      input.category ?? 'Engineering',
      `${input.title}: a realistic micro-project description for tests.`,
      input.skills ?? ['TypeScript'],
      ['A working deliverable'],
      input.durationWeeks ?? 4,
      input.deadline ?? dateFromToday(30),
      input.workFormat ?? 'remote',
      input.location ?? '',
      isPaid,
      isPaid ? (input.stipendUsd ?? 1000) : null,
      input.status ?? 'open',
      input.ageMinutes ?? 0,
    ],
  );
  return rows[0]?.id ?? '';
}

export const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

/** ApplicationWorkflowFields (v0.0.2), part of both MyApplication and CompanyApplicant. */
export const WORKFLOW_KEYS = ['acceptedAt', 'decisionReason', 'dueDate', 'lastChangeRequest', 'revisionCount', 'source'];
export const MY_APPLICATION_KEYS = [
  ...['createdAt', 'id', 'motivation', 'project', 'review', 'status', 'submission', 'updatedAt'],
  ...WORKFLOW_KEYS,
].sort();
export const APPLICANT_KEYS = [
  ...['createdAt', 'id', 'motivation', 'project', 'review', 'status', 'student', 'submission', 'updatedAt'],
  ...WORKFLOW_KEYS,
].sort();

export interface World {
  readonly company: Actor;
  readonly student: Actor;
  readonly project: { readonly id: string; readonly title: string };
}

/** Stripe (owned by Sarah Chen) with one open project, and the student Amir Zhanseitov. */
export async function createWorld(app: Server): Promise<World> {
  const company = await signUpCompany(app, 'Stripe', 'Sarah Chen');
  const student = await signUpStudent(app, 'Amir Zhanseitov');
  const project = await postProject(company, { title: 'UI Redesign for checkout' });
  return { company, student, project: { id: project.id, title: String(project.title) } };
}

/** The id of a company actor's company (throws for students, so a test cannot silently pass ''). */
export function companyOf(actor: Actor): string {
  if (!actor.user.company) throw new Error(`${actor.user.fullName} is not a company user`);
  return actor.user.company.id;
}

export async function notificationsOf(actor: Actor): Promise<Array<{ message: string; link: string }>> {
  const res = await actor.agent.get('/api/notifications');
  return res.body.data.items;
}
