import { expect, test, type APIRequestContext } from '@playwright/test';
import { applyViaApi, createCompanyWithProject, createStudent, uniqueTitle, WEB_URL } from './helpers';

/**
 * v0.0.2 student privacy (T6): discovery is opt-in from Edit profile → Visibility, and a private profile is only
 * visible to its owner and to companies the student works with. Every actor is created through the API.
 */

async function talentSearch(request: APIRequestContext, q: string): Promise<string[]> {
  const res = await request.get('/api/company/talent', { params: { q } });
  expect(res.status(), await res.text()).toBe(200);
  const body = (await res.json()) as { data: Array<{ student: { fullName: string } }> };
  return body.data.map((card) => card.student.fullName);
}

test.describe('student discovery and privacy', () => {
  test('a student turns on discovery in Edit profile and a company finds them in Find Talent', async ({ page, browser }) => {
    const fullName = uniqueTitle('Nadia Discovery');
    await createStudent(page.request, {
      fullName,
      profile: { headline: 'Data Science Student', university: 'KBTU', skills: ['Python', 'SQL', 'Pandas'] },
    });

    const company = await browser.newContext({ baseURL: WEB_URL });
    try {
      await createCompanyWithProject(company.request, { project: { skills: ['Python', 'SQL'] } });
      expect(await talentSearch(company.request, fullName)).toEqual([]);

      await page.goto('/profile/edit#visibility');
      const section = page.getByRole('region', { name: 'Visibility & availability' });
      await expect(section).toBeFocused();
      const discover = section.getByRole('switch', { name: 'Let companies find me and invite me to projects' });
      await expect(discover).toHaveAttribute('aria-checked', 'false');
      await expect(section.getByText(/Anyone with a company account can find you/)).toBeVisible();
      await discover.click();
      await expect(page.getByText('Companies can now find you and invite you to projects')).toBeVisible();
      await expect(discover).toHaveAttribute('aria-checked', 'true');
      await section.getByRole('combobox', { name: 'Hours per week' }).selectOption('10');
      await expect(page.getByText('Availability saved')).toBeVisible();

      await page.goto('/profile');
      await expect(page.getByText('Open to projects · 10 h/week')).toBeVisible();
      await expect(page.getByRole('link', { name: /Visible to: Everyone/ })).toBeVisible();

      expect(await talentSearch(company.request, fullName)).toEqual([fullName]);
      const talent = await company.newPage();
      await talent.goto('/company/talent');
      const search = talent.getByRole('searchbox', { name: 'Search students' });
      await search.fill(fullName);
      await search.press('Enter');
      await expect(talent.getByText(fullName, { exact: true }).first()).toBeVisible();
    } finally {
      await company.close();
    }
  });

  test('a private profile shows "Profile not available" to visitors and loads for a company the student works with', async ({
    page,
    browser,
  }) => {
    const fullName = uniqueTitle('Omar Private');
    const { user } = await createStudent(page.request, { fullName, profile: { headline: 'Backend Student' } });

    const company = await browser.newContext({ baseURL: WEB_URL });
    const visitor = await browser.newContext({ baseURL: WEB_URL });
    try {
      const { project } = await createCompanyWithProject(company.request);
      await applyViaApi(page.request, project.id);

      await page.goto('/profile/edit#visibility');
      const section = page.getByRole('region', { name: 'Visibility & availability' });
      await section.getByRole('radio', { name: /Only companies I work with/ }).check();
      await expect(page.getByText('Only you and companies you work with can see your profile now')).toBeVisible();
      await page.goto('/passport');
      await expect(page.getByRole('link', { name: /Visible to: Only companies I work with/ })).toBeVisible();

      const anonymous = await visitor.newPage();
      for (const path of [`/students/${user.id}`, `/students/${user.id}/passport`]) {
        await anonymous.goto(path);
        await expect(anonymous.getByRole('heading', { name: 'Profile not available' })).toBeVisible();
        await expect(anonymous.getByText(fullName)).toHaveCount(0);
      }

      const related = await company.newPage();
      await related.goto(`/students/${user.id}/passport`);
      await expect(related.getByRole('heading', { level: 1, name: fullName })).toBeVisible();
    } finally {
      await company.close();
      await visitor.close();
    }
  });
});
