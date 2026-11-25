import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DEMO_ACCOUNTS } from '../../pages/auth/DemoAccounts';
import { companyUser, renderWithProviders, studentUser } from '../../test/render';
import { OnboardingModal } from './OnboardingModal';

const projectsMarker = { path: '/projects', element: <p>projects page</p> };
const companyMarker = { path: '/company', element: <p>company console</p> };

describe('OnboardingModal', () => {
  it('walks a guest through the student tour and signs into the demo student', async () => {
    const user = userEvent.setup();
    const login = vi.fn(async () => studentUser);
    const onClose = vi.fn();
    renderWithProviders(<OnboardingModal open onClose={onClose} />, { auth: { login }, extraRoutes: [projectsMarker] });

    await user.click(screen.getByRole('button', { name: /i'm a student/i }));
    for (let i = 0; i < 3; i += 1) await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Your AI assistant')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Explore as demo student' }));

    expect(login).toHaveBeenCalledWith(DEMO_ACCOUNTS.student);
    expect(onClose).toHaveBeenCalled();
    expect(await screen.findByText('projects page')).toBeInTheDocument();
  });

  it('does not sign in again when the user already has that role', async () => {
    const user = userEvent.setup();
    const login = vi.fn(async () => companyUser);
    renderWithProviders(<OnboardingModal open onClose={() => {}} />, {
      user: companyUser,
      auth: { login },
      extraRoutes: [companyMarker],
    });

    await user.click(screen.getByRole('button', { name: /i'm a company/i }));
    for (let i = 0; i < 3; i += 1) await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.click(screen.getByRole('button', { name: 'Got it' }));

    expect(login).not.toHaveBeenCalled();
    expect(await screen.findByText('company console')).toBeInTheDocument();
  });

  it('Back on the first step returns to the role choice', async () => {
    const user = userEvent.setup();
    renderWithProviders(<OnboardingModal open onClose={() => {}} />);
    await user.click(screen.getByRole('button', { name: /i'm a company/i }));
    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('button', { name: /i'm a student/i })).toBeInTheDocument();
  });
});
