import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import { applicationsApi, messagesApi, projectsApi } from '../../api/endpoints';
import type { MyApplication } from '../../api/types';
import { addDaysIso } from '../../lib/dates';
import { formatShortDate, todayIso } from '../../lib/format';
import { renderWithProviders, studentUser } from '../../test/render';
import { MyProjectsPage } from './MyProjectsPage';
import {
  appliedApp,
  changesRequestedApp,
  endedApp,
  feedbackDeclinedApp,
  inProgressApp,
  invitedApp,
  leftApp,
  makeProjectDetails,
  stripeProject,
} from './testData';
import { pendingInvitationCount } from './widgetMocks';

vi.mock('../../api/endpoints', () => ({
  applicationsApi: { mine: vi.fn(), withdraw: vi.fn(), submit: vi.fn(), leave: vi.fn() },
  projectsApi: { get: vi.fn() },
  messagesApi: { threads: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('../messages/widgets', () => import('./widgetMocks').then((m) => m.messageWidgets));
vi.mock('../invitations/widgets', () => import('./widgetMocks').then((m) => m.invitationWidgets));

const mine = vi.mocked(applicationsApi.mine);
const submit = vi.mocked(applicationsApi.submit);
const leave = vi.mocked(applicationsApi.leave);
const threads = vi.mocked(messagesApi.threads);

function renderPage(route = '/my-projects') {
  return renderWithProviders(<MyProjectsPage />, { user: studentUser, route, path: '/my-projects' });
}

async function rowFor(title: string) {
  const heading = await screen.findByRole('heading', { name: title });
  const row = heading.closest('li');
  if (!row) throw new Error(`No row for ${title}`);
  return within(row);
}

beforeEach(() => {
  vi.resetAllMocks();
  pendingInvitationCount.mockReturnValue(0);
  threads.mockResolvedValue({ items: [], unreadTotal: 0 });
  vi.mocked(projectsApi.get).mockResolvedValue(makeProjectDetails(stripeProject, ['Prototype']));
});

describe('Invitations tab', () => {
  it('is the last tab and shows a navy count chip while invitations are pending', async () => {
    pendingInvitationCount.mockReturnValue(2);
    mine.mockResolvedValue([]);
    renderPage();

    const tabs = within(await screen.findByRole('navigation', { name: 'Filter applications' })).getAllByRole('link');
    expect(tabs.map((tab) => tab.textContent)).toEqual(['All Applications', 'Active', 'Submitted', 'Completed', 'Invitations 2']);
    expect(screen.getByRole('link', { name: 'Invitations 2' })).toHaveAttribute('href', '/my-projects?tab=invitations');
  });

  it('hides the chip when nothing is pending', async () => {
    mine.mockResolvedValue([]);
    renderPage();
    expect(await screen.findByRole('link', { name: 'Invitations' })).toBeInTheDocument();
  });

  it('renders the invitations panel instead of the application list', async () => {
    renderPage('/my-projects?tab=invitations');

    expect(await screen.findByText('Invitations panel')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Invitations' })).toHaveAttribute('aria-current', 'page');
    expect(mine).not.toHaveBeenCalled();
    expect(screen.queryByRole('list', { name: 'Your applications' })).not.toBeInTheDocument();
  });
});

describe('workflow rows', () => {
  it('shows the due date instead of the deadline while the work is in progress', async () => {
    const dueDate = addDaysIso(todayIso(), 9);
    mine.mockResolvedValue([{ ...inProgressApp, acceptedAt: '2026-09-20T09:00:00.000Z', dueDate }, appliedApp]);
    renderPage();

    const row = await rowFor(inProgressApp.project.title);
    expect(row.getByText('Due')).toBeInTheDocument();
    expect(row.getByText(`${formatShortDate(dueDate)} · 9 days left`)).toBeInTheDocument();
    expect(row.queryByText('Deadline')).not.toBeInTheDocument();
    const applied = await rowFor(appliedApp.project.title);
    expect(applied.getByText('Deadline')).toBeInTheDocument();
  });

  it('shows the change request as a warning banner and turns the action into "Resubmit"', async () => {
    mine.mockResolvedValue([changesRequestedApp]);
    renderPage();

    const row = await rowFor(changesRequestedApp.project.title);
    const banner = within(row.getByRole('region', { name: 'Changes requested by Stripe' }));
    expect(banner.getByText('Round 1 of 2')).toBeInTheDocument();
    expect(banner.getByRole('link', { name: 'https://example.com/spec' })).toHaveAttribute('rel', 'noopener noreferrer nofollow ugc');
    expect(row.getByRole('button', { name: 'Resubmit' })).toBeInTheDocument();
    expect(row.queryByRole('button', { name: 'Submit Deliverables' })).not.toBeInTheDocument();
  });

  it('resubmits from a dialog prefilled with the previous work and the change request', async () => {
    mine.mockResolvedValue([changesRequestedApp]);
    submit.mockResolvedValue({ ...changesRequestedApp, status: 'submitted', lastChangeRequest: null });
    const user = userEvent.setup();
    renderPage();

    await user.click((await rowFor(changesRequestedApp.project.title)).getByRole('button', { name: 'Resubmit' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Resubmit deliverables' }));
    expect(dialog.getByText('Stripe asked for changes')).toBeInTheDocument();
    expect(dialog.getByText(/Please add the mobile breakpoints/)).toBeInTheDocument();
    const link = dialog.getByLabelText('Link to your work');
    expect(link).toHaveValue('https://github.com/amir-zh/checkout-redesign');
    expect(dialog.getByLabelText('Notes for Stripe')).toHaveValue('Prototype and research notes.');

    await user.clear(link);
    await user.type(link, 'https://github.com/amir-zh/checkout-redesign-v2');
    await user.click(dialog.getByRole('button', { name: 'Resubmit' }));

    await waitFor(() =>
      expect(submit).toHaveBeenCalledWith('app-changes', {
        linkUrl: 'https://github.com/amir-zh/checkout-redesign-v2',
        notes: 'Prototype and research notes.',
      }),
    );
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Deliverables resubmitted to Stripe'));
  });

  it('shows the company feedback on declined rows, and "Ended" once the work had started', async () => {
    mine.mockResolvedValue([feedbackDeclinedApp, endedApp]);
    renderPage();

    const declined = await rowFor(feedbackDeclinedApp.project.title);
    expect(declined.getByText('Feedback from Linear')).toBeInTheDocument();
    expect(declined.getByText(feedbackDeclinedApp.decisionReason)).toBeInTheDocument();
    expect(declined.getByText('Declined')).toBeInTheDocument();

    const ended = await rowFor(endedApp.project.title);
    expect(ended.getByText('Ended')).toBeInTheDocument();
    expect(ended.queryByText('Declined')).not.toBeInTheDocument();
    expect(ended.getByText('Feedback from Notion')).toBeInTheDocument();
    expect(ended.getByRole('link', { name: 'View Project' })).toHaveAttribute('href', '/projects/project-notion');
  });

  it('marks left projects with a "Left" pill', async () => {
    mine.mockResolvedValue([leftApp]);
    renderPage();

    const row = await rowFor(leftApp.project.title);
    expect(row.getByText('Left')).toBeInTheDocument();
    expect(row.queryByText('Withdrawn')).not.toBeInTheDocument();
    expect(row.queryByText(/Feedback from/)).not.toBeInTheDocument();
  });

  it('places a message button on rows the conversation belongs to', async () => {
    mine.mockResolvedValue([appliedApp, feedbackDeclinedApp]);
    renderPage();

    const applied = await rowFor(appliedApp.project.title);
    expect(applied.getByRole('button', { name: 'Message Vercel' })).toHaveAttribute('data-variant', 'icon');
    const declined = await rowFor(feedbackDeclinedApp.project.title);
    expect(declined.queryByRole('button', { name: /Message/ })).not.toBeInTheDocument();
  });

  it('shows an "Invited" chip and "Say hi" until the conversation has started', async () => {
    mine.mockResolvedValue([invitedApp]);
    renderPage();

    const row = await rowFor(invitedApp.project.title);
    expect(row.getByText('Invited')).toBeInTheDocument();
    expect(await row.findByRole('button', { name: 'Say hi to Stripe' })).toBeInTheDocument();
    expect(threads).toHaveBeenCalled();
  });

  it('shows the plain message button once the invited conversation has messages', async () => {
    threads.mockResolvedValue({
      unreadTotal: 0,
      items: [
        {
          applicationId: invitedApp.id,
          applicationStatus: 'in_progress',
          project: { id: invitedApp.project.id, title: invitedApp.project.title },
          counterpart: { name: 'Stripe', avatarUrl: null, role: 'company', studentId: null, company: invitedApp.project.company },
          lastMessage: { preview: 'Hi!', createdAt: '2026-09-25T10:00:00.000Z', mine: true },
          unreadCount: 0,
        },
      ],
    });
    mine.mockResolvedValue([invitedApp]);
    renderPage();

    const row = await rowFor(invitedApp.project.title);
    await waitFor(() => expect(threads).toHaveBeenCalled());
    expect(await row.findByRole('button', { name: 'Message Stripe' })).toBeInTheDocument();
    expect(row.queryByRole('button', { name: 'Say hi to Stripe' })).not.toBeInTheDocument();
  });

  it('keeps the list loading until the thread list decides between "Say hi" and the icon button', async () => {
    let resolveThreads: (list: Awaited<ReturnType<typeof messagesApi.threads>>) => void = () => undefined;
    threads.mockReturnValue(new Promise((resolve) => (resolveThreads = resolve)));
    mine.mockResolvedValue([invitedApp]);
    renderPage();

    await waitFor(() => expect(threads).toHaveBeenCalled());
    expect(screen.getByRole('status')).toHaveTextContent('Loading your projects');
    expect(screen.queryByRole('button', { name: 'Message Stripe' })).not.toBeInTheDocument();

    resolveThreads({ items: [], unreadTotal: 0 });
    const row = await rowFor(invitedApp.project.title);
    expect(row.getByRole('button', { name: 'Say hi to Stripe' })).toBeInTheDocument();
    expect(row.queryByRole('button', { name: 'Message Stripe' })).not.toBeInTheDocument();
  });

  it('falls back to the icon button when the thread list cannot be loaded', async () => {
    threads.mockRejectedValue(new ApiError(500, 'INTERNAL_ERROR', 'Server error'));
    mine.mockResolvedValue([invitedApp]);
    renderPage();

    const row = await rowFor(invitedApp.project.title);
    expect(row.getByRole('button', { name: 'Message Stripe' })).toHaveAttribute('data-variant', 'icon');
  });

  it('does not load the thread list when no row can say hi', async () => {
    mine.mockResolvedValue([inProgressApp, appliedApp]);
    renderPage();

    await rowFor(inProgressApp.project.title);
    expect(threads).not.toHaveBeenCalled();
  });
});

describe('Leave project', () => {
  async function openLeaveDialog(application: MyApplication = inProgressApp) {
    mine.mockResolvedValue([application]);
    const user = userEvent.setup();
    renderPage('/my-projects?tab=active');
    const row = await rowFor(application.project.title);
    await user.click(row.getByRole('button', { name: `More actions for ${application.project.title}` }));
    await user.click(await screen.findByRole('button', { name: 'Leave project' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Leave this project?' }));
    return { user, dialog };
  }

  it('leaves with an optional reason and refreshes the list', async () => {
    leave.mockResolvedValue({ ...inProgressApp, status: 'withdrawn', acceptedAt: '2026-09-20T09:00:00.000Z' });
    const { user, dialog } = await openLeaveDialog();
    expect(dialog.getByText(/Stripe will be notified/)).toBeInTheDocument();

    await user.type(dialog.getByLabelText('Reason (optional)'), '  Exams came up  ');
    await user.click(dialog.getByRole('button', { name: 'Leave project' }));

    await waitFor(() => expect(leave).toHaveBeenCalledWith('app-in-progress', { reason: 'Exams came up' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(toast.success).toHaveBeenCalledWith('You left the project', { description: inProgressApp.project.title });
    expect(mine.mock.calls.length).toBeGreaterThan(1);
  });

  it('limits the reason to 500 characters and keeps the dialog open on API errors', async () => {
    leave.mockRejectedValue(new ApiError(409, 'CONFLICT', 'You can only leave a project that is in progress'));
    const { user, dialog } = await openLeaveDialog();
    const reason = dialog.getByLabelText('Reason (optional)');

    await user.click(reason);
    await user.paste('r'.repeat(501));
    await user.click(dialog.getByRole('button', { name: 'Leave project' }));
    expect(dialog.getByText('Keep the reason under 500 characters.')).toBeInTheDocument();
    expect(leave).not.toHaveBeenCalled();

    await user.clear(reason);
    await user.click(dialog.getByRole('button', { name: 'Leave project' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('You can only leave a project that is in progress'));
    expect(leave).toHaveBeenCalledWith('app-in-progress', { reason: '' });
    expect(screen.getByRole('dialog', { name: 'Leave this project?' })).toBeInTheDocument();
  });

  it('is offered only while the work is in progress', async () => {
    mine.mockResolvedValue([appliedApp]);
    renderPage();
    const row = await rowFor(appliedApp.project.title);
    expect(row.queryByRole('button', { name: /More actions/ })).not.toBeInTheDocument();
  });
});
