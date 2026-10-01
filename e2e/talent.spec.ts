import { expect, test, type Page } from '@playwright/test';
import { createCompanyWithProject, createStudent, makeDiscoverable, WEB_URL } from './helpers';

/**
 * Find Talent: a new company matches discoverable students against its own project, shortlists one with a private
 * note and a tag, and finds them on the Shortlist tab. Builds its own company and students through the API.
 */

function cardOf(page: Page, fullName: string) {
  return page.getByRole('list', { name: 'Students', exact: true }).locator(':scope > li').filter({ hasText: fullName });
}

test.describe('Find Talent', () => {
  test('a company matches students against its project, shortlists one with a note and a tag', async ({ page, browser }) => {
    const surname = `Ek${Date.now().toString(36)}`;
    const strong = `Talia ${surname}`;
    const weak = `Omar ${surname}`;

    // Two discoverable students (each in its own browser context, so their sessions stay separate).
    for (const [fullName, skills] of [
      [strong, ['Figma', 'User Testing']],
      [weak, ['Figma']],
    ] as const) {
      const context = await browser.newContext({ baseURL: WEB_URL });
      await createStudent(context.request, {
        fullName,
        profile: { skills: [...skills], headline: 'Product design student', university: 'E2E State University' },
      });
      await makeDiscoverable(context.request, { weeklyHours: 15 });
      await context.close();
    }

    // A new company with one project needing Figma and User Testing; `page` now carries its session.
    const { project } = await createCompanyWithProject(page.request, { project: { skills: ['Figma', 'User Testing'] } });

    await page.goto('/company/talent');
    await expect(page.getByRole('heading', { level: 1, name: 'Find verified student talent' })).toBeVisible();
    await page.getByRole('searchbox', { name: 'Search students' }).fill(surname);
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(cardOf(page, strong)).toBeVisible();
    await expect(cardOf(page, weak)).toBeVisible();

    // Match against the project: best match first, with the match pill and the skill evidence.
    await page.getByRole('button', { name: 'Match against project' }).click();
    await page.getByRole('menuitemradio', { name: new RegExp(`^${project.title.slice(0, 20)}`) }).click();
    await expect(page).toHaveURL(new RegExp(`forProject=${project.id}`));
    await expect(page.getByRole('status').filter({ hasText: 'best match first' })).toHaveText('2 students, best match first');
    const names = page.getByRole('list', { name: 'Students' }).getByRole('link', { name: /view Skill Passport/ });
    await expect(names).toHaveText([strong, weak]);
    await expect(cardOf(page, strong).getByText('40% match')).toBeVisible();
    await expect(cardOf(page, weak).getByText('20% match')).toBeVisible();
    await expect(cardOf(page, strong).getByRole('list', { name: 'Required skills' })).toContainText('User Testing');
    await expect(cardOf(page, strong).getByText('Available now · 15 h/week')).toBeVisible();

    // Shortlist Talia (optimistic bookmark), then add a private note and a tag.
    await cardOf(page, strong).getByRole('button', { name: `Add ${strong} to shortlist` }).click();
    await expect(cardOf(page, strong).getByRole('button', { name: `Remove ${strong} from shortlist` })).toHaveAttribute('aria-pressed', 'true');
    await cardOf(page, strong).getByRole('button', { name: `Add note about ${strong}` }).click();
    const popover = page.getByRole('dialog', { name: `Add note: ${strong}` });
    await popover.getByLabel('Private note').fill('dataviz');
    await popover.getByLabel('Tags').fill('frontend');
    await popover.getByLabel('Tags').press('Enter');
    await popover.getByRole('button', { name: 'Save note' }).click();
    await expect(popover).toBeHidden();

    // The Shortlist tab shows the card with the note and the tag, and the tag filter works.
    await page.getByRole('link', { name: 'Shortlist (1)' }).click();
    await expect(page).toHaveURL(/tab=shortlist/);
    const saved = page.getByRole('list', { name: 'Shortlisted students' }).locator(':scope > li');
    await expect(saved).toHaveCount(1);
    const note = saved.getByRole('region', { name: 'Your note' });
    await expect(note).toContainText('dataviz');
    await expect(note).toContainText('#frontend');
    await page.getByRole('button', { name: '#frontend, 1 student' }).click();
    await expect(page).toHaveURL(/tag=frontend/);
    await expect(saved.filter({ hasText: strong })).toBeVisible();
  });
});
