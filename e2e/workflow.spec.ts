import { expect, test, type APIRequestContext, type APIResponse, type Page } from '@playwright/test';
import { applyViaApi, createCompanyWithProject, createStudent, WEB_URL } from './helpers';

/**
 * v0.0.2 workflow (T5): the company side runs through the API (its UI is covered by the hiring spec), the student
 * side through My Projects.
 */

const ORIGIN = { Origin: WEB_URL } as const;
const CHANGE_NOTE = 'Please add the mobile breakpoints and a short test report.';
const FIRST_LINK = 'https://github.com/mia/checkout-audit';
const SECOND_LINK = 'https://github.com/mia/checkout-audit-v2';

async function expectOk(response: Promise<APIResponse>): Promise<void> {
  const res = await response;
  expect(res.status(), await res.text()).toBe(200);
}

function companyAction(company: APIRequestContext, applicationId: string, action: string, data: object = {}) {
  return expectOk(company.post(`/api/applications/${applicationId}/${action}`, { data, headers: ORIGIN }));
}

function rowOf(page: Page, title: string) {
  return page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: title }) });
}

test('company requests changes → the student resubmits from the banner → company reviews → completed', async ({ browser }) => {
  const companyContext = await browser.newContext();
  const studentContext = await browser.newContext();
  const company = companyContext.request;
  const student = await studentContext.newPage();
  const { companyName, project } = await createCompanyWithProject(company, { project: { skills: ['Figma', 'User Testing'] } });
  await createStudent(student.request, { fullName: 'Mia Chen' });
  const applicationId = await applyViaApi(student.request, project.id);
  await companyAction(company, applicationId, 'accept');

  // 1. In progress with a due date; the student submits the first version.
  await student.goto('/my-projects?tab=active');
  const row = rowOf(student, project.title);
  await expect(row.getByText('Due', { exact: true })).toBeVisible();
  await expect(row.getByText(/· 14 days left/)).toBeVisible();
  await row.getByRole('button', { name: 'Submit Deliverables' }).click();
  const submitDialog = student.getByRole('dialog', { name: 'Submit deliverables' });
  await submitDialog.getByLabel('Link to your work').fill(FIRST_LINK);
  await submitDialog.getByRole('button', { name: 'Submit deliverables' }).click();
  await expect(student.getByText(`Deliverables submitted to ${companyName}`)).toBeVisible();

  // 2. The company asks for changes: the row is back in progress with a warning banner and "Resubmit".
  await companyAction(company, applicationId, 'request-changes', { note: CHANGE_NOTE });
  await student.goto('/my-projects?tab=active');
  const banner = row.getByRole('region', { name: `Changes requested by ${companyName}` });
  await expect(banner).toContainText('Round 1 of 2');
  await expect(banner).toContainText(CHANGE_NOTE);
  await row.getByRole('button', { name: 'Resubmit' }).click();
  const resubmitDialog = student.getByRole('dialog', { name: 'Resubmit deliverables' });
  await expect(resubmitDialog.getByText(`${companyName} asked for changes`)).toBeVisible();
  await expect(resubmitDialog.getByLabel('Link to your work')).toHaveValue(FIRST_LINK);
  await resubmitDialog.getByLabel('Link to your work').fill(SECOND_LINK);
  await resubmitDialog.getByRole('button', { name: 'Resubmit' }).click();
  await expect(student.getByText(`Deliverables resubmitted to ${companyName}`)).toBeVisible();
  await expect(student.getByRole('heading', { name: project.title })).toHaveCount(0);

  // 3. The company is told about the resubmission and reviews the new version.
  const notifications = await (await company.get('/api/notifications')).json();
  expect(notifications.data.items[0].message).toBe(`Mia Chen resubmitted deliverables for ${project.title}`);
  const applicant = await (await company.get(`/api/applications/${applicationId}`)).json();
  expect(applicant.data.application).toMatchObject({ status: 'submitted', revisionCount: 1, submission: { linkUrl: SECOND_LINK } });
  await companyAction(company, applicationId, 'review', {
    rating: 5,
    feedback: 'Great second iteration, the breakpoints are spot on.',
    verifiedSkills: ['figma'],
  });

  // 4. Completed, with the verified skill on the passport.
  await student.goto('/my-projects?tab=completed');
  await expect(rowOf(student, project.title).getByText('Completed', { exact: true })).toBeVisible();
  await student.goto('/passport');
  await expect(student.getByText('Figma').first()).toBeVisible();
  await expect(student.getByText(/Great second iteration/)).toBeVisible();

  const events = await (await student.request.get(`/api/applications/${applicationId}/events`)).json();
  expect(events.data.map((event: { type: string }) => event.type)).toEqual([
    'applied',
    'accepted',
    'submitted',
    'changes_requested',
    'resubmitted',
    'reviewed',
  ]);

  await companyContext.close();
  await studentContext.close();
});

test('the student leaves work in progress; the row stays under All as "Left"', async ({ browser }) => {
  const companyContext = await browser.newContext();
  const studentContext = await browser.newContext();
  const company = companyContext.request;
  const student = await studentContext.newPage();
  const { companyName, project } = await createCompanyWithProject(company);
  await createStudent(student.request, { fullName: 'Leo Grant' });
  const applicationId = await applyViaApi(student.request, project.id);
  await companyAction(company, applicationId, 'accept');

  await student.goto('/my-projects?tab=active');
  const row = rowOf(student, project.title);
  await row.getByRole('button', { name: `More actions for ${project.title}` }).click();
  await student.getByRole('button', { name: 'Leave project' }).click();
  const dialog = student.getByRole('dialog', { name: 'Leave this project?' });
  await expect(dialog).toContainText(`${companyName} will be notified`);
  await dialog.getByLabel('Reason (optional)').fill('Exams came up this month.');
  await dialog.getByRole('button', { name: 'Leave project' }).click();
  await expect(student.getByText('You left the project')).toBeVisible();

  await student.goto('/my-projects?tab=all');
  await expect(rowOf(student, project.title).getByText('Left', { exact: true })).toBeVisible();
  const notifications = await (await company.get('/api/notifications')).json();
  expect(notifications.data.items[0].message).toBe(`Leo Grant left ${project.title}`);

  await companyContext.close();
  await studentContext.close();
});
