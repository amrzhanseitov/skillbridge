import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import { applicationsApi, companyApi } from '../../api/endpoints';
import { emptySignals, makeMatch, skillMatch } from '../../test/fixtures';
import { companyUser, renderWithProviders } from '../../test/render';
import { CompanyDashboardPage } from './CompanyDashboardPage';
import { applicant, dashboard, daysFromToday, emily, johnathan, projectDetails, projectRow, stripe } from './testFixtures';

vi.mock('../../api/endpoints', () => ({
  companyApi: { dashboard: vi.fn(), projects: vi.fn(), updateProfile: vi.fn(), updateProject: vi.fn() },
  applicationsApi: { accept: vi.fn(), decline: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const getDashboard = vi.mocked(companyApi.dashboard);
const getProjects = vi.mocked(companyApi.projects);
const updateProfile = vi.mocked(companyApi.updateProfile);
const updateProject = vi.mocked(companyApi.updateProject);
const accept = vi.mocked(applicationsApi.accept);
const decline = vi.mocked(applicationsApi.decline);

function renderPage() {
  return renderWithProviders(<CompanyDashboardPage />, { user: companyUser, route: '/company' });
}

describe('CompanyDashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getDashboard.mockResolvedValue(dashboard());
    getProjects.mockResolvedValue([...dashboard().activeProjects]);
  });

  it('shows the stats, active postings and recent applicants', async () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'Company Console' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Create New Project' })).toHaveAttribute('href', '/company/projects/new');
    expect(screen.getByRole('link', { name: 'Find talent' })).toHaveAttribute('href', '/company/talent');

    const row = await screen.findByRole('link', { name: /UI Redesign for Mobile E-Commerce checkout flow.*18 Applicants/ });
    expect(row).toHaveAttribute('href', '/company/projects/project-1');
    expect(within(row).getByText('Deadline: Oct 15, 2026')).toBeInTheDocument();
    expect(within(row).getByText('2 to review')).toBeInTheDocument();
    expect(within(row).getByText('1 new')).toBeInTheDocument();
    expect(screen.getAllByText('Active')).toHaveLength(2);

    expect(screen.getByText('Total Received Applications').nextElementSibling).toHaveTextContent('22');
    expect(screen.getByRole('link', { name: 'Johnathan Higgins' })).toHaveAttribute('href', '/students/student-1/passport');
    expect(screen.getByText('Georgia Tech')).toBeInTheDocument();
    expect(screen.getAllByText('Reviewing')).toHaveLength(2);
    expect(screen.queryByText(/Complete your company profile/)).not.toBeInTheDocument();
  });

  it('accepts an application and refreshes the console', async () => {
    accept.mockResolvedValue({ ...johnathan, status: 'in_progress' });
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Accept Application from Johnathan Higgins' }));

    expect(accept).toHaveBeenCalledWith('application-1');
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Johnathan Higgins can start working now'));
    await waitFor(() => expect(getDashboard).toHaveBeenCalledTimes(2));
  });

  it('declines only after confirmation', async () => {
    decline.mockResolvedValue({ ...emily, status: 'declined' });
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Decline application from Emily Zhao' }));

    const dialog = await screen.findByRole('dialog', { name: 'Decline Emily Zhao?' });
    expect(decline).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Decline application' }));

    expect(decline).toHaveBeenCalledWith('application-2', {});
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('shows an error toast when accepting fails', async () => {
    accept.mockRejectedValue(new ApiError(409, 'CONFLICT', 'This application was already handled'));
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Accept Application from Johnathan Higgins' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('This application was already handled'));
  });

  it('shows each recent applicant with its real status, match and the required skills', async () => {
    const matched = applicant({
      signals: emptySignals({ match: makeMatch(67, [skillMatch('Figma', 'verified'), skillMatch('Mobile UI', 'missing')]) }),
    });
    getDashboard.mockResolvedValue(dashboard({ recentApplicants: [matched] }));
    renderPage();
    expect(await screen.findByText('67% match')).toBeInTheDocument();
    expect(screen.getByText('Reviewing')).toBeInTheDocument();
    const skills = screen.getByRole('list', { name: 'Required skills: Johnathan Higgins' });
    expect(within(skills).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.queryByText('Tailwind')).not.toBeInTheDocument();
  });

  it('lists submitted work in "Needs review", linking to the project page', async () => {
    const work = applicant({
      id: 'application-9',
      status: 'submitted',
      revisionCount: 1,
      student: { ...johnathan.student, id: 'student-9', fullName: 'Alex Mercer' },
      submission: { linkUrl: 'https://github.com/alex/x', notes: '', submittedAt: '2026-09-20T10:00:00.000Z' },
    });
    getDashboard.mockResolvedValue(dashboard({ reviewQueue: [work] }));
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Needs review' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Alex Mercer' })).toHaveAttribute('href', '/students/student-9/passport');
    expect(screen.getByText(/^Resubmitted .* · UI Redesign for Mobile E-Commerce checkout flow$/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: "Review Alex Mercer's work" })).toHaveAttribute(
      'href',
      '/company/projects/project-1#applicants-submitted',
    );
  });

  it('hides "Needs review" when nothing waits for a review', async () => {
    renderPage();
    await screen.findByText('Active Project Postings');
    expect(screen.queryByRole('heading', { name: 'Needs review' })).not.toBeInTheDocument();
  });

  it('flags expired listings and extends their deadline', async () => {
    const expired = projectRow({ id: 'project-x', title: 'Expired pricing study', deadline: daysFromToday(-2), isExpired: true });
    getDashboard.mockResolvedValue(dashboard({ activeProjects: [expired] }));
    updateProject.mockResolvedValue(projectDetails({ id: 'project-x', deadline: daysFromToday(14) }));
    const user = userEvent.setup();
    renderPage();
    const row = await screen.findByRole('link', { name: /Expired pricing study/ });
    expect(within(row).getByText('Expired')).toBeInTheDocument();
    expect(screen.queryByText('Active')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Extend deadline of Expired pricing study' }));
    const dialog = await screen.findByRole('dialog', { name: 'Extend the deadline' });
    await user.click(within(dialog).getByRole('button', { name: 'Save deadline' }));
    expect(updateProject).toHaveBeenCalledWith('project-x', { deadline: daysFromToday(14) });
    await waitFor(() => expect(getDashboard).toHaveBeenCalledTimes(2));
  });

  it('keeps closed listings reachable below the active postings', async () => {
    getProjects.mockResolvedValue([
      ...dashboard().activeProjects,
      projectRow({ id: 'old-project', title: 'Interactive Pricing Page Prototype', status: 'closed', pendingCount: 0, submittedCount: 0 }),
    ]);
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Closed Listings' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Interactive Pricing Page Prototype.*Closed/ })).toHaveAttribute(
      'href',
      '/company/projects/old-project',
    );
    expect(screen.getAllByText('Active')).toHaveLength(2);
  });

  it('shows empty states', async () => {
    getDashboard.mockResolvedValue(dashboard({ activeProjects: [], recentApplicants: [] }));
    renderPage();
    expect(await screen.findByText('Publish your first micro-project')).toBeInTheDocument();
    expect(screen.getByText('No new applications yet')).toBeInTheDocument();
  });

  it('asks to complete the company profile and saves it', async () => {
    getDashboard.mockResolvedValue(dashboard({ company: { ...stripe, description: '' } }));
    updateProfile.mockResolvedValue({ ...stripe, description: 'Payments infrastructure.' });
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Edit company profile' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit company profile' });
    expect(within(dialog).getByLabelText('Company name')).toHaveValue('Stripe');

    await user.clear(within(dialog).getByLabelText('Website'));
    await user.type(within(dialog).getByLabelText('Website'), 'stripe.com');
    await user.type(within(dialog).getByLabelText('About the company'), '  Payments infrastructure.  ');
    await user.click(within(dialog).getByRole('button', { name: 'Save profile' }));
    expect(within(dialog).getByText('Enter a full web address, e.g. https://example.com')).toBeInTheDocument();
    expect(updateProfile).not.toHaveBeenCalled();

    await user.clear(within(dialog).getByLabelText('Website'));
    await user.type(within(dialog).getByLabelText('Website'), 'https://stripe.com');
    await user.click(within(dialog).getByRole('button', { name: 'Save profile' }));
    expect(updateProfile).toHaveBeenCalledWith({
      name: 'Stripe',
      industry: 'Financial Technology',
      website: 'https://stripe.com',
      description: 'Payments infrastructure.',
    });
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Company profile updated'));
  });

  it('offers a retry when the console fails to load', async () => {
    getDashboard.mockRejectedValueOnce(new ApiError(500, 'INTERNAL_ERROR', 'Server exploded'));
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Active Project Postings')).toBeInTheDocument();
  });
});
