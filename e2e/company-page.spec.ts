import { expect, test, type APIRequestContext } from '@playwright/test';
import { createCompanyWithProject, WEB_URL } from './helpers';

/**
 * v0.0.2 company brand (feature 11): a company uploads a logo and fills in its brand fields, and anyone can open
 * its public page at /companies/:id with its open projects. Every actor is created through the API.
 */

/** A real 1×1 PNG, so the browser can actually render the uploaded logo. */
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);
const LOGO_URL = /^\/uploads\/logos\/[0-9a-f-]{36}\.png$/;

async function uploadLogoViaApi(request: APIRequestContext): Promise<string> {
  const res = await request.post('/api/company/logo', {
    data: TINY_PNG,
    headers: { Origin: WEB_URL, 'Content-Type': 'image/png' },
  });
  const text = await res.text();
  expect(res.status(), text).toBe(200);
  return (JSON.parse(text) as { data: { logoUrl: string } }).data.logoUrl;
}

function companyIdOf(user: { readonly company: { readonly id: string } | null }): string {
  if (!user.company) throw new Error('not a company account');
  return user.company.id;
}

test.describe('company brand and public page', () => {
  test('a company uploads a logo and brand fields in the console, then its public page shows them', async ({ page }) => {
    const company = await createCompanyWithProject(page.request, { fullName: 'Morgan Brand' });

    await page.goto('/company');
    await page.getByRole('button', { name: 'Edit company profile' }).click();
    const dialog = page.getByRole('dialog', { name: 'Edit company profile' });
    await dialog.getByLabel('Company logo file').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: TINY_PNG });
    await expect(page.getByText('Company logo updated')).toBeVisible();
    await expect(dialog.getByRole('img', { name: `${company.companyName} logo` })).toHaveAttribute('src', LOGO_URL);
    await expect(dialog.getByRole('button', { name: 'Change logo' })).toBeVisible();

    await dialog.getByLabel('Tagline').fill('Friendly robots for every warehouse');
    await dialog.getByLabel('Headquarters').fill('Almaty, Kazakhstan');
    await dialog.getByLabel('Team size').selectOption({ label: '11–50 employees' });
    await dialog.getByLabel('About the company').fill('We build warehouse robots and love working with students.');
    await dialog.getByRole('button', { name: 'Save profile' }).click();
    await expect(page.getByText('Company profile updated')).toBeVisible();
    await expect(dialog).toBeHidden();

    await page.goto(`/companies/${companyIdOf(company.user)}`);
    const header = page.getByRole('region', { name: `About ${company.companyName}` });
    await expect(header.getByRole('heading', { level: 1, name: company.companyName })).toBeVisible();
    await expect(header.getByText('Friendly robots for every warehouse')).toBeVisible();
    await expect(header.getByText('Almaty, Kazakhstan')).toBeVisible();
    await expect(header.getByText('11–50 employees')).toBeVisible();
    await expect(header.getByText(/unverified|not verified/i)).toHaveCount(0);
    const logo = header.getByRole('img', { name: `${company.companyName} logo` });
    await expect(logo).toHaveAttribute('src', LOGO_URL);
    await expect.poll(() => logo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1);

    const openProjects = page.getByRole('region', { name: 'Open projects' });
    await expect(openProjects.getByRole('heading', { level: 3, name: company.project.title })).toBeVisible();
    await openProjects.getByRole('link', { name: `View Project: ${company.project.title}` }).click();
    await expect(page).toHaveURL(new RegExp(`/projects/${company.project.id}$`));
  });

  test('an anonymous visitor opens the public page of a company that uploaded its logo through the API', async ({
    page,
    browser,
  }) => {
    const owner = await browser.newContext({ baseURL: WEB_URL });
    try {
      const company = await createCompanyWithProject(owner.request);
      const logoUrl = await uploadLogoViaApi(owner.request);
      expect(logoUrl).toMatch(LOGO_URL);

      await page.goto(`/companies/${companyIdOf(company.user)}`);

      await expect(page.getByRole('heading', { level: 1, name: company.companyName })).toBeVisible();
      await expect(page.getByRole('img', { name: `${company.companyName} logo` }).first()).toHaveAttribute('src', logoUrl);
      const stats = page.getByRole('list', { name: 'Company stats' });
      await expect(stats.getByRole('listitem').filter({ hasText: 'Open projects' })).toContainText('1');
      await expect(page.getByRole('region', { name: 'Open projects' }).getByText(company.project.title)).toBeVisible();
      await expect(page.getByText('No public reviews yet')).toBeVisible();
    } finally {
      await owner.close();
    }
  });

  test('an unknown company shows "Company not found"', async ({ page }) => {
    await page.goto('/companies/00000000-0000-4000-8000-000000000000');
    await expect(page.getByRole('heading', { name: 'Company not found' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Browse projects' })).toHaveAttribute('href', '/projects');
  });
});
