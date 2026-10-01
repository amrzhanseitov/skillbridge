import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import { applicationsApi } from '../../api/endpoints';
import type { MyApplication, MyApplicationsTab } from '../../api/types';
import { TEST_CERTIFICATE_CODE } from '../../test/fixtures';
import { renderWithProviders, studentUser } from '../../test/render';
import { MyProjectsPage } from './MyProjectsPage';
import { allApps, appliedApp, completedApp, declinedApp, inProgressApp, submittedApp } from './testData';

vi.mock('../../api/endpoints', () => ({
  applicationsApi: { mine: vi.fn(), withdraw: vi.fn(), submit: vi.fn(), events: vi.fn() },
  projectsApi: { get: vi.fn() },
  messagesApi: { threads: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('../messages/widgets', () => import('./widgetMocks').then((m) => m.messageWidgets));
vi.mock('../invitations/widgets', () => import('./widgetMocks').then((m) => m.invitationWidgets));

const mine = vi.mocked(applicationsApi.mine);
const withdraw = vi.mocked(applicationsApi.withdraw);
const events = vi.mocked(applicationsApi.events);

function renderPage(route = '/my-projects') {
  return renderWithProviders(<MyProjectsPage />, { user: studentUser, route, path: '/my-projects' });
}

/** The <li> that contains the given project title. */
function rowFor(title: string): HTMLElement {
  const row = screen.getByRole('heading', { name: title }).closest('li');
  if (!row) throw new Error(`No row for ${title}`);
  return row;
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('MyProjectsPage tabs', () => {
  it('defaults to "All Applications" and loads the all tab', async () => {
    mine.mockResolvedValue([...allApps]);
    renderPage();

    expect(await screen.findByRole('heading', { name: inProgressApp.project.title })).toBeInTheDocument();
    expect(mine).toHaveBeenCalledWith('all');
    expect(screen.getByRole('heading', { level: 1, name: 'My Projects' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'All Applications' })).toHaveAttribute('aria-current', 'page');
    expect(document.title).toBe('My Projects · SkillBridge');
  });

  it('reads the tab from the URL and writes it back when another tab is clicked', async () => {
    const byTab: Record<MyApplicationsTab, MyApplication[]> = {
      all: [...allApps],
      active: [inProgressApp, appliedApp],
      submitted: [submittedApp],
      completed: [completedApp],
    };
    mine.mockImplementation(async (tab) => byTab[tab]);
    const user = userEvent.setup();
    const { router } = renderPage('/my-projects?tab=submitted');

    expect(await screen.findByRole('heading', { name: submittedApp.project.title })).toBeInTheDocument();
    expect(mine).toHaveBeenCalledWith('submitted');
    expect(screen.getByRole('link', { name: 'Submitted' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Active' })).not.toHaveAttribute('aria-current');

    await user.click(screen.getByRole('link', { name: 'Active' }));

    await waitFor(() => expect(router.state.location.search).toBe('?tab=active'));
    expect(await screen.findByRole('heading', { name: appliedApp.project.title })).toBeInTheDocument();
    expect(mine).toHaveBeenLastCalledWith('active');
    expect(screen.getByRole('link', { name: 'Active' })).toHaveAttribute('aria-current', 'page');

    await user.click(screen.getByRole('link', { name: 'All Applications' }));
    await waitFor(() => expect(router.state.location.search).toBe('?tab=all'));
    expect(await screen.findByRole('heading', { name: declinedApp.project.title })).toBeInTheDocument();
  });

  it('falls back to the all tab for unknown values', async () => {
    mine.mockResolvedValue([]);
    renderPage('/my-projects?tab=archived');

    expect(await screen.findByText("You haven't applied to any projects yet")).toBeInTheDocument();
    expect(mine).toHaveBeenCalledWith('all');
    expect(screen.getByRole('link', { name: 'All Applications' })).toHaveAttribute('aria-current', 'page');
  });
});

describe('MyProjectsPage rows', () => {
  it('shows project, company, deadline, status and the action for every status', async () => {
    mine.mockResolvedValue([...allApps]);
    renderPage();
    await screen.findByRole('heading', { name: inProgressApp.project.title });

    const inProgress = within(rowFor(inProgressApp.project.title));
    expect(inProgress.getByRole('link', { name: inProgressApp.project.title })).toHaveAttribute('href', '/projects/project-stripe');
    expect(inProgress.getByText('Stripe')).toBeInTheDocument();
    expect(inProgress.getByText('Verified')).toBeInTheDocument();
    expect(inProgress.getByText('Deadline')).toBeInTheDocument();
    expect(inProgress.getByText('Oct 15, 2026')).toBeInTheDocument();
    expect(inProgress.getByText('In Progress')).toBeInTheDocument();
    expect(inProgress.getByRole('button', { name: 'Submit Deliverables' })).toBeInTheDocument();

    const applied = within(rowFor(appliedApp.project.title));
    expect(applied.getByText('Applied')).toBeInTheDocument();
    expect(applied.getByText('Oct 25, 2026')).toBeInTheDocument();
    expect(applied.getByRole('button', { name: 'Withdraw' })).toBeInTheDocument();

    const submitted = within(rowFor(submittedApp.project.title));
    expect(submitted.getByText('Submitted')).toBeInTheDocument();
    expect(submitted.getByRole('button', { name: 'View Submission' })).toBeInTheDocument();

    const completed = within(rowFor(completedApp.project.title));
    expect(completed.getByText('Completed')).toBeInTheDocument();
    expect(completed.getByText('Completed Oct 01')).toBeInTheDocument();
    expect(completed.getByRole('link', { name: 'View Passport' })).toHaveAttribute('href', '/passport');

    const declined = within(rowFor(declinedApp.project.title));
    expect(declined.getByText('Declined')).toBeInTheDocument();
    expect(declined.getByRole('link', { name: 'View Project' })).toHaveAttribute('href', '/projects/project-linear');
  });

  it('hides the verified tag for unverified companies', async () => {
    const unverified: MyApplication = {
      ...appliedApp,
      project: { ...appliedApp.project, company: { ...appliedApp.project.company, isVerified: false } },
    };
    mine.mockResolvedValue([unverified]);
    renderPage();

    const row = within(await screen.findByRole('listitem'));
    expect(row.getByText('Vercel')).toBeInTheDocument();
    expect(row.queryByText('Verified')).not.toBeInTheDocument();
  });

  it.each([
    ['all', "You haven't applied to any projects yet"],
    ['active', 'No active projects right now'],
    ['submitted', 'Nothing is waiting for review'],
    ['completed', 'No completed projects yet — finish one to earn verified skills'],
  ] as const)('shows the %s empty state with a browse action', async (tab, title) => {
    mine.mockResolvedValue([]);
    renderPage(`/my-projects?tab=${tab}`);

    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse projects' })).toHaveAttribute('href', '/projects');
  });

  it('shows skeleton rows while loading', async () => {
    mine.mockReturnValue(new Promise(() => {}));
    renderPage();

    expect(await screen.findByRole('status')).toHaveTextContent('Loading your projects');
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
  });

  it('shows an error state and retries', async () => {
    mine.mockRejectedValueOnce(new ApiError(500, 'INTERNAL_ERROR', 'Database unavailable')).mockResolvedValue([appliedApp]);
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText('Database unavailable')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('heading', { name: appliedApp.project.title })).toBeInTheDocument();
    expect(mine).toHaveBeenCalledTimes(2);
  });
});

describe('MyProjectsPage certificates and activity (W2C)', () => {
  it('links the certificate on completed rows only', async () => {
    mine.mockResolvedValue([...allApps]);
    renderPage();
    await screen.findByRole('heading', { name: completedApp.project.title });

    const completed = within(rowFor(completedApp.project.title));
    expect(completed.getByRole('link', { name: 'View certificate' })).toHaveAttribute('href', `/verify/${TEST_CERTIFICATE_CODE}`);
    for (const app of [inProgressApp, appliedApp, submittedApp, declinedApp]) {
      expect(within(rowFor(app.project.title)).queryByRole('link', { name: 'View certificate' })).not.toBeInTheDocument();
    }
  });

  it('opens the activity timeline of a row', async () => {
    mine.mockResolvedValue([...allApps]);
    events.mockResolvedValue([
      { id: 'e1', type: 'applied', note: '', actorRole: 'student', createdAt: '2026-09-10T09:00:00.000Z' },
      { id: 'e2', type: 'accepted', note: '', actorRole: 'company', createdAt: '2026-09-12T09:00:00.000Z' },
    ]);
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole('heading', { name: inProgressApp.project.title });

    for (const app of allApps) {
      expect(within(rowFor(app.project.title)).getByRole('button', { name: `Activity: ${app.project.title}` })).toBeInTheDocument();
    }
    await user.click(screen.getByRole('button', { name: `Activity: ${inProgressApp.project.title}` }));

    const dialog = within(await screen.findByRole('dialog', { name: 'Activity' }));
    expect(await dialog.findByRole('heading', { name: 'Accepted, work started' })).toBeInTheDocument();
    expect(events).toHaveBeenCalledWith(inProgressApp.id);
    expect(dialog.getByText('You')).toBeInTheDocument();
    expect(dialog.getByText('Company')).toBeInTheDocument();
  });
});

describe('Withdraw flow', () => {
  it('asks for confirmation before withdrawing', async () => {
    mine.mockResolvedValue([appliedApp]);
    withdraw.mockResolvedValue({ ...appliedApp, status: 'withdrawn' });
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole('heading', { name: appliedApp.project.title });

    await user.click(within(rowFor(appliedApp.project.title)).getByRole('button', { name: 'Withdraw' }));
    const dialog = await screen.findByRole('dialog', { name: 'Withdraw your application?' });
    expect(within(dialog).getByText('You can apply again while the project is open.')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(withdraw).not.toHaveBeenCalled();

    await user.click(within(rowFor(appliedApp.project.title)).getByRole('button', { name: 'Withdraw' }));
    const confirm = await screen.findByRole('dialog', { name: 'Withdraw your application?' });
    mine.mockResolvedValue([]);
    await user.click(within(confirm).getByRole('button', { name: 'Withdraw' }));

    await waitFor(() => expect(withdraw).toHaveBeenCalledWith('app-applied'));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(toast.success).toHaveBeenCalledWith('Application withdrawn', expect.anything());
    expect(await screen.findByText("You haven't applied to any projects yet")).toBeInTheDocument();
  });

  it('keeps the dialog open and reports API errors', async () => {
    mine.mockResolvedValue([appliedApp]);
    withdraw.mockRejectedValue(new ApiError(409, 'CONFLICT', 'This application can no longer be withdrawn'));
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole('heading', { name: appliedApp.project.title });

    await user.click(within(rowFor(appliedApp.project.title)).getByRole('button', { name: 'Withdraw' }));
    const dialog = await screen.findByRole('dialog', { name: 'Withdraw your application?' });
    await user.click(within(dialog).getByRole('button', { name: 'Withdraw' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('This application can no longer be withdrawn'));
    expect(screen.getByRole('dialog', { name: 'Withdraw your application?' })).toBeInTheDocument();
  });
});

describe('View submission', () => {
  it('returns focus to the row button after closing a dialog', async () => {
    mine.mockResolvedValue([submittedApp]);
    const user = userEvent.setup();
    renderPage();
    const trigger = await screen.findByRole('button', { name: 'View Submission' });

    await user.click(trigger);
    const dialog = await screen.findByRole('dialog', { name: 'Your submission' });
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('shows the submitted work read-only', async () => {
    mine.mockResolvedValue([submittedApp]);
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole('heading', { name: submittedApp.project.title });

    await user.click(screen.getByRole('button', { name: 'View Submission' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Your submission' }));

    expect(dialog.getByText('Sep 20, 2026')).toBeInTheDocument();
    const link = dialog.getByRole('link', { name: /github\.com\/amir-zh\/brex-dashboard-viz/ });
    expect(link).toHaveAttribute('href', 'https://github.com/amir-zh/brex-dashboard-viz');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(dialog.getByText('Interactive D3 dashboard with drill-down charts.')).toBeInTheDocument();
    expect(dialog.getByText('Waiting for Brex to review your work')).toBeInTheDocument();
    expect(dialog.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('never renders non-http links as anchors', async () => {
    const unsafe: MyApplication = {
      ...submittedApp,
      submission: { linkUrl: 'javascript:alert(1)', notes: '', submittedAt: '2026-09-20T12:00:00.000Z' },
    };
    mine.mockResolvedValue([unsafe]);
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole('heading', { name: submittedApp.project.title });

    await user.click(screen.getByRole('button', { name: 'View Submission' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Your submission' }));

    expect(dialog.getByText('javascript:alert(1)')).toBeInTheDocument();
    expect(dialog.queryByRole('link')).not.toBeInTheDocument();
    expect(dialog.getByText('No notes were added.')).toBeInTheDocument();
  });
});
