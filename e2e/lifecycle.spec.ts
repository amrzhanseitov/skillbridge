import { expect, test, type Page } from '@playwright/test';
import { registerViaApi, uniqueEmail } from './helpers';

const PROJECT_TITLE = `Onboarding Email Sequence Audit ${Date.now().toString(36)}`;

async function publishProject(page: Page): Promise<void> {
  // The console header and the empty "Active Project Postings" card both link to the form.
  await page.getByRole('link', { name: 'Create New Project' }).first().click();
  await expect(page.getByRole('heading', { name: 'Publish a Micro-Project' })).toBeVisible();
  await page.getByLabel('Project Title').fill(PROJECT_TITLE);
  await page
    .getByLabel('Detailed Task Description')
    .fill('Audit our five onboarding emails, benchmark them against competitors and propose improved copy.');
  const skills = page.getByPlaceholder('Type skill name and press enter...');
  await skills.fill('Copywriting');
  await skills.press('Enter');
  await skills.fill('Email Marketing');
  await skills.press('Enter');
  const deliverable = page.getByPlaceholder('Add a deliverable and press Enter');
  await deliverable.fill('Audit spreadsheet with open/click benchmarks');
  await deliverable.press('Enter');
  await page.getByLabel('Stipend amount in USD').fill('800');
  await page.getByRole('button', { name: 'Publish Project Listing' }).click();
  await expect(page).toHaveURL(/\/company\/projects\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('heading', { name: PROJECT_TITLE })).toBeVisible();
}

test('company publishes, student delivers, company verifies skills → passport updates', async ({ browser }) => {
  const companyContext = await browser.newContext();
  const studentContext = await browser.newContext();
  const company = await companyContext.newPage();
  const student = await studentContext.newPage();

  // 1. A new company signs up in the UI and publishes a micro-project.
  await company.goto('/signup?role=company');
  await company.getByLabel('Full name').fill('Riley Park');
  await company.getByLabel('Email').fill(uniqueEmail('company'));
  await company.getByLabel('Password', { exact: true }).fill('correct-horse-42');
  await company.getByLabel('Company name').fill('Acme Robotics');
  await company.getByRole('button', { name: 'Create account' }).click();
  await expect(company).toHaveURL(/\/company$/);
  await publishProject(company);

  // 2. A new student applies from the marketplace.
  await registerViaApi(student.request, { fullName: 'Noah Brooks', email: uniqueEmail('noah'), role: 'student' });
  await student.goto('/projects');
  await student.getByPlaceholder('Search for projects, companies, or specific technologies...').fill('Onboarding Email');
  await student.keyboard.press('Enter');
  // The previous results stay on screen while the search loads, so open the card by its title.
  await student.getByRole('listitem').filter({ hasText: PROJECT_TITLE }).getByRole('link', { name: 'View Project' }).first().click();
  await student.getByRole('button', { name: 'Apply Now' }).click();
  await student.getByRole('dialog').getByRole('button', { name: 'Submit application' }).click();
  await expect(student.getByText('Application sent to Acme Robotics')).toBeVisible();

  // 3. The company accepts the application from the console.
  await company.goto('/company');
  await expect(company.getByText('Noah Brooks')).toBeVisible();
  await company.getByRole('button', { name: 'Accept Application' }).first().click();
  await expect(company.getByText(/can start working now/)).toBeVisible();

  // 4. The student submits deliverables.
  await student.goto('/my-projects?tab=active');
  await student.getByRole('button', { name: 'Submit Deliverables' }).click();
  const submitDialog = student.getByRole('dialog');
  await submitDialog.getByLabel(/Link to your work/).fill('https://github.com/noah/onboarding-audit');
  await submitDialog.getByRole('button', { name: /Submit/ }).last().click();
  await expect(student.getByText('Deliverables submitted to Acme Robotics')).toBeVisible();

  // 5. The company reviews the work and verifies skills.
  await company.goto('/company');
  await company.getByRole('link', { name: PROJECT_TITLE }).click();
  await company.getByRole('button', { name: 'Review & Verify' }).click();
  const reviewDialog = company.getByRole('dialog');
  await reviewDialog.getByRole('button', { name: 'Rate 5 out of 5' }).click();
  await reviewDialog.getByRole('textbox', { name: 'Feedback' }).fill('Sharp audit with actionable rewrites. Great communication.');
  await expect(reviewDialog.getByRole('checkbox', { name: 'Copywriting' })).toBeChecked();
  await reviewDialog.getByRole('button', { name: 'Verify skills' }).click();
  await expect(company.getByText('Skills verified for Noah Brooks')).toBeVisible();

  // 6. The student's passport now shows the verified skills and the company feedback.
  await student.goto('/passport');
  await expect(student.getByText('Copywriting')).toBeVisible();
  await expect(student.getByText('50% Match').first()).toBeVisible();
  await expect(student.getByText(/Sharp audit with actionable rewrites/)).toBeVisible();

  await companyContext.close();
  await studentContext.close();
});
