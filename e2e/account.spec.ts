import { expect, test } from '@playwright/test';
import { loginViaApi, loginViaUi, registerViaApi, uniqueEmail } from './helpers';

const OLD_PASSWORD = 'correct-horse-42';
const NEW_PASSWORD = 'battery-staple-77';

test.describe('account settings', () => {
  test('a student changes the password; the other device is signed out and only the new password works', async ({
    page,
    browser,
  }) => {
    const email = uniqueEmail('account');
    await registerViaApi(page.context().request, { fullName: 'Mira Sato', email, password: OLD_PASSWORD, role: 'student' });

    // A second device signed in to the same account.
    const otherDevice = await browser.newContext();
    await loginViaApi(otherDevice.request, email, OLD_PASSWORD);
    expect((await otherDevice.request.get('/api/auth/me')).status()).toBe(200);

    await page.goto('/projects');
    await page.getByRole('button', { name: 'Account menu' }).click();
    await page.getByRole('menuitem', { name: 'Account settings' }).click();
    await expect(page).toHaveURL(/\/account$/);
    await expect(page.getByRole('heading', { name: 'Account settings' })).toBeVisible();
    await expect(page.getByText(email)).toBeVisible();

    await page.getByLabel('Current password').fill(OLD_PASSWORD);
    await page.getByLabel('New password', { exact: true }).fill(NEW_PASSWORD);
    await page.getByLabel('Confirm new password').fill(NEW_PASSWORD);
    await page.getByRole('button', { name: 'Change password' }).click();
    await expect(page.getByText('Password changed. 1 other device was signed out.')).toBeVisible();

    expect((await otherDevice.request.get('/api/auth/me')).status()).toBe(401);
    await otherDevice.close();

    // Still signed in here; after signing out only the new password opens the account.
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Account settings' })).toBeVisible();
    await page.getByRole('button', { name: 'Account menu' }).click();
    await page.getByRole('menuitem', { name: 'Sign out' }).click();
    await page.goto('/login');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(OLD_PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText('Invalid email or password')).toBeVisible();
    await loginViaUi(page, email, NEW_PASSWORD);
  });
});
