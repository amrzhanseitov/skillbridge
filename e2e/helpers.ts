import { expect, type APIRequestContext, type APIResponse, type Page } from '@playwright/test';
import type {
  AuthUser,
  CreateProjectInput,
  ProjectDetails,
  StudentProfilePayload,
  StudentVisibility,
  UpdateProfileInput,
  UpdateVisibilityInput,
} from '../frontend/src/api/types';

/**
 * Shared e2e helpers. Every spec builds its own company, students and projects through the API (and only reads the
 * seed), so specs never depend on each other or on the order they run in.
 *
 * Pass `context.request` (or `page.request`) of a browser context: the session cookie set by these calls is then
 * shared with that context's pages, so `page.goto(...)` is already signed in.
 */

export const DEMO_PASSWORD = 'skillbridge';
/** Same default and variable as playwright.config.ts, so parallel tracks can run on their own ports. */
export const WEB_URL = `http://localhost:${process.env.E2E_WEB_PORT || '5174'}`;
/** State-changing requests must carry an allowed Origin. */
const ORIGIN_HEADERS = { Origin: WEB_URL } as const;

export function uniqueEmail(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}@e2e.test`;
}

/** A title that stays unique across runs against the same database. */
export function uniqueTitle(base: string): string {
  return `${base} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

/** YYYY-MM-DD, `days` from today (local time, like the API's todayIsoDate). */
export function isoDateFromToday(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export async function loginViaUi(page: Page, email: string, password = DEMO_PASSWORD): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

interface RegisterBody {
  readonly fullName: string;
  readonly email: string;
  readonly password?: string;
  readonly role: 'student' | 'company';
  readonly companyName?: string;
}

async function dataOf<T>(res: APIResponse, status: number): Promise<T> {
  const text = await res.text();
  expect(res.status(), text).toBe(status);
  return (JSON.parse(text) as { data: T }).data;
}

/** Registers through the API; the request context now carries the new user's session cookie. */
export async function registerViaApi(request: APIRequestContext, body: RegisterBody): Promise<AuthUser> {
  const res = await request.post('/api/auth/register', {
    data: { password: DEMO_PASSWORD, ...body },
    headers: ORIGIN_HEADERS,
  });
  return (await dataOf<{ user: AuthUser }>(res, 201)).user;
}

/** Signs in through the API (e.g. as a seeded demo account); the request context carries the session. */
export async function loginViaApi(request: APIRequestContext, email: string, password = DEMO_PASSWORD): Promise<AuthUser> {
  const res = await request.post('/api/auth/login', { data: { email, password }, headers: ORIGIN_HEADERS });
  return (await dataOf<{ user: AuthUser }>(res, 200)).user;
}

export interface TestAccount {
  readonly user: AuthUser;
  readonly email: string;
}

/** A new student, optionally with profile fields (skills, headline, university…). */
export async function createStudent(
  request: APIRequestContext,
  options: { readonly fullName?: string; readonly profile?: UpdateProfileInput } = {},
): Promise<TestAccount> {
  const email = uniqueEmail('student');
  const user = await registerViaApi(request, { fullName: options.fullName ?? 'Test Student', email, role: 'student' });
  if (options.profile) {
    const res = await request.patch('/api/me/profile', { data: options.profile, headers: ORIGIN_HEADERS });
    await dataOf<StudentProfilePayload>(res, 200);
  }
  return { user, email };
}

/** Opts the signed-in student in to Talent search and invitations (PATCH /api/me/visibility). */
export async function makeDiscoverable(
  request: APIRequestContext,
  input: UpdateVisibilityInput = {},
): Promise<StudentVisibility> {
  const res = await request.patch('/api/me/visibility', {
    data: { discoverable: true, profileVisibility: 'public', weeklyHours: 10, availableFrom: null, ...input },
    headers: ORIGIN_HEADERS,
  });
  return (await dataOf<{ visibility: StudentVisibility }>(res, 200)).visibility;
}

/** An open project listing with a deadline a month out; override any field. */
export function projectInput(overrides: Partial<CreateProjectInput> = {}): CreateProjectInput {
  return {
    title: uniqueTitle('E2E Checkout Usability Audit'),
    category: 'Design / UX Research',
    description: 'Audit our checkout flow, run five usability sessions and propose three prioritised fixes.',
    skills: ['Figma', 'User Testing'],
    deliverables: ['Usability report with prioritised fixes'],
    durationWeeks: 2,
    deadline: isoDateFromToday(30),
    workFormat: 'remote',
    location: '',
    isPaid: true,
    stipendUsd: 500,
    ...overrides,
  };
}

/** Publishes a project as the signed-in company user. */
export async function createProject(
  request: APIRequestContext,
  overrides: Partial<CreateProjectInput> = {},
): Promise<ProjectDetails> {
  const res = await request.post('/api/company/projects', { data: projectInput(overrides), headers: ORIGIN_HEADERS });
  return (await dataOf<{ project: ProjectDetails }>(res, 201)).project;
}

export interface CompanyWithProject extends TestAccount {
  readonly companyName: string;
  readonly project: ProjectDetails;
}

/** A new (unverified) company with one open project. */
export async function createCompanyWithProject(
  request: APIRequestContext,
  options: { readonly companyName?: string; readonly fullName?: string; readonly project?: Partial<CreateProjectInput> } = {},
): Promise<CompanyWithProject> {
  const email = uniqueEmail('company');
  const companyName = options.companyName ?? uniqueTitle('Acme Labs');
  const user = await registerViaApi(request, {
    fullName: options.fullName ?? 'Riley Park',
    email,
    role: 'company',
    companyName,
  });
  const project = await createProject(request, options.project);
  return { user, email, companyName, project };
}

/** The signed-in student applies to a project (POST /api/projects/:id/applications). */
export async function applyViaApi(request: APIRequestContext, projectId: string, motivation = ''): Promise<string> {
  const res = await request.post(`/api/projects/${projectId}/applications`, {
    data: { motivation: motivation || 'I would love to work on this project and have done similar work before.' },
    headers: ORIGIN_HEADERS,
  });
  return (await dataOf<{ application: { id: string } }>(res, 201)).application.id;
}
