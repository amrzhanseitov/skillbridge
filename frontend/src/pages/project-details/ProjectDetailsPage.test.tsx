import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import { projectsApi } from '../../api/endpoints';
import type { AuthUser, ProjectDetails } from '../../api/types';
import { makeMatch, skillMatch } from '../../test/fixtures';
import { companyUser, renderWithProviders, studentUser } from '../../test/render';
import { ProjectDetailsPage } from './ProjectDetailsPage';
import { makeProject, PROJECT_ID } from './testFixtures';

vi.mock('../../api/endpoints', () => ({
  projectsApi: { get: vi.fn() },
  applicationsApi: { apply: vi.fn() },
}));
// T2's banner is placed here, not tested here (it self-gates; see invitations/ProjectInvitations.test.tsx): the
// stand-in shows that it always renders and with which project data.
vi.mock('../invitations/widgets', () => ({
  ProjectInvitationBanner: (props: { project: { company: { name: string }; myInvitation: unknown; myApplication: { status: string } | null } }) => (
    <div role="status" data-invited={props.project.myInvitation ? 'yes' : 'no'} data-application={props.project.myApplication?.status ?? 'none'}>
      {`${props.project.company.name} invitation banner`}
    </div>
  ),
}));

const getProject = vi.mocked(projectsApi.get);

function renderDetails(user: AuthUser | null = null, project: ProjectDetails = makeProject()) {
  getProject.mockResolvedValue(project);
  return renderWithProviders(<ProjectDetailsPage />, {
    user,
    route: `/projects/${project.id}`,
    path: '/projects/:projectId',
  });
}

async function statsCard() {
  return within(await screen.findByRole('region', { name: 'Project summary' }));
}

beforeEach(() => {
  getProject.mockReset();
});

describe('ProjectDetailsPage content', () => {
  it('renders the Figma sections from the API', async () => {
    renderDetails();

    expect(await screen.findByRole('heading', { level: 1, name: 'UI Redesign for Mobile E-Commerce checkout flow' })).toBeInTheDocument();
    expect(getProject).toHaveBeenCalledWith(PROJECT_ID);
    expect(screen.getByText('Design / UX Research')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Project Overview' })).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Required skills' })).getAllByRole('listitem')).toHaveLength(4);
    expect(within(screen.getByRole('region', { name: 'Expected Deliverables' })).getAllByRole('listitem')).toHaveLength(2);

    const stats = await statsCard();
    expect(stats.getByText('4 Weeks')).toBeInTheDocument();
    expect(stats.getByText('$1,200 Stipend')).toHaveClass('text-success');
    expect(stats.getByText('Oct 15, 2099')).toHaveClass('text-danger');

    const company = within(screen.getByRole('region', { name: 'About Stripe' }));
    expect(company.getByText('Financial Technology')).toBeInTheDocument();
    expect(company.getByText('Verified')).toBeInTheDocument();
    expect(company.getByRole('link', { name: /stripe\.com/ })).toHaveAttribute('href', 'https://stripe.com');
    expect(document.title).toBe('UI Redesign for Mobile E-Commerce checkout flow · SkillBridge');
  });

  it('shows "Unpaid" for unpaid projects and hides unsafe website links', async () => {
    renderDetails(null, makeProject({ isPaid: false, stipendUsd: null, company: { ...makeProject().company, website: 'javascript:alert(1)' } }));
    const stats = await statsCard();
    expect(stats.getByText('Unpaid')).not.toHaveClass('text-success');
    expect(within(screen.getByRole('region', { name: 'About Stripe' })).queryByRole('link')).not.toBeInTheDocument();
  });

  it('shows "Project not found" for a 404', async () => {
    getProject.mockRejectedValue(new ApiError(404, 'NOT_FOUND', 'Project not found'));
    renderWithProviders(<ProjectDetailsPage />, { route: '/projects/nope', path: '/projects/:projectId' });

    expect(await screen.findByRole('heading', { name: 'Project not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse projects' })).toHaveAttribute('href', '/projects');
  });

  it('shows an error state with retry for other errors', async () => {
    getProject.mockRejectedValueOnce(new ApiError(500, 'INTERNAL_ERROR', 'Database unavailable'));
    getProject.mockResolvedValueOnce(makeProject());
    const user = userEvent.setup();
    renderWithProviders(<ProjectDetailsPage />, { route: `/projects/${PROJECT_ID}`, path: '/projects/:projectId' });

    expect(await screen.findByText('Database unavailable')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('UI Redesign');
  });
});

describe('ProjectDetailsPage apply button', () => {
  it('sends anonymous visitors to sign in and come back', async () => {
    renderDetails(null);
    const stats = await statsCard();
    expect(stats.getByRole('link', { name: 'Apply Now' })).toHaveAttribute('href', `/login?next=/projects/${PROJECT_ID}`);
  });

  it('opens the apply modal for a student', async () => {
    const user = userEvent.setup();
    renderDetails(studentUser);
    const stats = await statsCard();

    await user.click(stats.getByRole('button', { name: 'Apply Now' }));

    expect(await screen.findByRole('dialog', { name: 'Apply to UI Redesign for Mobile E-Commerce checkout flow' })).toBeInTheDocument();
    expect(screen.getByText(/Stripe will review your application/)).toBeInTheDocument();
  });

  it('shows the application status to a student who already applied', async () => {
    renderDetails(studentUser, makeProject({ myApplication: { id: 'a1', status: 'applied' } }));
    const stats = await statsCard();

    expect(stats.getByText('Applied')).toBeInTheDocument();
    expect(stats.getByText('Your application is being reviewed')).toBeInTheDocument();
    expect(stats.getByRole('link', { name: 'View in My Projects' })).toHaveAttribute('href', '/my-projects');
    expect(stats.queryByRole('button', { name: 'Apply Now' })).not.toBeInTheDocument();
  });

  it('links the owning company to its applicants', async () => {
    renderDetails(companyUser);
    const stats = await statsCard();
    expect(stats.getByRole('link', { name: 'Manage applicants' })).toHaveAttribute('href', `/company/projects/${PROJECT_ID}`);
  });

  it('disables applying for other company accounts', async () => {
    const otherCompany: AuthUser = { ...companyUser, id: 'u-brex', company: { id: 'c-brex', name: 'Brex' } };
    renderDetails(otherCompany);
    const stats = await statsCard();
    expect(stats.getByRole('button', { name: 'Apply Now' })).toBeDisabled();
    expect(stats.getByText("Company accounts can't apply to projects")).toBeInTheDocument();
  });

  it('closes applications for closed projects', async () => {
    renderDetails(studentUser, makeProject({ status: 'closed' }));
    const stats = await statsCard();
    expect(stats.getByRole('button', { name: 'Applications closed' })).toBeDisabled();
  });

  it('closes applications once the deadline has passed', async () => {
    renderDetails(null, makeProject({ deadline: '2020-01-31' }));
    const stats = await statsCard();
    expect(stats.getByRole('button', { name: 'Applications closed' })).toBeDisabled();
    expect(stats.queryByRole('link', { name: 'Apply Now' })).not.toBeInTheDocument();
  });
});

const invitation = {
  id: 'inv-1',
  message: 'We would love to have you on this project.',
  createdAt: '2026-09-20T10:00:00.000Z',
  expiresOn: '2099-10-04',
  invitedBy: { fullName: 'Sarah Chen', avatarUrl: null },
};

describe('ProjectDetailsPage for students (v0.0.2)', () => {
  const match = makeMatch(60, [
    skillMatch('Figma', 'verified', 2, 4.8),
    skillMatch('Mobile UI', 'verified'),
    skillMatch('User Testing', 'self_reported'),
    skillMatch('Interactive Prototyping', 'missing'),
  ]);

  it('shows "Your fit" with the score, the skill evidence and the verification hint', async () => {
    renderDetails(studentUser, makeProject({ match }));

    const fit = within(await screen.findByRole('region', { name: 'Your fit' }));
    expect(fit.getByRole('progressbar', { name: 'Your fit' })).toHaveAttribute('aria-valuenow', '60');
    expect(fit.getByText('60%')).toBeInTheDocument();
    expect(fit.getByText('You have 3 of 4 skills · 2 verified')).toBeInTheDocument();
    const skills = fit.getByRole('list', { name: 'Your skills for this project' });
    expect(within(skills).getAllByRole('listitem')).toHaveLength(4);
    expect(within(skills).getByText(/you don't have this skill yet/)).toBeInTheDocument();
    expect(fit.getByText('Complete this project to get them verified')).toBeInTheDocument();
  });

  it('shows no fit card to companies, visitors or without project skills', async () => {
    const view = renderDetails(companyUser, makeProject({ match }));
    expect(await screen.findByRole('region', { name: 'Project summary' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Your fit' })).not.toBeInTheDocument();
    view.unmount();

    renderDetails(studentUser, makeProject({ match: null }));
    expect(await screen.findByRole('region', { name: 'Project summary' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Your fit' })).not.toBeInTheDocument();
  });

  it('always places the self-gating invitation banner, with the project data', async () => {
    renderDetails(null);

    const banner = await screen.findByText('Stripe invitation banner');
    expect(banner).toHaveAttribute('data-invited', 'no');
    expect(banner).toHaveAttribute('data-application', 'none');
  });

  it('replaces Apply with the invitation while one is pending', async () => {
    renderDetails(studentUser, makeProject({ myInvitation: invitation }));

    expect(await screen.findByText('Stripe invitation banner')).toHaveAttribute('data-invited', 'yes');
    const stats = await statsCard();
    expect(stats.queryByRole('button', { name: 'Apply Now' })).not.toBeInTheDocument();
    expect(stats.getByText('Stripe invited you')).toBeInTheDocument();
    expect(stats.getByRole('link', { name: 'View invitation' })).toHaveAttribute('href', '/my-projects?tab=invitations');
  });

  it('keeps the application status over an invitation', async () => {
    renderDetails(studentUser, makeProject({ myInvitation: invitation, myApplication: { id: 'a1', status: 'in_progress' } }));

    const stats = await statsCard();
    expect(stats.getByText("You're working on this project")).toBeInTheDocument();
    expect(stats.queryByRole('link', { name: 'View invitation' })).not.toBeInTheDocument();
    // The banner gets the live application and hides itself (or keeps "You're in!" right after accepting).
    expect(screen.getByText('Stripe invitation banner')).toHaveAttribute('data-application', 'in_progress');
  });
});
