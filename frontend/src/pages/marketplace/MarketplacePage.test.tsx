import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import { projectsApi } from '../../api/endpoints';
import type { AuthUser, RecommendedProject } from '../../api/types';
import { makeMatch, skillMatch } from '../../test/fixtures';
import { companyUser, renderWithProviders, studentUser } from '../../test/render';
import { MarketplacePage } from './MarketplacePage';
import { makeSummary, manySummaries, pageOf } from './testFixtures';

vi.mock('../../api/endpoints', () => ({
  projectsApi: { list: vi.fn(), filters: vi.fn(), get: vi.fn(), recommended: vi.fn() },
}));

const list = vi.mocked(projectsApi.list);
const filters = vi.mocked(projectsApi.filters);
const recommended = vi.mocked(projectsApi.recommended);

function renderPage(route = '/projects', user: AuthUser | null = null) {
  return renderWithProviders(<MarketplacePage />, { route, path: '/projects', user });
}

function recommendation(id: string, title: string, score: number): RecommendedProject {
  return { ...makeSummary({ id, title }), match: makeMatch(score, [skillMatch('Figma', 'verified')]) };
}

function lastListQuery() {
  return list.mock.lastCall?.[0];
}

beforeEach(() => {
  list.mockReset();
  filters.mockReset();
  recommended.mockReset();
  recommended.mockResolvedValue([]);
  filters.mockResolvedValue({ skills: ['React', 'Figma', 'Python'] });
  list.mockResolvedValue(pageOf([makeSummary()]));
});

describe('MarketplacePage', () => {
  it('renders the hero and the project cards from the API', async () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'Build experience through real company projects' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'UI Redesign for Mobile E-Commerce checkout flow' })).toBeInTheDocument();
    expect(lastListQuery()).toEqual({ limit: 12, page: 1 });
  });

  it('shows skeleton cards while loading', () => {
    list.mockReturnValue(new Promise(() => {}));
    renderPage();
    expect(screen.getByRole('status')).toHaveTextContent('Loading projects');
  });

  it('applies the search on Enter and stores it in the URL', async () => {
    const user = userEvent.setup();
    const { router } = renderPage();
    await screen.findByRole('heading', { name: /UI Redesign/ });

    await user.type(screen.getByRole('searchbox', { name: 'Search projects' }), '  react  {Enter}');

    await waitFor(() => expect(lastListQuery()).toEqual({ q: 'react', limit: 12, page: 1 }));
    expect(router.state.location.search).toBe('?q=react');
  });

  it('applies the search with the Search button', async () => {
    const user = userEvent.setup();
    const { router } = renderPage();
    await user.type(screen.getByRole('searchbox', { name: 'Search projects' }), 'figma');
    expect(router.state.location.search).toBe('');

    await user.click(screen.getByRole('button', { name: 'Search' }));

    expect(router.state.location.search).toBe('?q=figma');
    await waitFor(() => expect(lastListQuery()).toMatchObject({ q: 'figma' }));
  });

  it('reads filters from the URL and shows them on the chips', async () => {
    renderPage('/projects?q=api&skill=React&duration=long&paid=paid&format=onsite');
    expect(await screen.findByRole('button', { name: 'Skills: React' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Duration: 7+ weeks' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Paid/Unpaid: Paid' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remote/On-site: On-site' })).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Search projects' })).toHaveValue('api');
    await waitFor(() =>
      expect(lastListQuery()).toEqual({ q: 'api', skill: 'React', duration: 'long', paid: 'paid', format: 'onsite', limit: 12, page: 1 }),
    );
  });

  it('selects a filter value from a chip menu', async () => {
    const user = userEvent.setup();
    const { router } = renderPage();

    await user.click(screen.getByRole('button', { name: 'Duration' }));
    await user.click(screen.getByRole('menuitemradio', { name: '4–6 weeks' }));

    expect(router.state.location.search).toBe('?duration=medium');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Duration: 4–6 weeks' })).toBeInTheDocument();
    await waitFor(() => expect(lastListQuery()).toEqual({ duration: 'medium', limit: 12, page: 1 }));
  });

  it('lists skills from the filters endpoint', async () => {
    const user = userEvent.setup();
    const { router } = renderPage();

    await user.click(screen.getByRole('button', { name: 'Skills' }));
    await user.click(await screen.findByRole('menuitemradio', { name: 'Python' }));

    expect(router.state.location.search).toBe('?skill=Python');
  });

  it('adds a filter input to long skill menus', async () => {
    filters.mockResolvedValue({ skills: ['React', 'Figma', 'Python', 'SQL', 'Go', 'Rust', 'NLP', 'SEO', 'D3.js', 'Docker'] });
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: 'Skills' }));
    const input = await screen.findByRole('textbox', { name: 'Filter skills' });
    expect(screen.getAllByRole('menuitemradio')).toHaveLength(10);

    await user.type(input, 'py');
    expect(screen.getAllByRole('menuitemradio').map((item) => item.textContent)).toEqual(['Python']);
  });

  it('clears one chip with its × button', async () => {
    const user = userEvent.setup();
    const { router } = renderPage('/projects?skill=React&paid=paid');

    await user.click(await screen.findByRole('button', { name: 'Clear Skills filter' }));

    expect(router.state.location.search).toBe('?paid=paid');
    expect(screen.getByRole('button', { name: 'Skills' })).toBeInTheDocument();
    await waitFor(() => expect(lastListQuery()).toEqual({ paid: 'paid', limit: 12, page: 1 }));
  });

  it('clears the search and every filter with "Clear all"', async () => {
    const user = userEvent.setup();
    const { router } = renderPage('/projects?q=seo&format=remote&utm_source=mail');

    await user.click(await screen.findByRole('button', { name: 'Clear all' }));

    expect(router.state.location.search).toBe('?utm_source=mail');
    expect(screen.getByRole('searchbox', { name: 'Search projects' })).toHaveValue('');
    expect(screen.queryByRole('button', { name: 'Clear all' })).not.toBeInTheDocument();
  });

  it('shows an empty state with "Clear filters" when nothing matches', async () => {
    list.mockResolvedValue(pageOf([]));
    const user = userEvent.setup();
    const { router } = renderPage('/projects?q=blockchain');

    expect(await screen.findByText('No projects match your filters')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));

    expect(router.state.location.search).toBe('');
  });

  it('shows an error state and retries', async () => {
    list.mockRejectedValueOnce(new ApiError(500, 'INTERNAL_ERROR', 'The server is down'));
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText('The server is down')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('heading', { name: /UI Redesign/ })).toBeInTheDocument();
  });

  it('keeps old results dimmed, without "Load more", while a new filter loads', async () => {
    let resolvePaid: (page: ReturnType<typeof pageOf>) => void = () => {};
    list.mockImplementation((query) =>
      query.paid === 'paid'
        ? new Promise((resolve) => {
            resolvePaid = resolve;
          })
        : Promise.resolve(pageOf(manySummaries(12), { total: 13 })),
    );
    const user = userEvent.setup();
    renderPage();
    expect(await screen.findAllByRole('link', { name: /^View Project/ })).toHaveLength(12);
    expect(screen.getByRole('button', { name: 'Load more projects' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Paid/Unpaid' }));
    await user.click(screen.getByRole('menuitemradio', { name: 'Paid' }));

    // Placeholder: previous filter's cards stay visible (busy), but they must not be paged.
    const grid = screen.getAllByRole('list').find((element) => element.getAttribute('aria-busy') === 'true');
    expect(grid).toBeDefined();
    expect(screen.getAllByRole('link', { name: /^View Project/ })).toHaveLength(12);
    expect(screen.queryByRole('button', { name: 'Load more projects' })).not.toBeInTheDocument();

    resolvePaid(pageOf(manySummaries(2, 'paid')));

    await waitFor(() => expect(screen.getAllByRole('link', { name: /^View Project/ })).toHaveLength(2));
    expect(screen.getByRole('heading', { name: 'Project paid-1' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load more projects' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('list').some((element) => element.getAttribute('aria-busy') === 'true')).toBe(false);
  });

  it('loads the next page with "Load more projects"', async () => {
    list.mockImplementation(async (query) =>
      query.page === 2 ? pageOf(manySummaries(1, 'second'), { total: 13, page: 2 }) : pageOf(manySummaries(12), { total: 13 }),
    );
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findAllByRole('link', { name: /^View Project/ })).toHaveLength(12);
    await user.click(screen.getByRole('button', { name: 'Load more projects' }));

    await waitFor(() => expect(screen.getAllByRole('link', { name: /^View Project/ })).toHaveLength(13));
    expect(lastListQuery()).toEqual({ limit: 12, page: 2 });
    expect(screen.queryByRole('button', { name: 'Load more projects' })).not.toBeInTheDocument();
  });

  it('sorts by "Closing soon" and keeps the sort when filters are cleared', async () => {
    const user = userEvent.setup();
    const { router } = renderPage('/projects?q=api');
    const sort = await screen.findByRole('combobox', { name: 'Sort by' });
    expect(sort).toHaveValue('newest');
    expect(sort).toHaveDisplayValue('Newest');

    await user.selectOptions(sort, 'deadline');

    expect(router.state.location.search).toBe('?q=api&sort=deadline');
    await waitFor(() => expect(lastListQuery()).toEqual({ q: 'api', sort: 'deadline', limit: 12, page: 1 }));
    await user.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(router.state.location.search).toBe('?sort=deadline');
    await user.selectOptions(sort, 'newest');
    expect(router.state.location.search).toBe('');
  });

  it('reads the sort from the URL', async () => {
    renderPage('/projects?sort=deadline');
    expect(await screen.findByRole('combobox', { name: 'Sort by' })).toHaveValue('deadline');
    await waitFor(() => expect(lastListQuery()).toEqual({ sort: 'deadline', limit: 12, page: 1 }));
  });
});

describe('Recommended for you', () => {
  it('shows up to 3 recommendations to a signed-in student without filters', async () => {
    recommended.mockResolvedValue([recommendation('r1', 'Checkout audit', 92), recommendation('r2', 'Design system', 64)]);
    renderPage('/projects', studentUser);

    const strip = within(await screen.findByRole('region', { name: 'Recommended for you' }));
    expect(recommended).toHaveBeenCalledWith(3);
    expect(strip.getByText('Based on your skills and company-verified work')).toBeInTheDocument();
    expect(strip.getAllByRole('link', { name: /^View Project/ })).toHaveLength(2);
    expect(strip.getByText('92% match')).toBeInTheDocument();
    expect(strip.getByRole('link', { name: 'See all projects' })).toHaveAttribute('href', '#all-projects');
    expect(screen.getByRole('heading', { level: 2, name: 'All projects' })).not.toHaveClass('sr-only');
  });

  it('is hidden while filtering, without results, and for visitors and companies', async () => {
    recommended.mockResolvedValue([recommendation('r1', 'Checkout audit', 92)]);
    const filtered = renderPage('/projects?skill=React', studentUser);
    expect(await screen.findByRole('heading', { name: /UI Redesign/ })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Recommended for you' })).not.toBeInTheDocument();
    filtered.unmount();

    for (const viewer of [null, companyUser]) {
      const view = renderPage('/projects', viewer);
      expect(await screen.findByRole('heading', { name: /UI Redesign/ })).toBeInTheDocument();
      expect(screen.queryByRole('region', { name: 'Recommended for you' })).not.toBeInTheDocument();
      view.unmount();
    }
    expect(recommended).not.toHaveBeenCalled();

    recommended.mockResolvedValue([]);
    renderPage('/projects', studentUser);
    await waitFor(() => expect(recommended).toHaveBeenCalled());
    expect(await screen.findByRole('heading', { name: /UI Redesign/ })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Recommended for you' })).not.toBeInTheDocument();
  });
});
