import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import { invitationsApi, studentsApi } from '../../api/endpoints';
import type { StudentProfilePayload } from '../../api/types';
import { formatShortDate } from '../../lib/format';
import { makeVisibility } from '../../test/fixtures';
import { renderWithProviders, studentUser } from '../../test/render';
import {
  APPLICATION_ID,
  fromToday,
  INVITATION_ID,
  makeMyApplication,
  makeStudentInvitation,
  unverified,
} from './testFixtures';
import { InvitationsPanel } from './widgets';

vi.mock('../../api/endpoints', () => ({
  invitationsApi: { mine: vi.fn(), accept: vi.fn(), decline: vi.fn() },
  studentsApi: { myProfile: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('../messages/widgets', () => ({
  MessageButton: ({ label, applicationId }: { label?: string; applicationId: string }) => (
    <button type="button" data-application={applicationId}>
      {label ?? 'Message'}
    </button>
  ),
}));

const mine = vi.mocked(invitationsApi.mine);
const accept = vi.mocked(invitationsApi.accept);
const decline = vi.mocked(invitationsApi.decline);
const myProfile = vi.mocked(studentsApi.myProfile);

function renderPanel() {
  const user = userEvent.setup();
  renderWithProviders(<InvitationsPanel />, { user: studentUser, route: '/my-projects?tab=invitations', path: '/my-projects' });
  return user;
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('InvitationsPanel', () => {
  it('shows the invitation card: company, quoted message signed by the recruiter, meta, skills and expiry', async () => {
    mine.mockResolvedValue([makeStudentInvitation()]);
    renderPanel();
    const card = within(await screen.findByRole('article', { name: 'Customer Success Automation Workflow Map' }));
    expect(card.getByText('Stripe')).toBeInTheDocument();
    expect(card.getByText('Verified')).toBeInTheDocument();
    expect(card.getByRole('link', { name: 'https://example.com/brief' })).toHaveAttribute('rel', 'noopener noreferrer nofollow ugc');
    expect(card.getByText('— Sarah Chen, Stripe')).toBeInTheDocument();
    expect(card.getByText('$900 Stipend')).toBeInTheDocument();
    expect(card.getByText(`Expires ${formatShortDate(fromToday(14))}`)).toBeInTheDocument();
    expect(card.getByRole('list', { name: 'Your skills for this project' })).toBeInTheDocument();
    expect(card.getByRole('link', { name: 'View project' })).toHaveAttribute('href', '/projects/00000000-0000-4000-8000-0000000000b1');
    expect(card.queryByText('Not verified yet')).not.toBeInTheDocument();
    expect(mine).toHaveBeenCalledWith('all');
  });

  it('flags unverified companies with a neutral chip and the safety hint', async () => {
    mine.mockResolvedValue([unverified(makeStudentInvitation())]);
    renderPanel();
    expect(await screen.findByText('Not verified yet')).toBeInTheDocument();
    expect(screen.getByText(/Never share passwords or pay to get a project/)).toBeInTheDocument();
  });

  it('shows muted cards with a pill for expired, declined and withdrawn invitations, without actions', async () => {
    mine.mockResolvedValue([
      makeStudentInvitation({ id: 'a', status: 'expired' }),
      makeStudentInvitation({ id: 'b', status: 'declined', respondedAt: new Date().toISOString() }),
      makeStudentInvitation({ id: 'c', status: 'cancelled', respondedAt: new Date().toISOString() }),
    ]);
    renderPanel();
    expect(await screen.findByText('Expired')).toBeInTheDocument();
    expect(screen.getByText('Declined')).toBeInTheDocument();
    expect(screen.getByText('Withdrawn by company')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Past invitations' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Accept & start/ })).not.toBeInTheDocument();
  });

  it('Accept & start: confirms, accepts, toasts and then offers "Say hi to Stripe"', async () => {
    mine.mockResolvedValueOnce([makeStudentInvitation()]);
    mine.mockResolvedValue([makeStudentInvitation({ status: 'accepted', applicationId: APPLICATION_ID })]);
    accept.mockResolvedValue(makeMyApplication());
    const user = renderPanel();
    await user.click(await screen.findByRole('button', { name: 'Accept & start' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Start Customer Success Automation Workflow Map?' }));
    await user.click(dialog.getByRole('button', { name: 'Accept & start' }));
    await waitFor(() => expect(accept).toHaveBeenCalledWith(INVITATION_ID));
    expect(toast.success).toHaveBeenCalledWith(
      "You're in! Customer Success Automation Workflow Map has started",
      expect.objectContaining({ action: expect.objectContaining({ label: 'Say hi to Stripe' }) }),
    );
    const sayHi = await screen.findByRole('button', { name: 'Say hi to Stripe' });
    expect(sayHi).toHaveAttribute('data-application', APPLICATION_ID);
    expect(screen.getByText('Accepted')).toBeInTheDocument();
  });

  it('shows a failed accept as a toast', async () => {
    mine.mockResolvedValue([makeStudentInvitation()]);
    accept.mockRejectedValue(new ApiError(409, 'CONFLICT', 'This invitation is no longer open'));
    const user = renderPanel();
    await user.click(await screen.findByRole('button', { name: 'Accept & start' }));
    const dialog = within(await screen.findByRole('dialog'));
    await user.click(dialog.getByRole('button', { name: 'Accept & start' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('This invitation is no longer open'));
  });

  it('Decline: reason chips and the block checkbox are sent', async () => {
    mine.mockResolvedValue([makeStudentInvitation()]);
    decline.mockResolvedValue(makeStudentInvitation({ status: 'declined' }));
    const user = renderPanel();
    await user.click(await screen.findByRole('button', { name: 'Decline' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Decline this invitation?' }));
    await user.click(dialog.getByRole('button', { name: "I'm too busy right now" }));
    await user.click(dialog.getByRole('checkbox', { name: "Don't let Stripe invite me again" }));
    await user.click(dialog.getByRole('button', { name: 'Decline invitation' }));
    await waitFor(() => expect(decline).toHaveBeenCalledWith(INVITATION_ID, { reason: 'busy', blockCompany: true }));
    expect(toast.success).toHaveBeenCalledWith('Invitation declined');
  });

  it('empty state: asks to turn on Open to projects', async () => {
    mine.mockResolvedValue([]);
    myProfile.mockResolvedValue({ visibility: makeVisibility({ discoverable: false }) } as StudentProfilePayload);
    renderPanel();
    expect(await screen.findByText('No invitations yet')).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Turn on Open to projects' })).toHaveAttribute('href', '/profile/edit#visibility');
  });

  it('empty state for a student who is already discoverable', async () => {
    mine.mockResolvedValue([]);
    myProfile.mockResolvedValue({ visibility: makeVisibility({ discoverable: true }) } as StudentProfilePayload);
    renderPanel();
    expect(await screen.findByText(/You're open to projects/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse projects' })).toHaveAttribute('href', '/projects');
  });

  it('shows an error with retry', async () => {
    mine.mockRejectedValueOnce(new ApiError(500, 'INTERNAL_ERROR', 'Boom'));
    mine.mockResolvedValue([]);
    myProfile.mockResolvedValue({ visibility: null } as StudentProfilePayload);
    const user = renderPanel();
    expect(await screen.findByText('Boom')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No invitations yet')).toBeInTheDocument();
  });
});
