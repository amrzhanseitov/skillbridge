import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import { projectsApi, studentsApi } from '../../api/endpoints';
import type { StudentVisibility, UpdateVisibilityInput } from '../../api/types';
import { addDaysIso } from '../../lib/dates';
import { todayIso } from '../../lib/format';
import { makeVisibility } from '../../test/fixtures';
import { renderWithProviders, studentUser } from '../../test/render';
import { EditProfilePage } from './EditProfilePage';
import { amirPayload } from './profileFixtures';

vi.mock('../../api/endpoints', () => ({
  studentsApi: {
    myProfile: vi.fn(),
    profile: vi.fn(),
    updateMyProfile: vi.fn(),
    updateVisibility: vi.fn(),
    unblockCompany: vi.fn(),
  },
  projectsApi: { filters: vi.fn() },
  accountApi: { uploadAvatar: vi.fn(), removeAvatar: vi.fn() },
  MAX_AVATAR_BYTES: 2 * 1024 * 1024,
  AVATAR_TYPES: ['image/png', 'image/jpeg', 'image/webp'],
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const students = vi.mocked(studentsApi);
const today = todayIso();
const stripe = { id: 'c-stripe', name: 'Stripe', logoUrl: null, isVerified: true, industry: 'Fintech' };

/** A stateful fake of the API: updates change what the next GET /api/me/profile returns, like the real server. */
let stored: StudentVisibility = makeVisibility();

function withSettings(visibility: StudentVisibility) {
  stored = visibility;
}

async function renderSection(route = '/profile/edit') {
  const result = renderWithProviders(<EditProfilePage />, { user: studentUser, route, path: '/profile/edit' });
  const section = await screen.findByRole('region', { name: 'Visibility & availability' });
  return { ...result, section: within(section) };
}

function applyInput(base: StudentVisibility, input: UpdateVisibilityInput): StudentVisibility {
  const profileVisibility = input.profileVisibility ?? base.profileVisibility;
  return {
    ...base,
    profileVisibility,
    discoverable: profileVisibility === 'private' ? false : (input.discoverable ?? base.discoverable),
    showGpa: input.showGpa ?? base.showGpa,
    availability: {
      weeklyHours: input.weeklyHours === undefined ? base.availability.weeklyHours : input.weeklyHours,
      availableFrom: input.availableFrom === undefined ? base.availability.availableFrom : input.availableFrom,
    },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  withSettings(makeVisibility());
  students.myProfile.mockImplementation(async () => ({ ...amirPayload, visibility: stored }));
  students.updateVisibility.mockImplementation(async (input) => {
    stored = applyInput(stored, input);
    return stored;
  });
  students.unblockCompany.mockImplementation(async (companyId) => {
    stored = { ...stored, blockedCompanies: stored.blockedCompanies.filter((company) => company.id !== companyId) };
    return stored;
  });
  vi.mocked(projectsApi.filters).mockResolvedValue({ skills: [] });
});

describe('Visibility & availability', () => {
  it('explains what companies see and turns discovery on', async () => {
    const user = userEvent.setup();
    const { section } = await renderSection();

    const discover = section.getByRole('switch', { name: 'Let companies find me and invite me to projects' });
    expect(discover).toHaveAttribute('aria-checked', 'false');
    expect(discover).toHaveAccessibleDescription(/Anyone with a company account can find you and invite you/);
    expect(discover).toHaveAccessibleDescription(/never your email/);

    await user.click(discover);

    expect(students.updateVisibility).toHaveBeenCalledWith({ discoverable: true });
    await waitFor(() => expect(discover).toHaveAttribute('aria-checked', 'true'));
    expect(toast.success).toHaveBeenCalledWith('Companies can now find you and invite you to projects');
  });

  it('switches the profile to private with a radio card and disables discovery', async () => {
    withSettings(makeVisibility({ discoverable: true }));
    const user = userEvent.setup();
    const { section } = await renderSection();

    expect(section.getByRole('radio', { name: /Everyone/ })).toBeChecked();
    await user.click(section.getByRole('radio', { name: /Only companies I work with/ }));

    expect(students.updateVisibility).toHaveBeenCalledWith({ profileVisibility: 'private' });
    const discover = section.getByRole('switch', { name: 'Let companies find me and invite me to projects' });
    await waitFor(() => expect(discover).toBeDisabled());
    expect(discover).toHaveAttribute('aria-checked', 'false');
    expect(section.getByText('Set your profile to Everyone to turn this on.')).toBeInTheDocument();
  });

  it('hides the GPA and saves hours per week', async () => {
    const user = userEvent.setup();
    const { section } = await renderSection();

    const gpa = section.getByRole('switch', { name: 'Show my GPA' });
    await user.click(gpa);
    expect(students.updateVisibility).toHaveBeenCalledWith({ showGpa: false });
    await waitFor(() => expect(gpa).toHaveAttribute('aria-checked', 'false'));

    const hours = section.getByRole('combobox', { name: 'Hours per week' });
    expect(within(hours).getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Not specified',
      '5 hours',
      '10 hours',
      '15 hours',
      '20 hours',
      '30 hours',
    ]);
    await user.selectOptions(hours, '15');
    expect(students.updateVisibility).toHaveBeenLastCalledWith({ weeklyHours: 15 });
    await waitFor(() => expect(hours).toHaveValue('15'));
    await user.selectOptions(hours, '');
    expect(students.updateVisibility).toHaveBeenLastCalledWith({ weeklyHours: null });
  });

  it('validates "Available from" on blur before saving it', async () => {
    const { section } = await renderSection();
    const date = section.getByLabelText('Available from');
    expect(date).toHaveAttribute('min', today);
    expect(date).toHaveAttribute('max', addDaysIso(today, 365));

    fireEvent.change(date, { target: { value: addDaysIso(today, -3) } });
    fireEvent.blur(date);
    expect(await section.findByText('Choose a date between today and one year from now')).toBeInTheDocument();
    expect(students.updateVisibility).not.toHaveBeenCalled();

    const start = addDaysIso(today, 14);
    fireEvent.change(date, { target: { value: start } });
    fireEvent.blur(date);
    await waitFor(() => expect(students.updateVisibility).toHaveBeenCalledWith({ availableFrom: start }));
    await waitFor(() => expect(section.queryByText(/between today/)).not.toBeInTheDocument());
  });

  it('lists blocked companies and unblocks them', async () => {
    withSettings(makeVisibility({ blockedCompanies: [stripe] }));
    const user = userEvent.setup();
    const { section } = await renderSection();

    const blocked = section.getByRole('list', { name: 'Blocked companies' });
    expect(within(blocked).getByText('Stripe')).toBeInTheDocument();
    await user.click(section.getByRole('button', { name: 'Unblock Stripe' }));

    expect(students.unblockCompany).toHaveBeenCalledWith('c-stripe');
    expect(await section.findByText("You haven't blocked any companies.")).toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith('Stripe is unblocked');
  });

  it('reports a failed save and keeps the stored value', async () => {
    students.updateVisibility.mockRejectedValue(new ApiError(500, 'INTERNAL_ERROR', 'Could not save'));
    const user = userEvent.setup();
    const { section } = await renderSection();

    const discover = section.getByRole('switch', { name: 'Let companies find me and invite me to projects' });
    await user.click(discover);

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Could not save'));
    expect(discover).toHaveAttribute('aria-checked', 'false');
  });

  it('reverts "Available from" to the stored date when its save fails', async () => {
    const saved = addDaysIso(today, 7);
    withSettings(makeVisibility({ availability: { weeklyHours: 10, availableFrom: saved } }));
    students.updateVisibility.mockRejectedValue(new ApiError(500, 'INTERNAL_ERROR', 'Could not save'));
    const { section } = await renderSection();
    const date = section.getByLabelText('Available from');
    expect(date).toHaveValue(saved);

    fireEvent.change(date, { target: { value: addDaysIso(today, 30) } });
    fireEvent.blur(date);

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Could not save'));
    await waitFor(() => expect(date).toHaveValue(saved));
    expect(date).not.toBeDisabled();
  });

  it('shows the new "Available from" while it saves and keeps it once saved', async () => {
    let finish: (value: StudentVisibility) => void = () => undefined;
    students.updateVisibility.mockImplementation(
      (input) =>
        new Promise((resolve) => {
          finish = (value) => resolve(value);
          stored = applyInput(stored, input);
        }),
    );
    const { section } = await renderSection();
    const date = section.getByLabelText('Available from');
    const start = addDaysIso(today, 21);

    fireEvent.change(date, { target: { value: start } });
    fireEvent.keyDown(date, { key: 'Enter' });

    await waitFor(() => expect(date).toBeDisabled());
    expect(date).toHaveValue(start);
    finish(stored);
    await waitFor(() => expect(date).not.toBeDisabled());
    expect(date).toHaveValue(start);
    expect(students.updateVisibility).toHaveBeenCalledTimes(1);
  });

  it('shows a new choice the moment it is clicked and locks the controls until the save settles', async () => {
    const finishers: Array<() => void> = [];
    students.updateVisibility.mockImplementation(
      (input) =>
        new Promise((resolve) => {
          finishers.push(() => {
            stored = applyInput(stored, input);
            resolve(stored);
          });
        }),
    );
    const { section } = await renderSection();
    const gpa = section.getByRole('switch', { name: 'Show my GPA' });
    const onlyCompanies = section.getByRole('radio', { name: /Only companies I work with/ });

    // No waiting on purpose: the click itself must show the requested value (no flicker back to the stored one).
    fireEvent.click(gpa);
    expect(gpa).toHaveAttribute('aria-checked', 'false');
    expect(onlyCompanies).toBeDisabled();
    await waitFor(() => expect(finishers).toHaveLength(1));
    finishers.shift()?.();
    await waitFor(() => expect(onlyCompanies).not.toBeDisabled());

    fireEvent.click(onlyCompanies);
    expect(onlyCompanies).toBeChecked();
    expect(section.getByRole('radio', { name: /Everyone/ })).not.toBeChecked();
    expect(gpa).toBeDisabled();
    await waitFor(() => expect(finishers).toHaveLength(1));
    finishers.shift()?.();
    await waitFor(() => expect(gpa).not.toBeDisabled());
    expect(onlyCompanies).toBeChecked();
    expect(gpa).toHaveAttribute('aria-checked', 'false');
  });

  it('is focused from /profile/edit#visibility', async () => {
    await renderSection('/profile/edit#visibility');
    await waitFor(() => expect(screen.getByRole('region', { name: 'Visibility & availability' })).toHaveFocus());
  });
});
