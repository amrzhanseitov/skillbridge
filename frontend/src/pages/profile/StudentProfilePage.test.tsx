import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import { studentsApi } from '../../api/endpoints';
import { makeVisibility } from '../../test/fixtures';
import { companyUser, renderWithProviders, studentUser } from '../../test/render';
import { AMIR_ID, amirPayload, blankPayload } from './profileFixtures';
import { PublicProfilePage, StudentProfilePage } from './StudentProfilePage';

vi.mock('../../api/endpoints', () => ({
  studentsApi: { myProfile: vi.fn(), profile: vi.fn(), updateMyProfile: vi.fn() },
  projectsApi: { filters: vi.fn() },
}));
// Cross-track widgets (T1/T2) are placed here, not tested here: stand-ins show where and with which props.
vi.mock('../talent/widgets', () => ({
  ShortlistToggle: (props: { studentName: string; variant?: string }) => (
    <button type="button">{`Shortlist ${props.studentName} (${props.variant})`}</button>
  ),
}));
vi.mock('../invitations/widgets', () => ({
  InviteToProjectButton: (props: { student: { fullName: string } }) => (
    <button type="button">{`Invite ${props.student.fullName}`}</button>
  ),
}));

const api = vi.mocked(studentsApi);

function renderOwn() {
  return renderWithProviders(<StudentProfilePage />, { user: studentUser, route: '/profile' });
}

function renderPublic(id = AMIR_ID) {
  return renderWithProviders(<PublicProfilePage />, {
    user: companyUser,
    route: `/students/${id}`,
    path: '/students/:studentId',
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('StudentProfilePage (own profile)', () => {
  it('renders the header, statistics and the three strongest verified skills', async () => {
    api.myProfile.mockResolvedValue(amirPayload);
    renderOwn();

    expect(await screen.findByRole('heading', { level: 1, name: 'Amir Zhanseitov' })).toBeInTheDocument();
    expect(screen.getByText('Information Systems Student')).toBeInTheDocument();
    expect(screen.getByText('Almaty, Kazakhstan')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Edit Profile' })).toHaveAttribute('href', '/profile/edit');

    const stats = within(screen.getByText('Profile Statistics').closest('div') as HTMLElement);
    expect(stats.getByText('3')).toBeInTheDocument();
    expect(stats.getByText('5')).toBeInTheDocument();
    expect(stats.getByText('4.8 / 5.0')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View Skill Passport' })).toHaveAttribute('href', '/passport');

    expect(screen.getByText('GPA 3.7 / 4.0')).toBeInTheDocument();
    expect(screen.getByText('2023 – 2027')).toBeInTheDocument();
    expect(screen.getByAltText('Kazakh-British Technical University logo')).toHaveAttribute('src', '/images/logos/kbtu.png');

    expect(screen.getByText('5 skills verified by industry partners')).toBeInTheDocument();
    expect(screen.getByText('Verified by 3 company projects')).toBeInTheDocument();
    expect(screen.getAllByText('Verified by 2 company projects')).toHaveLength(2);
    expect(screen.queryByText('Verified by 1 company project')).not.toBeInTheDocument();
    expect(screen.getAllByText('Verified')).toHaveLength(3);
  });

  it('lists completion tips that link to the edit form', async () => {
    api.myProfile.mockResolvedValue(amirPayload);
    renderOwn();

    expect(await screen.findByText('Profile Completion')).toBeInTheDocument();
    expect(screen.getByText('85%')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Profile completion' })).toHaveAttribute('aria-valuenow', '85');
    expect(screen.getByRole('link', { name: 'Add custom portfolio project link' })).toHaveAttribute(
      'href',
      '/profile/edit#portfolioUrl',
    );
    expect(screen.getByRole('link', { name: 'Link verified GitHub repository' })).toHaveAttribute(
      'href',
      '/profile/edit#githubUrl',
    );
  });

  it('shows portfolio and GitHub links only when they are safe http(s) links', async () => {
    api.myProfile.mockResolvedValue({
      ...amirPayload,
      profile: { ...amirPayload.profile, githubUrl: 'https://github.com/amir-zh', portfolioUrl: 'javascript:alert(1)' },
    });
    renderOwn();

    const github = await screen.findByRole('link', { name: /github: github\.com\/amir-zh/i });
    expect(github).toHaveAttribute('href', 'https://github.com/amir-zh');
    expect(github).toHaveAttribute('target', '_blank');
    expect(github).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.queryByRole('link', { name: /portfolio:/i })).not.toBeInTheDocument();
  });

  it('shows a success message instead of tips at 100%', async () => {
    api.myProfile.mockResolvedValue({ ...amirPayload, completion: { percent: 100, missing: [] } });
    renderOwn();

    expect(await screen.findByText('Your profile is complete.')).toBeInTheDocument();
    expect(screen.queryByText('Remaining to reach 100%:')).not.toBeInTheDocument();
  });

  it('opens the deliverables modal with the submission link, notes and review', async () => {
    const user = userEvent.setup();
    api.myProfile.mockResolvedValue(amirPayload);
    renderOwn();

    const cards = await screen.findAllByRole('button', { name: 'View Deliverables' });
    expect(cards).toHaveLength(2);
    expect(screen.getByText('Completed in 3 weeks • Verified on SkillBridge')).toBeInTheDocument();
    await user.click(cards[0] as HTMLElement);

    const dialog = await screen.findByRole('dialog', {
      name: 'Migrate Legacy SQLite DB to PostgreSQL for Performance Scale',
    });
    const link = within(dialog).getByRole('link', { name: /open submitted work/i });
    expect(link).toHaveAttribute('href', 'https://github.com/amir-zh/techflow-migration');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(within(dialog).getByText('Zero-downtime migration scripts with rollback plan.')).toBeInTheDocument();
    expect(within(dialog).getByText('Amir planned and executed a zero-downtime migration.')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Rated 4.6 out of 5')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('links every completed project to its public certificate', async () => {
    api.myProfile.mockResolvedValue(amirPayload);
    renderOwn();

    const links = await screen.findAllByRole('link', { name: 'View certificate' });
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/verify/0A1B2C3D4E5F', '/verify/F0E1D2C3B4A5']);
  });

  it('explains a missing submission in the modal', async () => {
    const user = userEvent.setup();
    api.myProfile.mockResolvedValue(amirPayload);
    renderOwn();

    const buttons = await screen.findAllByRole('button', { name: 'View Deliverables' });
    await user.click(buttons[1] as HTMLElement);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('No submission link was recorded for this project.')).toBeInTheDocument();
    expect(within(dialog).queryByRole('link')).not.toBeInTheDocument();
  });

  it('prompts the owner to fill empty sections', async () => {
    api.myProfile.mockResolvedValue(blankPayload);
    renderOwn();

    expect(await screen.findByText('Tell companies about yourself')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Write your bio' })).toHaveAttribute('href', '/profile/edit#about');
    expect(screen.getByRole('link', { name: 'Add education' })).toHaveAttribute('href', '/profile/edit#university');
    expect(screen.getByRole('link', { name: 'Add skills' })).toHaveAttribute('href', '/profile/edit#skills');
    expect(screen.getByText('Complete a project to earn verified skills')).toBeInTheDocument();
    expect(screen.getByText('No completed projects yet')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Browse projects' })).toHaveLength(2);
    expect(screen.getByLabelText('No reviews yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add a headline and location' })).toBeInTheDocument();
  });

  it('shows an error state with retry', async () => {
    const user = userEvent.setup();
    api.myProfile.mockRejectedValueOnce(new ApiError(500, 'INTERNAL_ERROR', 'Server exploded'));
    renderOwn();

    expect(await screen.findByText('Server exploded')).toBeInTheDocument();
    api.myProfile.mockResolvedValueOnce(amirPayload);
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Amir Zhanseitov' })).toBeInTheDocument();
  });
});

describe('own profile header', () => {
  it('shows who can see the profile, linking to the settings', async () => {
    api.myProfile.mockResolvedValue({ ...amirPayload, visibility: makeVisibility({ profileVisibility: 'private' }) });
    renderOwn();

    const link = await screen.findByRole('link', { name: /Visible to: Only companies I work with/ });
    expect(link).toHaveAttribute('href', '/profile/edit#visibility');
    expect(screen.queryByRole('button', { name: /Invite/ })).not.toBeInTheDocument();
  });
});

describe('PublicProfilePage', () => {
  it('hides owner-only UI and links to the public passport', async () => {
    api.profile.mockResolvedValue({ ...amirPayload, completion: null });
    renderPublic();

    expect(await screen.findByRole('heading', { level: 1, name: 'Amir Zhanseitov' })).toBeInTheDocument();
    expect(api.profile).toHaveBeenCalledWith(AMIR_ID);
    expect(screen.queryByRole('link', { name: 'Edit Profile' })).not.toBeInTheDocument();
    expect(screen.queryByText('Profile Completion')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View Skill Passport' })).toHaveAttribute(
      'href',
      `/students/${AMIR_ID}/passport`,
    );
    expect(screen.getByText('Profile Statistics')).toBeInTheDocument();
    expect(screen.queryByText('This is how companies see your profile.')).not.toBeInTheDocument();
  });

  it('hides empty cards instead of showing prompts', async () => {
    api.profile.mockResolvedValue({ ...blankPayload, completion: null });
    renderPublic();

    expect(await screen.findByRole('heading', { level: 1, name: 'Amir Zhanseitov' })).toBeInTheDocument();
    expect(screen.queryByText('About Me')).not.toBeInTheDocument();
    expect(screen.queryByText('Education')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Skills' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Browse projects' })).not.toBeInTheDocument();
    expect(screen.getByText('No verified skills yet')).toBeInTheDocument();
  });

  it('tells the owner they are looking at their public profile', async () => {
    api.profile.mockResolvedValue({ ...amirPayload, completion: null });
    renderWithProviders(<PublicProfilePage />, {
      user: studentUser,
      route: `/students/${AMIR_ID}`,
      path: '/students/:studentId',
    });

    expect(await screen.findByText('This is how companies see your profile.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to my profile' })).toHaveAttribute('href', '/profile');
  });

  it('shows "Profile not available" for private profiles and unknown ids', async () => {
    api.profile.mockRejectedValue(new ApiError(404, 'NOT_FOUND', 'Student not found'));
    renderPublic('not-a-uuid');

    expect(await screen.findByRole('heading', { name: 'Profile not available' })).toBeInTheDocument();
    expect(screen.getByText('This profile is private, has been removed, or the link is incorrect.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse projects' })).toHaveAttribute('href', '/projects');
    expect(document.title).toBe('Profile not available · SkillBridge');
  });

  it('offers Shortlist and Invite to company viewers and shows the "Open to projects" pill', async () => {
    const discoverable = { ...amirPayload.profile, discoverable: true, availability: { weeklyHours: 10, availableFrom: null } };
    api.profile.mockResolvedValue({ ...amirPayload, profile: discoverable, completion: null, visibility: null });
    renderPublic();

    expect(await screen.findByText('Open to projects · 10 h/week')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Shortlist Amir Zhanseitov (button)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Invite Amir Zhanseitov' })).toBeInTheDocument();
    expect(screen.queryByText(/Visible to:/)).not.toBeInTheDocument();
  });

  it('shows no company actions and no pill to other visitors of a profile that is not discoverable', async () => {
    api.profile.mockResolvedValue({ ...amirPayload, completion: null, visibility: null });
    renderWithProviders(<PublicProfilePage />, { user: null, route: `/students/${AMIR_ID}`, path: '/students/:studentId' });

    expect(await screen.findByRole('heading', { level: 1, name: 'Amir Zhanseitov' })).toBeInTheDocument();
    expect(screen.queryByText(/Open to projects/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Invite/ })).not.toBeInTheDocument();
  });
});
