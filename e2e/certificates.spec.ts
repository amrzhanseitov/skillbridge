import { expect, test, type APIRequestContext, type APIResponse, type Page } from '@playwright/test';
import { applyViaApi, createCompanyWithProject, createStudent, WEB_URL } from './helpers';

/**
 * W2C: verifiable certificates (feature 13) and the activity timeline (feature 15). The workflow runs through the
 * API; the student finds the certificate and the timeline in My Projects, and an anonymous visitor opens the link.
 */

const ORIGIN = { Origin: WEB_URL } as const;
const FEEDBACK = 'Sharp usability findings and a clear, prioritised report. Great work.';

async function expectOk(response: Promise<APIResponse>): Promise<void> {
  const res = await response;
  expect(res.status(), await res.text()).toBe(200);
}

function act(request: APIRequestContext, applicationId: string, action: string, data: object = {}) {
  return expectOk(request.post(`/api/applications/${applicationId}/${action}`, { data, headers: ORIGIN }));
}

function rowOf(page: Page, title: string) {
  return page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: title }) });
}

interface CompletedWork {
  readonly companyName: string;
  readonly projectTitle: string;
}

/** Company + student built through the API: apply → accept → submit → review (4.5, Figma + User Testing). */
async function completeProject(company: APIRequestContext, student: APIRequestContext): Promise<CompletedWork> {
  const { companyName, project } = await createCompanyWithProject(company, { project: { skills: ['Figma', 'User Testing'] } });
  await createStudent(student, { fullName: 'Nora Kim' });
  const applicationId = await applyViaApi(student, project.id);
  await act(company, applicationId, 'accept');
  await act(student, applicationId, 'submission', { linkUrl: 'https://github.com/nora/usability-audit', notes: '' });
  await act(company, applicationId, 'review', { rating: 4.5, feedback: FEEDBACK, verifiedSkills: ['figma', 'User Testing'] });
  return { companyName, projectTitle: project.title };
}

/** The completed row's activity timeline tells the whole story, oldest first. */
async function expectTimeline(student: Page, projectTitle: string): Promise<void> {
  await rowOf(student, projectTitle).getByRole('button', { name: `Activity: ${projectTitle}` }).click();
  const timeline = student.getByRole('dialog', { name: 'Activity' });
  await expect(timeline.getByRole('heading')).toHaveText([
    'Activity',
    'Applied',
    'Accepted, work started',
    'Work submitted',
    'Reviewed, project completed',
  ]);
  await timeline.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(timeline).toBeHidden();
}

/** What an anonymous visitor sees on /verify/:code, including the LinkedIn hand-off. */
async function expectPublicCertificate(visitor: Page, code: string, work: CompletedWork): Promise<void> {
  const card = visitor.getByRole('article', { name: /Verified project certificate/ });
  await expect(card.getByRole('heading', { level: 1, name: 'Nora Kim' })).toBeVisible();
  await expect(card.getByText(work.projectTitle)).toBeVisible();
  await expect(card.getByRole('link', { name: work.companyName })).toBeVisible();
  await expect(card.getByText('4.5 / 5.0')).toBeVisible();
  await expect(card.getByRole('list', { name: 'Verified skills' }).getByRole('listitem')).toHaveText(['Figma', 'User Testing']);
  await expect(card.getByText(FEEDBACK)).toBeVisible();
  await expect(card.getByText(code, { exact: true })).toBeVisible();
  await expect(card.getByText('Verified by SkillBridge')).toBeVisible();
  await expect(visitor).toHaveTitle('Certificate · Nora Kim · SkillBridge');

  const linkedIn = new URL((await visitor.getByRole('link', { name: /Add to LinkedIn/ }).getAttribute('href')) ?? '');
  expect(linkedIn.origin + linkedIn.pathname).toBe('https://www.linkedin.com/profile/add');
  expect(linkedIn.searchParams.get('certId')).toBe(code);
  expect(linkedIn.searchParams.get('organizationName')).toBe('SkillBridge');
  expect(linkedIn.searchParams.get('certUrl')).toBe(`${WEB_URL}/verify/${code}`);
}

test('a reviewed project gets a public certificate: My Projects → certificate → anonymous visitor', async ({ browser }) => {
  const [companyContext, studentContext, visitorContext] = await Promise.all([
    browser.newContext(),
    browser.newContext(),
    browser.newContext(),
  ]);
  const student = await studentContext.newPage();
  const work = await completeProject(companyContext.request, student.request);

  // 1. The student finds the timeline and the certificate on the completed row.
  await student.goto('/my-projects?tab=completed');
  await expectTimeline(student, work.projectTitle);
  await rowOf(student, work.projectTitle).getByRole('link', { name: 'View certificate' }).click();
  await expect(student).toHaveURL(/\/verify\/[0-9A-F]{12}$/);
  const code = student.url().slice(-12);
  await expect(student.getByRole('heading', { level: 1, name: 'Nora Kim' })).toBeVisible();

  // 2. An anonymous visitor (no cookies at all) can verify it; the code is case-insensitive.
  const visitor = await visitorContext.newPage();
  await visitor.goto(`/verify/${code.toLowerCase()}`);
  await expectPublicCertificate(visitor, code, work);

  // 3. The profile is public by default, so the certificate links to the passport, which links back.
  await visitor.getByRole('link', { name: "View Nora's Skill Passport" }).click();
  await expect(visitor).toHaveURL(/\/students\/[0-9a-f-]{36}\/passport$/);
  await expect(visitor.getByRole('link', { name: 'View certificate' })).toHaveAttribute('href', `/verify/${code}`);

  // 4. Printing hides the navigation and the actions: only the certificate goes on paper.
  await visitor.goto(`/verify/${code}`);
  const card = visitor.getByRole('article', { name: /Verified project certificate/ });
  await expect(card).toBeVisible();
  await visitor.emulateMedia({ media: 'print' });
  await expect(visitor.getByRole('banner')).toBeHidden();
  await expect(visitor.getByRole('button', { name: 'Print' })).toBeHidden();
  await expect(card).toBeVisible();

  await Promise.all([companyContext.close(), studentContext.close(), visitorContext.close()]);
});

test('an unknown or malformed certificate code shows "Certificate not found"', async ({ page }) => {
  await page.goto('/verify/0123456789AB');
  await expect(page.getByRole('heading', { name: 'Certificate not found' })).toBeVisible();

  await page.goto('/verify/not-a-code');
  await expect(page.getByRole('heading', { name: 'Certificate not found' })).toBeVisible();
  await page.getByRole('link', { name: 'Browse projects' }).click();
  await expect(page).toHaveURL(/\/projects$/);
});
