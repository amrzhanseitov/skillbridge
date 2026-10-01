import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import { applicationsApi, projectsApi } from '../../api/endpoints';
import { renderWithProviders, studentUser } from '../../test/render';
import { ProjectDetailsPage } from './ProjectDetailsPage';
import { makeApplication, makeProject, PROJECT_ID } from './testFixtures';

vi.mock('../../api/endpoints', () => ({
  projectsApi: { get: vi.fn() },
  applicationsApi: { apply: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const getProject = vi.mocked(projectsApi.get);
const apply = vi.mocked(applicationsApi.apply);

async function openModal() {
  const user = userEvent.setup();
  const result = renderWithProviders(<ProjectDetailsPage />, {
    user: studentUser,
    route: `/projects/${PROJECT_ID}`,
    path: '/projects/:projectId',
  });
  await user.click(await screen.findByRole('button', { name: 'Apply Now' }));
  const dialog = await screen.findByRole('dialog', { name: /^Apply to / });
  return { user, dialog: within(dialog), ...result };
}

beforeEach(() => {
  getProject.mockReset();
  apply.mockReset();
  vi.mocked(toast.success).mockReset();
  getProject.mockResolvedValue(makeProject());
});

describe('ApplyModal', () => {
  it('suggests a little more detail below 50 characters without blocking the submit', async () => {
    apply.mockResolvedValue(makeApplication(makeProject(), 'I like it'));
    const { user, dialog } = await openModal();
    const box = dialog.getByRole('textbox', { name: 'Why are you a great fit?' });
    expect(dialog.getByText(/Optional — mention relevant coursework/)).toBeInTheDocument();

    await user.type(box, 'I like it');
    expect(dialog.getByText(/A sentence or two about relevant work helps Stripe choose you \(9 \/ 50/)).toBeInTheDocument();
    await user.type(box, ' — I redesigned two checkout flows in Figma for course projects.');
    expect(dialog.queryByText(/A sentence or two/)).not.toBeInTheDocument();

    await user.clear(box);
    await user.type(box, 'Short note');
    await user.click(dialog.getByRole('button', { name: 'Submit application' }));
    expect(apply).toHaveBeenCalledWith(PROJECT_ID, { motivation: 'Short note' });
  });

  it('starts with focus in the motivation field', async () => {
    const { dialog } = await openModal();
    expect(dialog.getByRole('textbox', { name: 'Why are you a great fit?' })).toHaveFocus();
  });

  it('forgets the last error but keeps the draft after Cancel', async () => {
    apply.mockRejectedValueOnce(
      new ApiError(400, 'VALIDATION_ERROR', 'Invalid input', [{ field: 'motivation', message: 'Motivation is too long' }]),
    );
    const { user, dialog } = await openModal();
    await user.type(dialog.getByRole('textbox', { name: 'Why are you a great fit?' }), 'My draft');
    await user.click(dialog.getByRole('button', { name: 'Submit application' }));
    expect(await dialog.findByText('Motivation is too long')).toBeInTheDocument();

    await user.click(dialog.getByRole('button', { name: 'Cancel' }));
    await user.click(screen.getByRole('button', { name: 'Apply Now' }));

    const reopened = within(await screen.findByRole('dialog', { name: /^Apply to / }));
    expect(reopened.queryByText('Motivation is too long')).not.toBeInTheDocument();
    expect(reopened.getByRole('textbox', { name: 'Why are you a great fit?' })).toHaveValue('My draft');
  });

  it('counts characters live and caps the motivation at 2000', async () => {
    const { user, dialog } = await openModal();
    const textarea = dialog.getByRole('textbox', { name: 'Why are you a great fit?' });

    expect(dialog.getByText('0 / 2000')).toBeInTheDocument();
    expect(textarea).toHaveAttribute('maxLength', '2000');
    await user.type(textarea, 'Hello');
    expect(dialog.getByText('5 / 2000')).toBeInTheDocument();
  });

  it('submits the application, notifies, refreshes queries and closes', async () => {
    const project = makeProject();
    apply.mockResolvedValue(makeApplication(project, 'I shipped two checkout redesigns.'));
    getProject.mockResolvedValueOnce(project).mockResolvedValue({ ...project, myApplication: { id: 'application-1', status: 'applied' } });
    const { user, dialog, queryClient } = await openModal();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');

    await user.type(dialog.getByRole('textbox', { name: 'Why are you a great fit?' }), '  I shipped two checkout redesigns.  ');
    await user.click(dialog.getByRole('button', { name: 'Submit application' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(apply).toHaveBeenCalledWith(PROJECT_ID, { motivation: 'I shipped two checkout redesigns.' });
    expect(toast.success).toHaveBeenCalledWith('Application sent to Stripe');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['projects'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['applications'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['notifications'] });
    expect(await screen.findByText('Your application is being reviewed')).toBeInTheDocument();
  });

  it('allows an empty motivation', async () => {
    apply.mockResolvedValue(makeApplication(makeProject()));
    const { user, dialog } = await openModal();

    await user.click(dialog.getByRole('button', { name: 'Submit application' }));

    await waitFor(() => expect(apply).toHaveBeenCalledWith(PROJECT_ID, { motivation: '' }));
  });

  it('keeps the modal open and shows the server error', async () => {
    apply.mockRejectedValue(new ApiError(409, 'CONFLICT', 'You have already applied to this project'));
    const { user, dialog } = await openModal();

    await user.click(dialog.getByRole('button', { name: 'Submit application' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent('You have already applied to this project');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('shows validation errors on the field', async () => {
    apply.mockRejectedValue(
      new ApiError(400, 'VALIDATION_ERROR', 'Invalid input', [{ field: 'motivation', message: 'Motivation is too long' }]),
    );
    const { user, dialog } = await openModal();

    await user.click(dialog.getByRole('button', { name: 'Submit application' }));

    expect(await dialog.findByText('Motivation is too long')).toBeInTheDocument();
    expect(dialog.getByRole('textbox', { name: 'Why are you a great fit?' })).toHaveAttribute('aria-invalid', 'true');
  });

  it('closes with Cancel without applying', async () => {
    const { user, dialog } = await openModal();

    await user.click(dialog.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(apply).not.toHaveBeenCalled();
  });
});
