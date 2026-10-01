import { expect, test, type APIRequestContext, type PlaywrightWorkerArgs } from '@playwright/test';
import { applyViaApi, createCompanyWithProject, createStudent, WEB_URL } from './helpers';

/**
 * Compare applicants (v0.0.2 feature 8, track W2B): the company ticks two of three new applicants, compares them
 * side by side in an accessible table and accepts one from the modal. Every account is created through the API.
 */

type Playwright = PlaywrightWorkerArgs['playwright'];

interface Student {
  readonly request: APIRequestContext;
  readonly fullName: string;
}

async function applicantFor(playwright: Playwright, projectId: string, fullName: string, skills: readonly string[]): Promise<Student> {
  const request = await playwright.request.newContext({ baseURL: WEB_URL });
  await createStudent(request, { fullName, profile: { skills, university: 'Stanford University' } });
  await applyViaApi(request, projectId, `Hi, I am ${fullName}. I have run moderated usability tests on two checkout flows.`);
  return { request, fullName };
}

interface ApplicantStatusRow {
  readonly status: string;
  readonly student: { readonly fullName: string };
}

test('Sarah compares two applicants side by side and accepts one from the comparison', async ({ page, playwright }) => {
  const company = await createCompanyWithProject(page.request, { project: { skills: ['Figma', 'User Testing'] } });
  const projectId = company.project.id;
  const students = [
    await applicantFor(playwright, projectId, 'Mia Match', ['Figma', 'User Testing']),
    await applicantFor(playwright, projectId, 'Noah Partial', ['Figma']),
    await applicantFor(playwright, projectId, 'Omar Other', ['Cooking']),
  ];

  await page.goto(`/company/projects/${projectId}`);
  const newApplications = page.getByRole('region', { name: 'New applications' });
  await expect(newApplications.locator('a[href*="/passport"]')).toHaveCount(3);
  await expect(page.getByRole('region', { name: 'Compare selection' })).toHaveCount(0);

  // The checkbox appears on hover (and on focus / touch screens).
  const miaCard = newApplications.getByRole('listitem').filter({ hasText: 'Mia Match' });
  await miaCard.hover();
  await miaCard.getByRole('checkbox', { name: 'Compare Mia Match' }).check();
  const bar = page.getByRole('region', { name: 'Compare selection' });
  await expect(bar.getByText('1 selected')).toBeVisible();
  await expect(bar.getByRole('button', { name: 'Compare' })).toBeDisabled();
  await newApplications.getByRole('checkbox', { name: 'Compare Noah Partial' }).check();
  await expect(bar.getByText('2 selected')).toBeVisible();

  await bar.getByRole('button', { name: 'Compare' }).click();
  const dialog = page.getByRole('dialog', { name: 'Compare applicants' });
  const table = dialog.getByRole('table', { name: /Comparing 2 applicants/ });
  await expect(table.getByRole('columnheader').getByRole('link')).toHaveText(['Mia Match', 'Noah Partial']);
  await expect(table.getByRole('rowheader', { name: 'User Testing' })).toBeVisible();
  const matchCells = table.getByRole('row').filter({ has: page.getByRole('rowheader', { name: 'Match' }) }).getByRole('cell');
  await expect(matchCells).toHaveText(['40% matchBest in this row', '20% match']);

  await dialog.getByRole('button', { name: 'Accept Application from Mia Match' }).click();
  await expect(page.getByText('Mia Match can start working now')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Accept Application from Mia Match' })).toHaveCount(0);
  await expect(dialog.getByText('Accepted', { exact: true })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Accept Application from Noah Partial' })).toBeEnabled();

  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('region', { name: 'In progress' }).locator('a[href*="/passport"]')).toHaveText(['Mia Match']);
  await expect(newApplications.locator('a[href*="/passport"]')).toHaveText(['Omar Other', 'Noah Partial']);
  await expect(bar.getByText('2 selected')).toBeVisible();

  const res = await page.request.get(`/api/company/projects/${projectId}`);
  const { applicants } = ((await res.json()) as { data: { applicants: readonly ApplicantStatusRow[] } }).data;
  const statusOf = (name: string) => applicants.find((applicant) => applicant.student.fullName === name)?.status;
  expect([statusOf('Mia Match'), statusOf('Noah Partial'), statusOf('Omar Other')]).toEqual(['in_progress', 'applied', 'applied']);

  await Promise.all(students.map((student) => student.request.dispose()));
});
