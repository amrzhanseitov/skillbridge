import { expect, test } from '@playwright/test';
import { uniqueEmail } from './helpers';

test.describe('student journey', () => {
  test('a visitor browses the marketplace and opens a project', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/projects$/);
    await expect(page.getByRole('heading', { name: 'Build experience through real company projects' })).toBeVisible();

    // Other specs publish newer projects that can push the seeded one off page 1, so narrow the list first.
    await page.getByPlaceholder('Search for projects, companies, or specific technologies...').fill('UI Redesign');
    await page.getByRole('button', { name: 'Search', exact: true }).click();

    // The card is the closest ancestor of the title that contains a "View Project" link.
    const card = page
      .getByText('UI Redesign for Mobile E-Commerce checkout flow', { exact: true })
      .first()
      .locator('xpath=ancestor::*[.//a[normalize-space()="View Project"]][1]');
    await expect(card).toBeVisible();
    await card.getByRole('link', { name: 'View Project' }).click();

    await expect(page).toHaveURL(/\/projects\/[0-9a-f-]{36}$/);
    await expect(page.getByRole('heading', { name: 'UI Redesign for Mobile E-Commerce checkout flow' })).toBeVisible();
    await expect(page.getByText('Expected Deliverables')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Apply Now' })).toBeVisible();
  });

  test('search narrows the marketplace and is kept in the URL', async ({ page }) => {
    await page.goto('/projects');
    await page.getByPlaceholder('Search for projects, companies, or specific technologies...').fill('Playwright');
    await page.getByRole('button', { name: 'Search', exact: true }).click();

    await expect(page).toHaveURL(/q=Playwright/);
    await expect(page.getByText('Automated Regression Test Suite Scripting')).toBeVisible();
    await expect(page.getByText('Financial Dashboard Data Visualization')).toHaveCount(0);
  });

  test('a new student signs up, applies to a project and withdraws', async ({ page }) => {
    const email = uniqueEmail('student');
    await page.goto('/signup');
    await page.getByLabel('Full name').fill('Dana Kim');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill('correct-horse-42');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page).toHaveURL(/\/profile\/edit/);

    await page.goto('/projects');
    const title = 'Customer Support Sentiment Analysis Engine';
    await page.getByPlaceholder('Search for projects, companies, or specific technologies...').fill('Sentiment');
    await page.keyboard.press('Enter');
    // The previous results stay on screen while the search loads, so open the card by its title.
    await page.getByRole('listitem').filter({ hasText: title }).getByRole('link', { name: 'View Project' }).click();
    await expect(page.getByRole('heading', { name: title })).toBeVisible();

    await page.getByRole('button', { name: 'Apply Now' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('textbox').fill('I have built two NLP classifiers for customer feedback in Python.');
    await dialog.getByRole('button', { name: 'Submit application' }).click();
    await expect(page.getByText('Application sent to Linear')).toBeVisible();
    await expect(page.getByRole('link', { name: 'View in My Projects' })).toBeVisible();

    await page.getByRole('link', { name: 'View in My Projects' }).click();
    await expect(page).toHaveURL(/\/my-projects/);
    await expect(page.getByText(title)).toBeVisible();
    await expect(page.getByText('Applied', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Withdraw' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Withdraw' }).click();
    await expect(page.getByText(title)).toHaveCount(0);
  });
});
