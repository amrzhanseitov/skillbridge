import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import type { AuthUser, RegisterInput } from '../../api/types';
import { companyUser, renderWithProviders, studentUser } from '../../test/render';
import { SignupPage } from './SignupPage';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

function renderSignup(route: string, register: (input: RegisterInput) => Promise<AuthUser>) {
  return renderWithProviders(<SignupPage />, { route, path: '/signup', auth: { register } });
}

async function fillStudent(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Full name'), ' Amir Zhanseitov ');
  await user.type(screen.getByLabelText('Email'), 'new@skillbridge.dev');
  await user.type(screen.getByLabelText('Password'), 'supersecret');
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('SignupPage', () => {
  it('defaults to the student role and shows the company name only for companies', async () => {
    const user = userEvent.setup();
    renderSignup('/signup', vi.fn());

    expect(screen.getByRole('radio', { name: "I'm a student" })).toBeChecked();
    expect(screen.queryByLabelText('Company name')).not.toBeInTheDocument();
    expect(screen.getByText('At least 8 characters')).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: "I'm a company" }));
    expect(screen.getByRole('radio', { name: "I'm a company" })).toBeChecked();
    expect(screen.getByLabelText('Company name')).toBeInTheDocument();
    expect(screen.getByLabelText('Work email')).toBeInTheDocument();
  });

  it('supports arrow-key switching between the role cards', async () => {
    const user = userEvent.setup();
    renderSignup('/signup', vi.fn());

    await user.click(screen.getByRole('radio', { name: "I'm a student" }));
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: "I'm a company" })).toBeChecked();
  });

  it('preselects the company role from ?role=company', () => {
    renderSignup('/signup?role=company', vi.fn());
    expect(screen.getByRole('radio', { name: "I'm a company" })).toBeChecked();
    expect(screen.getByLabelText('Company name')).toBeInTheDocument();
  });

  it('validates every field, including the company name', async () => {
    const user = userEvent.setup();
    const register = vi.fn();
    renderSignup('/signup?role=company', register);

    await user.type(screen.getByLabelText('Password'), 'short');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(screen.getByText('Enter your full name')).toBeInTheDocument();
    expect(screen.getByText('Enter your company name')).toBeInTheDocument();
    expect(screen.getByText('Enter your email')).toBeInTheDocument();
    expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument();
    expect(screen.getByLabelText('Full name')).toHaveFocus();
    expect(register).not.toHaveBeenCalled();
  });

  it('maps a duplicate email (409) onto the email field', async () => {
    const user = userEvent.setup();
    const register = vi
      .fn()
      .mockRejectedValue(new ApiError(409, 'CONFLICT', 'An account with this email already exists'));
    renderSignup('/signup', register);

    await fillStudent(user);
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByText('An account with this email already exists')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Email')).toHaveFocus();
  });

  it('creates a student account and opens the profile editor with a welcome', async () => {
    const user = userEvent.setup();
    const register = vi.fn().mockResolvedValue(studentUser);
    const { router } = renderSignup('/signup', register);

    await fillStudent(user);
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/profile/edit'));
    expect(router.state.location.search).toBe('?welcome=1');
    expect(register).toHaveBeenCalledWith({
      fullName: 'Amir Zhanseitov',
      email: 'new@skillbridge.dev',
      password: 'supersecret',
      role: 'student',
    });
    expect(toast.success).toHaveBeenCalledWith('Account created');
  });

  it('creates a company account and opens the company console', async () => {
    const user = userEvent.setup();
    const register = vi.fn().mockResolvedValue(companyUser);
    const { router } = renderSignup('/signup?role=company', register);

    await user.type(screen.getByLabelText('Full name'), 'Sarah Chen');
    await user.type(screen.getByLabelText('Company name'), ' Stripe ');
    await user.type(screen.getByLabelText('Work email'), 'sarah@stripe.com');
    await user.type(screen.getByLabelText('Password'), 'supersecret');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/company'));
    expect(register).toHaveBeenCalledWith({
      fullName: 'Sarah Chen',
      email: 'sarah@stripe.com',
      password: 'supersecret',
      role: 'company',
      companyName: 'Stripe',
    });
  });

  it('honours a safe ?next after sign-up and keeps it on the sign-in link', async () => {
    const user = userEvent.setup();
    const register = vi.fn().mockResolvedValue(studentUser);
    const { router } = renderSignup('/signup?next=%2Fprojects%2Fp1', register);

    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login?next=%2Fprojects%2Fp1');
    await fillStudent(user);
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/projects/p1'));
  });

  it('types sample company data in without submitting it', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce') }));
    const register = vi.fn();
    renderSignup('/signup?role=company', register);
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'Fill test data' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Create account' })).toHaveFocus());
    expect(screen.getByLabelText('Full name')).toHaveValue('Dana Seitkali');
    expect(screen.getByLabelText('Company name')).toHaveValue('Nomad Labs');
    expect(screen.getByLabelText<HTMLInputElement>('Work email').value).toMatch(/^dana\.\d{4}@nomadlabs\.test$/);
    expect(screen.getByLabelText('Password')).toHaveValue('skillbridge-test');
    expect(register).not.toHaveBeenCalled();
  });
});
