import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import { companyApi, invitationsApi } from '../../api/endpoints';
import { companyUser, renderWithProviders, studentUser } from '../../test/render';
import { makeCompanyInvitation, makeCompanyList, makeProjectRow, OTHER_PROJECT_ID, PROJECT_ID, STUDENT_ID } from './testFixtures';
import { InviteToProjectButton } from './widgets';

vi.mock('../../api/endpoints', () => ({
  companyApi: { projects: vi.fn() },
  invitationsApi: { companyList: vi.fn(), invite: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const projects = vi.mocked(companyApi.projects);
const companyList = vi.mocked(invitationsApi.companyList);
const invite = vi.mocked(invitationsApi.invite);

const STUDENT = { id: STUDENT_ID, fullName: 'Amir Zhanseitov' };

async function openModal(props: { defaultProjectId?: string } = {}) {
  const user = userEvent.setup();
  renderWithProviders(<InviteToProjectButton student={STUDENT} {...props} />, { user: companyUser });
  await user.click(screen.getByRole('button', { name: 'Invite to project' }));
  const dialog = within(await screen.findByRole('dialog', { name: 'Invite Amir Zhanseitov' }));
  return { user, dialog };
}

beforeEach(() => {
  vi.resetAllMocks();
  projects.mockResolvedValue([
    makeProjectRow({ id: PROJECT_ID, title: 'CS Automation' }),
    makeProjectRow({ id: OTHER_PROJECT_ID, title: 'UI Redesign' }),
    makeProjectRow({ id: 'closed', title: 'Closed listing', status: 'closed' }),
    makeProjectRow({ id: 'expired', title: 'Expired listing', isExpired: true }),
  ]);
  companyList.mockResolvedValue(
    makeCompanyList({ unavailableProjects: [{ projectId: OTHER_PROJECT_ID, reason: 'already_invited' }] }),
  );
  invite.mockResolvedValue(makeCompanyInvitation());
});

describe('InviteToProjectButton', () => {
  it('renders nothing for students and anonymous visitors', () => {
    const { container } = renderWithProviders(<InviteToProjectButton student={STUDENT} />, { user: studentUser });
    expect(container).toBeEmptyDOMElement();
    renderWithProviders(<InviteToProjectButton student={STUDENT} />, { user: null });
    expect(screen.queryByRole('button', { name: 'Invite to project' })).not.toBeInTheDocument();
  });

  it('lists only open projects, disables unavailable ones with the reason and shows the quota and hint', async () => {
    const { dialog } = await openModal();
    const select = await dialog.findByRole('combobox', { name: 'Project' });
    const options = within(select).getAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual(['CS Automation', 'UI Redesign (already invited)']);
    expect(options[1]).toBeDisabled();
    expect(select).toHaveValue(PROJECT_ID);
    expect(companyList).toHaveBeenCalledWith({ studentId: STUDENT_ID });
    expect(dialog.getByText('2 of 30 pending invitations')).toBeInTheDocument();
    expect(dialog.getByText('If they accept, the project starts immediately.')).toBeInTheDocument();
    const message = dialog.getByRole('textbox', { name: 'Message' });
    expect((message as HTMLTextAreaElement).value.startsWith('Hi Amir, ')).toBe(true);
    expect(dialog.getByText(`${(message as HTMLTextAreaElement).value.length} / 1000`)).toBeInTheDocument();
  });

  it('sends the invitation for the chosen project and confirms with a toast', async () => {
    const { user, dialog } = await openModal({ defaultProjectId: PROJECT_ID });
    const message = await dialog.findByRole('textbox', { name: 'Message' });
    await user.clear(message);
    await user.type(message, '  Hi Amir, join us!  ');
    await user.click(dialog.getByRole('button', { name: 'Send invitation' }));
    expect(invite).toHaveBeenCalledWith(PROJECT_ID, { studentId: STUDENT_ID, message: 'Hi Amir, join us!' });
    expect(toast.success).toHaveBeenCalledWith('Invitation sent to Amir Zhanseitov');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows server errors inline and keeps the modal open', async () => {
    invite.mockRejectedValueOnce(new ApiError(409, 'CONFLICT', 'You have 30 pending invitations. Wait for replies or cancel one'));
    const { user, dialog } = await openModal();
    await dialog.findByRole('combobox', { name: 'Project' });
    await user.click(dialog.getByRole('button', { name: 'Send invitation' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent('You have 30 pending invitations. Wait for replies or cancel one');
  });

  it('maps a message field error onto the textarea', async () => {
    invite.mockRejectedValueOnce(
      new ApiError(400, 'VALIDATION_ERROR', 'Invalid', [{ field: 'message', message: 'Message must be at most 1000 characters' }]),
    );
    const { user, dialog } = await openModal();
    await dialog.findByRole('combobox', { name: 'Project' });
    await user.click(dialog.getByRole('button', { name: 'Send invitation' }));
    expect(await dialog.findByText('Message must be at most 1000 characters')).toBeInTheDocument();
    expect(dialog.getByRole('textbox', { name: 'Message' })).toHaveAttribute('aria-invalid', 'true');
  });

  it('blocks sending at the pending limit', async () => {
    companyList.mockResolvedValue(makeCompanyList({ quota: { pending: 5, limit: 5, sentLast24h: 7, dailyLimit: 20 } }));
    const { dialog } = await openModal();
    expect(await dialog.findByText('5 of 5 pending invitations · 7 of 20 sent in the last 24 hours')).toBeInTheDocument();
    expect(dialog.getByText(/cancel a pending invitation/i)).toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Send invitation' })).toBeDisabled();
  });

  it('offers to create a project when none is open', async () => {
    projects.mockResolvedValue([makeProjectRow({ status: 'closed' })]);
    const { dialog } = await openModal();
    expect(await dialog.findByText('You have no open projects')).toBeInTheDocument();
    expect(dialog.getByRole('link', { name: 'Create a project' })).toHaveAttribute('href', '/company/projects/new');
    expect(dialog.queryByRole('button', { name: 'Send invitation' })).not.toBeInTheDocument();
  });
});
