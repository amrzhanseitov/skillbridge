import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import { companyApi } from '../../api/endpoints';
import { emptySignals, makeMatch, skillMatch } from '../../test/fixtures';
import { companyUser, renderWithProviders } from '../../test/render';
import { CompanyProjectPage } from './CompanyProjectPage';
import { applicant, companyProject, daysFromToday, projectDetails } from './testFixtures';

vi.mock('../../api/endpoints', () => ({
  companyApi: { project: vi.fn(), updateProject: vi.fn() },
  applicationsApi: { accept: vi.fn(), decline: vi.fn(), review: vi.fn(), requestChanges: vi.fn(), end: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('../talent/widgets', () => ({ ShortlistToggle: () => null, ShortlistNotePreview: () => null }));
vi.mock('../messages/widgets', () => ({ MessageButton: () => null }));
vi.mock('../invitations/widgets', () => ({
  InviteToProjectButton: () => null,
  ProjectInvitationsSection: ({ projectId }: { projectId: string }) => (
    <section aria-label="Invited" data-project-id={projectId} />
  ),
}));

const getProject = vi.mocked(companyApi.project);
const updateProject = vi.mocked(companyApi.updateProject);

function ranked(id: string, name: string, score: number, rating: number | null, verified: boolean) {
  return applicant({
    id,
    student: { ...applicant().student, id: `student-${id}`, fullName: name },
    signals: emptySignals({
      match: makeMatch(score, [skillMatch('Figma', verified ? 'verified' : 'self_reported'), skillMatch('Mobile UI', 'missing')]),
      stats: { completedProjects: rating === null ? 0 : 3, verifiedSkills: verified ? 1 : 0, averageRating: rating },
    }),
  });
}

const newest = ranked('a1', 'Nora Newest', 40, 4.1, false);
const best = ranked('a2', 'Bea Best', 92, null, true);
const rated = ranked('a3', 'Rob Rated', 60, 4.9, true);

function renderPage(route = '/company/projects/project-1') {
  return renderWithProviders(<CompanyProjectPage />, { user: companyUser, route, path: '/company/projects/:projectId' });
}

function newApplicationNames(): string[] {
  const section = screen.getByRole('region', { name: /New applications/ });
  return within(section)
    .getAllByRole('link')
    .map((link) => link.textContent ?? '');
}

describe('CompanyProjectPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getProject.mockResolvedValue(
      companyProject({
        applicants: [
          applicant({ id: 's1', status: 'submitted' }),
          newest,
          best,
          rated,
          applicant({ id: 'p1', status: 'in_progress', acceptedAt: '2026-09-01T10:00:00.000Z' }),
          applicant({ id: 'c1', status: 'completed' }),
          applicant({ id: 'd1', status: 'declined' }),
          applicant({ id: 'l1', status: 'withdrawn', acceptedAt: '2026-09-01T10:00:00.000Z' }),
        ],
      }),
    );
  });

  it('shows the header, the listing actions and the groups in order, with the Invited group after new applications', async () => {
    renderPage();
    expect(await screen.findByRole('heading', { level: 1, name: 'UI Redesign for Mobile E-Commerce checkout flow' })).toBeInTheDocument();
    expect(getProject).toHaveBeenCalledWith('project-1');
    expect(screen.getByText('$1,200 Stipend')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View public page' })).toHaveAttribute('href', '/projects/project-1');
    expect(screen.getByRole('link', { name: 'Find matching students' })).toHaveAttribute(
      'href',
      '/company/talent?forProject=project-1',
    );
    expect(screen.getByRole('link', { name: 'Company Console' })).toHaveAttribute('href', '/company');

    const headings = screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);
    expect(headings).toEqual(['Needs review', 'New applications', 'In progress', 'Completed', 'Declined', 'Left']);
    const invited = screen.getByRole('region', { name: 'Invited' });
    expect(invited).toHaveAttribute('data-project-id', 'project-1');
    const inProgress = screen.getByRole('region', { name: /In progress/ });
    expect(invited.compareDocumentPosition(inProgress) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('keeps the server order by default and sorts within a group by best match or rating, in the URL', async () => {
    const user = userEvent.setup();
    const { router } = renderPage();
    await screen.findByRole('heading', { name: /New applications/ });
    expect(newApplicationNames()).toEqual(['Nora Newest', 'Bea Best', 'Rob Rated']);
    expect(screen.getByRole('radio', { name: 'Newest' })).toHaveAttribute('aria-checked', 'true');

    await user.click(screen.getByRole('radio', { name: 'Best match' }));
    expect(newApplicationNames()).toEqual(['Bea Best', 'Rob Rated', 'Nora Newest']);
    expect(router.state.location.search).toBe('?sort=match');

    await user.click(screen.getByRole('radio', { name: 'Highest rated' }));
    expect(newApplicationNames()).toEqual(['Rob Rated', 'Nora Newest', 'Bea Best']);

    await user.click(screen.getByRole('checkbox', { name: 'Verified only' }));
    expect(newApplicationNames()).toEqual(['Rob Rated', 'Bea Best']);
    expect(router.state.location.search).toBe('?sort=rating&verified=1');
    expect(screen.queryByRole('heading', { name: /Needs review/ })).not.toBeInTheDocument();
  });

  it('reads the view from the URL and offers a way out when nobody is verified', async () => {
    getProject.mockResolvedValue(companyProject({ applicants: [newest] }));
    const user = userEvent.setup();
    renderPage('/company/projects/project-1?sort=match&verified=1');
    expect(await screen.findByText('No applicants with verified project skills')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Best match' })).toHaveAttribute('aria-checked', 'true');
    await user.click(screen.getByRole('button', { name: 'Show all applicants' }));
    expect(newApplicationNames()).toEqual(['Nora Newest']);
  });

  it('closes the listing and can decline the pending applicants too', async () => {
    updateProject.mockResolvedValue(projectDetails({ status: 'closed' }));
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Close listing' }));
    const dialog = await screen.findByRole('dialog', { name: 'Close this listing?' });
    await user.click(within(dialog).getByRole('checkbox', { name: /Also decline 3 pending applicants/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Close listing' }));
    expect(updateProject).toHaveBeenCalledWith('project-1', { status: 'closed', declinePending: true });
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Listing closed · 3 pending applicants declined'));
  });

  it('closes without declining when the box stays unchecked', async () => {
    updateProject.mockResolvedValue(projectDetails({ status: 'closed' }));
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Close listing' }));
    const dialog = await screen.findByRole('dialog', { name: 'Close this listing?' });
    await user.click(within(dialog).getByRole('button', { name: 'Close listing' }));
    expect(updateProject).toHaveBeenCalledWith('project-1', { status: 'closed' });
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Listing closed'));
  });

  it('reopens a closed listing right away while its deadline is still ahead', async () => {
    getProject.mockResolvedValue(companyProject({ project: projectDetails({ status: 'closed' }), applicants: [] }));
    updateProject.mockResolvedValue(projectDetails({ status: 'open' }));
    const user = userEvent.setup();
    renderPage();
    expect(await screen.findByText('No applicants yet')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Find matching students' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reopen listing' }));
    expect(updateProject).toHaveBeenCalledWith('project-1', { status: 'open' });
  });

  it('asks for a new deadline before reopening a listing whose deadline passed', async () => {
    const past = daysFromToday(-3);
    getProject.mockResolvedValue(companyProject({ project: projectDetails({ status: 'closed', deadline: past }), applicants: [] }));
    updateProject.mockResolvedValue(projectDetails({ status: 'open' }));
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Reopen listing' }));
    const dialog = await screen.findByRole('dialog', { name: 'Reopen with a new deadline' });
    const field = within(dialog).getByLabelText('New deadline');
    await user.clear(field);
    await user.click(within(dialog).getByRole('button', { name: 'Reopen listing' }));
    expect(within(dialog).getByText('Choose a date after today')).toBeInTheDocument();
    expect(updateProject).not.toHaveBeenCalled();

    const deadline = daysFromToday(21);
    await user.type(field, deadline);
    await user.click(within(dialog).getByRole('button', { name: 'Reopen listing' }));
    expect(updateProject).toHaveBeenCalledWith('project-1', { status: 'open', deadline });
  });

  it('extends the deadline from the header, suggesting two weeks after the current one', async () => {
    updateProject.mockResolvedValue(projectDetails({ deadline: daysFromToday(33) }));
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: /Extend deadline/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Extend the deadline' });
    expect(within(dialog).getByLabelText('New deadline')).toHaveValue(daysFromToday(33));
    await user.click(within(dialog).getByRole('button', { name: 'Save deadline' }));
    expect(updateProject).toHaveBeenCalledWith('project-1', { deadline: daysFromToday(33) });
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(expect.stringMatching(/^Deadline moved to /)));
  });

  it('flags an open listing whose deadline passed as expired', async () => {
    getProject.mockResolvedValue(companyProject({ project: projectDetails({ deadline: daysFromToday(-1) }) }));
    renderPage();
    expect(await screen.findByText('Expired')).toBeInTheDocument();
    expect(screen.getByText(/\(passed\)/)).toBeInTheDocument();
  });

  it('shows an empty state for a live listing without applicants, still with the Invited group', async () => {
    getProject.mockResolvedValue(companyProject({ applicants: [] }));
    renderPage();
    expect(await screen.findByText('No applicants yet — your listing is live on the marketplace')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Invited' })).toBeInTheDocument();
    expect(screen.queryByRole('radiogroup', { name: 'Sort applicants' })).not.toBeInTheDocument();
  });

  it('shows "Project not found" for unknown or foreign projects', async () => {
    getProject.mockRejectedValue(new ApiError(404, 'NOT_FOUND', 'Project not found'));
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Project not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to Company Console' })).toHaveAttribute('href', '/company');
  });
});
