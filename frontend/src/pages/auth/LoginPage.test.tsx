import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import type { LoginInput } from '../../api/types';
import { companyUser, renderWithProviders, studentUser } from '../../test/render';
import { LoginPage } from './LoginPage';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

function renderLogin(route: string, login: (input: LoginInput) => Promise<typeof studentUser>) {
  return renderWithProviders(<LoginPage />, { route, path: '/login', auth: { login } });
}

async function fillAndSubmit(email: string, password: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Email'), email);
  await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  return user;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('LoginPage', () => {
  it('signs in and follows a safe ?next path', async () => {
    const login = vi.fn().mockResolvedValue(studentUser);
    const { router } = renderLogin('/login?next=%2Fmy-projects%3Ftab%3Dactive', login);

    await fillAndSubmit('  student@skillbridge.dev ', 'skillbridge');

    await waitFor(() => expect(router.state.location.pathname).toBe('/my-projects'));
    expect(router.state.location.search).toBe('?tab=active');
    expect(login).toHaveBeenCalledWith({ email: 'student@skillbridge.dev', password: 'skillbridge' });
    expect(toast.success).toHaveBeenCalledWith('Welcome back, Amir');
  });

  it('ignores protocol-relative ?next values and goes to the role home', async () => {
    const login = vi.fn().mockResolvedValue(studentUser);
    const { router } = renderLogin('/login?next=%2F%2Fevil.com', login);

    await fillAndSubmit('student@skillbridge.dev', 'skillbridge');
    await waitFor(() => expect(router.state.location.pathname).toBe('/projects'));
  });

  it('sends companies to the company console', async () => {
    const login = vi.fn().mockResolvedValue(companyUser);
    const { router } = renderLogin('/login', login);

    await fillAndSubmit('company@skillbridge.dev', 'skillbridge');
    await waitFor(() => expect(router.state.location.pathname).toBe('/company'));
    expect(toast.success).toHaveBeenCalledWith('Welcome back, Sarah');
  });

  it('shows the server message when the credentials are wrong', async () => {
    const login = vi.fn().mockRejectedValue(new ApiError(401, 'UNAUTHORIZED', 'Invalid email or password'));
    const { router } = renderLogin('/login', login);

    await fillAndSubmit('student@skillbridge.dev', 'wrong-password');

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    expect(router.state.location.pathname).toBe('/login');
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  });

  it('validates the fields before calling the API', async () => {
    const login = vi.fn();
    renderLogin('/login', login);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByText('Enter your email')).toBeInTheDocument();
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveFocus();

    await user.type(screen.getByLabelText('Email'), 'not-an-email');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByText('Enter a valid email address')).toBeInTheDocument();
    expect(login).not.toHaveBeenCalled();
  });

  it('fills the demo accounts', async () => {
    renderLogin('/login', vi.fn());
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Student demo' }));
    expect(screen.getByLabelText('Email')).toHaveValue('student@skillbridge.dev');
    expect(screen.getByLabelText('Password')).toHaveValue('skillbridge');
    expect(screen.getByRole('button', { name: 'Sign in' })).toHaveFocus();

    await user.click(screen.getByRole('button', { name: 'Company demo' }));
    expect(screen.getByLabelText('Email')).toHaveValue('company@skillbridge.dev');
    expect(screen.getByLabelText('Password')).toHaveValue('skillbridge');
  });

  it('toggles password visibility', async () => {
    renderLogin('/login', vi.fn());
    const user = userEvent.setup();
    const password = screen.getByLabelText('Password');

    expect(password).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(password).toHaveAttribute('type', 'password');
  });

  it('keeps ?next on the sign-up link', () => {
    renderLogin('/login?next=%2Fprojects%2Fabc', vi.fn());
    expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute(
      'href',
      '/signup?next=%2Fprojects%2Fabc',
    );
  });
});
