import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { companyUser, renderWithProviders, studentUser } from '../../test/render';
import { ForCompaniesPage } from './ForCompaniesPage';

const HERO_TITLE = 'Hire proven talent through real micro-projects';

function hero() {
  return screen.getByRole('region', { name: HERO_TITLE });
}

describe('ForCompaniesPage', () => {
  it('invites visitors to create a company account or browse projects', () => {
    renderWithProviders(<ForCompaniesPage />, { user: null, route: '/for-companies' });
    expect(screen.getByRole('heading', { level: 1, name: HERO_TITLE })).toBeInTheDocument();
    expect(within(hero()).getByRole('link', { name: 'Create a company account' })).toHaveAttribute(
      'href',
      '/signup?role=company',
    );
    expect(within(hero()).getByRole('link', { name: 'Browse live projects' })).toHaveAttribute('href', '/projects');
    expect(screen.getByRole('heading', { name: 'Publish a micro-project' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Zero-cost pilot' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Get started for free' })).toHaveAttribute('href', '/signup?role=company');
  });

  it('sends company users to their console', () => {
    renderWithProviders(<ForCompaniesPage />, { user: companyUser, route: '/for-companies' });
    expect(within(hero()).getByRole('link', { name: 'Open Company Console' })).toHaveAttribute('href', '/company');
    expect(within(hero()).queryByRole('link', { name: 'Create a company account' })).not.toBeInTheDocument();
  });

  it('tells students they are signed in and signs them out before company sign-up', async () => {
    const logout = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    const { router } = renderWithProviders(<ForCompaniesPage />, {
      user: studentUser,
      route: '/for-companies',
      auth: { logout },
      extraRoutes: [{ path: '/signup', element: <div data-testid="signup-page" /> }],
    });
    expect(within(hero()).getByText('You’re signed in as a student')).toBeInTheDocument();

    await user.click(within(hero()).getByRole('button', { name: 'Create a company account' }));
    expect(logout).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.getByTestId('signup-page')).toBeInTheDocument());
    expect(router.state.location.search).toBe('?role=company');
  });
});
