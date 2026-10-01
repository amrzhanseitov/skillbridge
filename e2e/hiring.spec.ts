import { expect, test, type APIRequestContext, type Locator, type Page, type PlaywrightWorkerArgs } from '@playwright/test';
import { applyViaApi, createCompanyWithProject, createStudent, isoDateFromToday, WEB_URL } from './helpers';

/**
 * Hiring console (v0.0.2, track T4): ranked applicants, request changes on submitted work, and listing hygiene
 * (extend the deadline, close and decline pending applicants). Every account is created through the API.
 */

const ORIGIN_HEADERS = { Origin: WEB_URL } as const;

interface Student {
  readonly request: APIRequestContext;
  readonly fullName: string;
}

type Playwright = PlaywrightWorkerArgs['playwright'];

async function newStudent(playwright: Playwright, fullName: string, skills: readonly string[]): Promise<Student> {
  const request = await playwright.request.newContext({ baseURL: WEB_URL });
  await createStudent(request, { fullName, profile: { skills, university: 'Stanford University' } });
  return { request, fullName };
}

async function postOk(request: APIRequestContext, path: string, data: object = {}): Promise<void> {
  const res = await request.post(path, { data, headers: ORIGIN_HEADERS });
  expect(res.status(), await res.text()).toBe(200);
}

/** Student names of the cards in one applicant group, in display order. */
function namesIn(page: Page, group: string): Locator {
  return page.getByRole('region', { name: group }).locator('a[href*="/passport"]');
}

test('Sarah ranks applicants by best match; the view lives in the URL', async ({ page, playwright }) => {
  const company = await createCompanyWithProject(page.request, { project: { skills: ['Figma', 'User Testing'] } });
  const match = await newStudent(playwright, 'Mia Match', ['Figma', 'User Testing']);
  const other = await newStudent(playwright, 'Nia Other', ['Cooking']);
  await applyViaApi(match.request, company.project.id);
  await applyViaApi(other.request, company.project.id);

  await page.goto(`/company/projects/${company.project.id}`);
  await expect(namesIn(page, 'New applications')).toHaveText(['Nia Other', 'Mia Match']);
  await expect(page.getByText('40% match', { exact: true })).toBeVisible();
  await expect(page.getByText('0% match', { exact: true })).toBeVisible();

  await page.getByRole('radio', { name: 'Best match' }).click();
  await expect(namesIn(page, 'New applications')).toHaveText(['Mia Match', 'Nia Other']);
  await expect(page).toHaveURL(/[?&]sort=match/);

  await page.reload();
  await expect(namesIn(page, 'New applications')).toHaveText(['Mia Match', 'Nia Other']);
  const verifiedOnly = page.getByRole('checkbox', { name: 'Verified only' });
  // The checkbox mirrors the URL, which updates on the router's next tick: click, then wait for the state.
  await verifiedOnly.click();
  await expect(verifiedOnly).toBeChecked();
  await expect(page.getByText('No applicants with verified project skills')).toBeVisible();
  await expect(page).toHaveURL(/[?&]verified=1/);

  await match.request.dispose();
  await other.request.dispose();
});

test('Sarah requests changes on submitted work from the review queue, then sees the resubmission', async ({ page, playwright }) => {
  const company = await createCompanyWithProject(page.request);
  const student = await newStudent(playwright, 'Rae Revise', ['Figma']);
  const applicationId = await applyViaApi(student.request, company.project.id);
  await postOk(page.request, `/api/applications/${applicationId}/accept`);
  const submission = { linkUrl: 'https://github.com/rae/checkout-audit', notes: 'Report in the README.' };
  await postOk(student.request, `/api/applications/${applicationId}/submission`, submission);

  await page.goto('/company');
  await expect(page.getByRole('heading', { name: 'Needs review' })).toBeVisible();
  await page.getByRole('link', { name: "Review Rae Revise's work" }).click();
  await expect(page).toHaveURL(new RegExp(`/company/projects/${company.project.id}`));

  await namesIn(page, 'Needs review').first().waitFor();
  await page.getByRole('button', { name: 'Review & Verify' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Request changes' }).click();
  const changes = page.getByRole('dialog', { name: 'Request changes' });
  await expect(changes.getByText('2 of 2 revisions left')).toBeVisible();
  await changes.getByLabel('What should be improved?').fill('Please add the notes from all five usability sessions.');
  await changes.getByRole('button', { name: 'Send request' }).click();
  await expect(page.getByText('Change request sent to Rae Revise')).toBeVisible();
  await expect(namesIn(page, 'In progress')).toHaveText(['Rae Revise']);
  await expect(page.getByRole('region', { name: 'In progress' }).getByText(/^Due .* left$/)).toBeVisible();

  await postOk(student.request, `/api/applications/${applicationId}/submission`, submission);
  await page.reload();
  const queue = page.getByRole('region', { name: 'Needs review' });
  await expect(queue.getByText(/^Resubmitted/)).toBeVisible();
  await queue.getByRole('button', { name: 'Review & Verify' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Request changes' }).click();
  await expect(page.getByRole('dialog', { name: 'Request changes' }).getByText('1 of 2 revisions left')).toBeVisible();

  await student.request.dispose();
});

test('Sarah extends the deadline, then closes the listing and declines the pending applicant', async ({ page, playwright }) => {
  const company = await createCompanyWithProject(page.request);
  const student = await newStudent(playwright, 'Pat Pending', ['Figma']);
  await applyViaApi(student.request, company.project.id);

  await page.goto(`/company/projects/${company.project.id}`);
  await page.getByRole('button', { name: /^Extend deadline/ }).click();
  const extend = page.getByRole('dialog', { name: 'Extend the deadline' });
  const deadline = isoDateFromToday(60);
  await extend.getByLabel('New deadline').fill(deadline);
  await extend.getByRole('button', { name: 'Save deadline' }).click();
  await expect(page.getByText(/^Deadline moved to /)).toBeVisible();
  const details = await page.request.get(`/api/company/projects/${company.project.id}`);
  expect(((await details.json()) as { data: { project: { deadline: string } } }).data.project.deadline).toBe(deadline);

  await page.getByRole('button', { name: 'Close listing' }).click();
  const close = page.getByRole('dialog', { name: 'Close this listing?' });
  await close.getByLabel(/Also decline 1 pending applicant/).check();
  await close.getByRole('button', { name: 'Close listing' }).click();
  await expect(page.getByText('Listing closed · 1 pending applicant declined')).toBeVisible();
  const declined = page.getByRole('region', { name: 'Declined' });
  await expect(declined.locator('a[href*="/passport"]')).toHaveText(['Pat Pending']);
  await expect(declined.getByText('The company closed this listing')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reopen listing' })).toBeVisible();

  await student.request.dispose();
});
