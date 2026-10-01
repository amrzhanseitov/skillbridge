import { expect, test, type Page } from '@playwright/test';
import { applyViaApi, createCompanyWithProject, createStudent, loginViaApi } from './helpers';

/** The Messages link in the desktop nav; its accessible name carries the unread dot. */
function messagesNavLink(page: Page, unread: boolean) {
  const nav = page.getByRole('navigation', { name: 'Main' });
  // Chrome may put a space before the sr-only ", unread messages".
  return nav.getByRole('link', { name: unread ? /^Messages\s?, unread messages$/ : /^Messages$/ });
}

test('company writes first, the student sees the dot, opens the thread and replies', async ({ browser }) => {
  const companyContext = await browser.newContext();
  const studentContext = await browser.newContext();
  const company = await companyContext.newPage();
  const student = await studentContext.newPage();

  // Setup through the API: a company with a project and a student who applied to it.
  const { companyName, project } = await createCompanyWithProject(company.request, { fullName: 'Riley Park' });
  await createStudent(student.request, { fullName: 'Noah Brooks' });
  const applicationId = await applyViaApi(student.request, project.id);

  // 1. The company opens the (empty) thread from the inbox and says hello with Enter.
  await company.goto(`/messages?application=${applicationId}`);
  const companyPane = company.getByRole('region', { name: 'Conversation with Noah Brooks' });
  await expect(companyPane.getByRole('heading', { name: 'Start the conversation with Noah' })).toBeVisible();
  const companyBox = companyPane.getByRole('textbox', { name: 'Message to Noah Brooks' });
  await companyBox.fill('Hi Noah, thanks for applying! Can you start on Monday?');
  await companyBox.press('Enter');
  await expect(companyPane.getByRole('log').getByText('Can you start on Monday?')).toBeVisible();
  await expect(companyBox).toHaveValue('');

  // 2. The student sees the unread dot in the nav and a notification without the message body.
  await student.goto('/projects');
  await expect(messagesNavLink(student, true)).toBeVisible();
  await student.getByRole('button', { name: /^Notifications, \d+ unread$/ }).click();
  await expect(student.getByRole('button', { name: new RegExp(`New message from ${companyName} about`) })).toBeVisible();
  await expect(student.getByText('Can you start on Monday?')).toHaveCount(0);
  await student.keyboard.press('Escape');

  // 3. The inbox lists the thread as unread; opening it clears the dot.
  await messagesNavLink(student, true).click();
  const thread = student.getByRole('navigation', { name: 'Conversations' }).getByRole('link', { name: new RegExp(companyName) });
  await expect(thread).toContainText('1 unread');
  await thread.click();
  const studentPane = student.getByRole('region', { name: `Conversation with ${companyName}` });
  await expect(studentPane.getByRole('log').getByText('Can you start on Monday?')).toBeVisible();
  await expect(studentPane.getByText('Never share passwords or pay to get a project.')).toBeVisible();
  await expect(messagesNavLink(student, false)).toBeVisible();

  // 4. The student replies; the company sees the reply in its inbox.
  const studentBox = studentPane.getByRole('textbox', { name: `Message to ${companyName}` });
  await studentBox.fill('Yes, Monday works. See you then!');
  await studentBox.press('Enter');
  await expect(studentPane.getByRole('log').getByText('Monday works')).toBeVisible();

  await company.goto('/messages');
  const companyThread = company.getByRole('navigation', { name: 'Conversations' }).getByRole('link', { name: /Noah Brooks/ });
  await expect(companyThread).toContainText('1 unread');
  await companyThread.click();
  await expect(companyPane.getByRole('log').getByText('Monday works')).toBeVisible();

  await companyContext.close();
  await studentContext.close();
});

test('a seeded applicant waits for the company to reply (read-only composer)', async ({ page }) => {
  await loginViaApi(page.request, 'johnathan@skillbridge.dev');
  await page.goto('/messages');
  await page.getByRole('navigation', { name: 'Conversations' }).getByRole('link', { name: /Stripe/ }).click();
  const pane = page.getByRole('region', { name: 'Conversation with Stripe' });
  await expect(pane.getByRole('log').getByText(/recruit participants on campus/)).toBeVisible();
  await expect(pane.getByRole('status')).toHaveText('Wait for Stripe to reply before sending another message');
  await expect(pane.getByRole('textbox')).toHaveCount(0);
});
