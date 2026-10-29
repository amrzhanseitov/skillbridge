import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import { authApi } from '../../api/endpoints';
import { companyUser, renderWithProviders, studentUser } from '../../test/render';
import { AccountSettingsPage } from './AccountSettingsPage';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('../../api/endpoints', () => ({ authApi: { changePassword: vi.fn(), logoutOthers: vi.fn() } }));

const changePassword = vi.mocked(authApi.changePassword);
const logoutOthers = vi.mocked(authApi.logoutOthers);

function renderPage(user = studentUser) {
  return renderWithProviders(<AccountSettingsPage />, { route: '/account', user });
}

async function fillPasswords(current: string, next: string, confirm = next) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Current password'), current);
  await user.type(screen.getByLabelText('New password'), next);
  await user.type(screen.getByLabelText('Confirm new password'), confirm);
  await user.click(screen.getByRole('button', { name: 'Change password' }));
  return user;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('AccountSettingsPage', () => {
  it('shows who is signed in', () => {
    renderPage(companyUser);
    expect(screen.getByRole('heading', { name: 'Account settings' })).toBeInTheDocument();
    expect(screen.getByText('company@skillbridge.dev')).toBeInTheDocument();
  });

  it('changes the password, reports the signed-out devices and clears the form', async () => {
    changePassword.mockResolvedValue({ signedOutSessions: 2 });
    renderPage();

    await fillPasswords('skillbridge', 'battery-staple-77');

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith('Password changed. 2 other devices were signed out.'),
    );
    expect(changePassword).toHaveBeenCalledWith({ currentPassword: 'skillbridge', newPassword: 'battery-staple-77' });
    expect(screen.getByLabelText('Current password')).toHaveValue('');
    expect(screen.getByLabelText('New password')).toHaveValue('');
  });

  it('checks the form before calling the server', async () => {
    renderPage();

    await fillPasswords('skillbridge', 'battery-staple-77', 'battery-staple-78');

    expect(await screen.findByText('Passwords do not match')).toBeInTheDocument();
    expect(screen.getByLabelText('Confirm new password')).toHaveFocus();
    expect(changePassword).not.toHaveBeenCalled();
  });

  it('puts a wrong current password under its field', async () => {
    changePassword.mockRejectedValue(
      new ApiError(400, 'VALIDATION_ERROR', 'Current password is incorrect', [
        { field: 'currentPassword', message: 'Current password is incorrect' },
      ]),
    );
    renderPage();

    await fillPasswords('wrong-password', 'battery-staple-77');

    expect(await screen.findByText('Current password is incorrect')).toBeInTheDocument();
    expect(screen.getByLabelText('Current password')).toHaveAttribute('aria-invalid', 'true');
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('shows other failures above the form', async () => {
    changePassword.mockRejectedValue(new ApiError(429, 'RATE_LIMITED', 'Too many requests, please try again in a few minutes'));
    renderPage();

    await fillPasswords('skillbridge', 'battery-staple-77');

    expect(await screen.findByRole('alert')).toHaveTextContent('Too many requests');
  });

  it('signs out of other devices after a confirmation', async () => {
    logoutOthers.mockResolvedValue({ signedOutSessions: 1 });
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: 'Sign out of other devices' }));
    expect(logoutOthers).not.toHaveBeenCalled();
    await user.click(await screen.findByRole('button', { name: 'Sign out others' }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Done. 1 other device was signed out.'));
    expect(logoutOthers).toHaveBeenCalledTimes(1);
  });

  it('says so when no other device was signed in', async () => {
    logoutOthers.mockResolvedValue({ signedOutSessions: 0 });
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: 'Sign out of other devices' }));
    await user.click(await screen.findByRole('button', { name: 'Sign out others' }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('No other device was signed in'));
  });
});
