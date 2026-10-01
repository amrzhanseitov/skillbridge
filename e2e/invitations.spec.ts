import { expect, test, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import type { CompanyInvitation } from '../frontend/src/api/types';
import { createCompanyWithProject, createStudent, makeDiscoverable, uniqueTitle, WEB_URL } from './helpers';

/**
 * Direct invitations (T2): a company invites a discoverable student, who accepts and starts at once, or declines
 * with a reason; the company cancels a pending one. Every company, student and project is created through the API.
 */

async function twoPages(browser: Browser): Promise<{ company: Page; student: Page }> {
  const company = await (await browser.newContext()).newPage();
  const student = await (await browser.newContext()).newPage();
  return { company, student };
}

/** The signed-in company invites a student through the API. */
async function inviteViaApi(request: APIRequestContext, projectId: string, studentId: string, message: string) {
  const res = await request.post(`/api/company/projects/${projectId}/invitations`, {
    data: { studentId, message },
    headers: { Origin: WEB_URL },
  });
  expect(res.status(), await res.text()).toBe(201);
  return ((await res.json()) as { data: { invitation: CompanyInvitation } }).data.invitation;
}

test('a company invites a discoverable student, who accepts and starts right away', async ({ browser }) => {
  const { company, student } = await twoPages(browser);
  const { companyName, project } = await createCompanyWithProject(company.request, {
    fullName: 'Riley Park',
    project: { title: uniqueTitle('E2E CS Automation Workflow Map'), skills: ['Python', 'Zapier'] },
  });
  const { user } = await createStudent(student.request, {
    fullName: 'Lena Ortiz',
    profile: { headline: 'Ops automation student', skills: ['Python'] },
  });
  await makeDiscoverable(student.request);

  // 1. The company invites her from her profile.
  await company.goto(`/students/${user.id}`);
  await company.getByRole('button', { name: 'Invite to project' }).click();
  const dialog = company.getByRole('dialog', { name: 'Invite Lena Ortiz' });
  await expect(dialog.getByRole('combobox', { name: 'Project' })).toHaveValue(project.id);
  await expect(dialog.getByRole('textbox', { name: 'Message' })).toHaveValue(/^Hi Lena, /);
  await expect(dialog.getByText('0 of 5 pending invitations · 0 of 20 sent in the last 24 hours')).toBeVisible();
  await expect(dialog.getByText('If they accept, the project starts immediately.')).toBeVisible();
  await dialog.getByRole('textbox', { name: 'Message' }).fill('Hi Lena, your automation work is exactly what we need. Join us?');
  await dialog.getByRole('button', { name: 'Send invitation' }).click();
  await expect(company.getByText('Invitation sent to Lena Ortiz')).toBeVisible();

  // 2. She sees "Invitations 1" and accepts from the card.
  await student.goto('/my-projects');
  await student.getByRole('link', { name: 'Invitations 1' }).click();
  const card = student.getByRole('article', { name: project.title });
  await expect(card.getByText('Not verified yet')).toBeVisible();
  await expect(card.getByText('Never share passwords or pay to get a project.', { exact: false })).toBeVisible();
  await expect(card.getByText('Hi Lena, your automation work is exactly what we need. Join us?')).toBeVisible();
  await expect(card.getByText(`— Riley Park, ${companyName}`)).toBeVisible();
  await card.getByRole('button', { name: 'Accept & start' }).click();
  await student.getByRole('dialog').getByRole('button', { name: 'Accept & start' }).click();
  await expect(student.getByText(`You're in! ${project.title} has started`)).toBeVisible();
  await expect(card.getByRole('button', { name: `Say hi to ${companyName}` })).toBeVisible();

  // 3. The Active tab shows the project in progress, marked as invited.
  await student.goto('/my-projects?tab=active');
  const row = student.getByRole('listitem').filter({ hasText: project.title });
  await expect(row.getByText('In Progress')).toBeVisible();
  await expect(row.getByText('Invited', { exact: true })).toBeVisible();

  // 4. The company's project page lists her in progress.
  await company.goto(`/company/projects/${project.id}`);
  await expect(company.getByRole('region', { name: 'In progress' }).getByText('Lena Ortiz')).toBeVisible();
});

test('a student accepts from the project page and says hi from the toast', async ({ browser }) => {
  const { company, student } = await twoPages(browser);
  const { companyName, project } = await createCompanyWithProject(company.request, {
    project: { title: uniqueTitle('E2E Onboarding Email Audit') },
  });
  const { user } = await createStudent(student.request, { fullName: 'Noah Kim' });
  await makeDiscoverable(student.request);
  await inviteViaApi(company.request, project.id, user.id, 'Hi Noah, want to audit our onboarding emails?');

  // 1. The banner replaces Apply on the project page.
  await student.goto(`/projects/${project.id}`);
  const banner = student.getByRole('region', { name: `${companyName} invited you` });
  await expect(banner.getByText('Hi Noah, want to audit our onboarding emails?')).toBeVisible();
  await banner.getByRole('button', { name: 'Accept & start' }).click();
  await student.getByRole('dialog').getByRole('button', { name: 'Accept & start' }).click();

  // 2. The toast carries the next step, whatever the page shows after its refetch.
  const toast = student.locator('[data-sonner-toast]').filter({ hasText: `You're in! ${project.title} has started` });
  await toast.getByRole('button', { name: `Say hi to ${companyName}` }).click();
  await expect(student).toHaveURL(/\/messages\?application=[0-9a-f-]{36}$/);
  await expect(student.getByRole('heading', { name: 'Messages' })).toBeAttached();
});

test('a student declines with a reason; the company cancels another pending invitation', async ({ browser }) => {
  const { company, student } = await twoPages(browser);
  const { project } = await createCompanyWithProject(company.request, {
    project: { title: uniqueTitle('E2E Checkout Research Sprint') },
  });
  const first = await createStudent(student.request, { fullName: 'Omar Haddad' });
  await makeDiscoverable(student.request);
  await inviteViaApi(company.request, project.id, first.user.id, 'Hi Omar, want to join our research sprint?');

  // 1. Omar declines: busy, and never again from this company.
  await student.goto('/my-projects?tab=invitations');
  await student.getByRole('article', { name: project.title }).getByRole('button', { name: 'Decline' }).click();
  const dialog = student.getByRole('dialog', { name: 'Decline this invitation?' });
  await dialog.getByRole('button', { name: "I'm too busy right now" }).click();
  await dialog.getByRole('checkbox', { name: /invite me again/ }).check();
  await dialog.getByRole('button', { name: 'Decline invitation' }).click();
  await expect(student.getByText('Invitation declined')).toBeVisible();
  await expect(student.getByRole('article', { name: project.title }).getByText('Declined')).toBeVisible();

  // 2. A second student is invited; the company cancels from the project page.
  const secondContext = await browser.newContext();
  const second = await createStudent(secondContext.request, { fullName: 'Priya Nair' });
  await makeDiscoverable(secondContext.request);
  await inviteViaApi(company.request, project.id, second.user.id, 'Hi Priya, join us?');

  await company.goto(`/company/projects/${project.id}`);
  const invited = company.getByRole('region', { name: 'Invited' });
  await expect(invited.getByText('Omar Haddad')).toBeVisible();
  await expect(invited.getByText('Reason: Too busy right now')).toBeVisible();
  await invited.getByRole('button', { name: 'Cancel invitation for Priya Nair' }).click();
  await company.getByRole('dialog').getByRole('button', { name: 'Cancel invitation' }).click();
  await expect(company.getByText('Invitation to Priya Nair cancelled')).toBeVisible();
  await expect(invited.getByText('Priya Nair')).toHaveCount(0);

  // 3. Priya sees it as withdrawn by the company.
  const priya = await secondContext.newPage();
  await priya.goto('/my-projects?tab=invitations');
  await expect(priya.getByRole('article', { name: project.title }).getByText('Withdrawn by company')).toBeVisible();
});
