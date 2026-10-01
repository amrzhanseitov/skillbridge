import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import { projectsApi, studentsApi } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import type { StudentProfilePayload } from '../../api/types';
import { renderWithProviders, studentUser } from '../../test/render';
import { EditProfilePage } from './EditProfilePage';
import { amirPayload, amirProfile } from './profileFixtures';

vi.mock('../../api/endpoints', () => ({
  studentsApi: { myProfile: vi.fn(), profile: vi.fn(), updateMyProfile: vi.fn() },
  projectsApi: { filters: vi.fn() },
  accountApi: { uploadAvatar: vi.fn(), removeAvatar: vi.fn() },
  MAX_AVATAR_BYTES: 2 * 1024 * 1024,
  AVATAR_TYPES: ['image/png', 'image/jpeg', 'image/webp'],
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const students = vi.mocked(studentsApi);
const projects = vi.mocked(projectsApi);

function renderEdit(route = '/profile/edit') {
  return renderWithProviders(<EditProfilePage />, {
    user: studentUser,
    route,
    path: '/profile/edit',
    extraRoutes: [{ path: '/profile', element: <h1>Profile page</h1> }],
  });
}

async function renderLoaded(route?: string) {
  const result = renderEdit(route);
  await screen.findByRole('form', { name: 'Edit profile' });
  return result;
}

beforeEach(() => {
  vi.clearAllMocks();
  students.myProfile.mockResolvedValue(amirPayload);
  projects.filters.mockResolvedValue({ skills: ['React', 'Python', 'Figma', 'TypeScript'] });
});

describe('EditProfilePage', () => {
  it('pre-fills the form from the profile and greets new students', async () => {
    await renderLoaded('/profile/edit?welcome=1');

    expect(screen.getByRole('heading', { level: 1, name: 'Edit your profile' })).toBeInTheDocument();
    expect(screen.getByText('This is what companies see when you apply.')).toBeInTheDocument();
    expect(screen.getByText('Welcome to SkillBridge!')).toBeInTheDocument();
    expect(screen.getByText('Complete your profile so companies can get to know you.')).toBeInTheDocument();
    expect(screen.getByLabelText('Full name')).toHaveValue('Amir Zhanseitov');
    expect(screen.getByLabelText('University')).toHaveValue('Kazakh-British Technical University');
    expect(screen.getByLabelText('Start year')).toHaveValue('2023');
    expect(screen.getByLabelText('GPA')).toHaveValue('3.7');
    const skills = within(screen.getByRole('list', { name: 'Added skills' }));
    expect(skills.getAllByRole('listitem')).toHaveLength(8);
    expect(screen.getByRole('link', { name: 'Cancel' })).toHaveAttribute('href', '/profile');
    expect(screen.getByRole('button', { name: 'Change photo' })).toBeInTheDocument();
    expect(screen.getByAltText('Amir Zhanseitov')).toHaveAttribute('src', '/images/avatars/amir.png');
  });

  it('focuses the photo picker from the "Add a profile photo" tip', async () => {
    await renderLoaded('/profile/edit#avatar');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Change photo' })).toHaveFocus());
  });

  it('does not show the welcome banner by default', async () => {
    await renderLoaded();
    expect(screen.queryByText('Welcome to SkillBridge!')).not.toBeInTheDocument();
  });

  it('validates years, GPA and links before saving', async () => {
    const user = userEvent.setup();
    await renderLoaded();

    await user.clear(screen.getByLabelText('Start year'));
    await user.type(screen.getByLabelText('Start year'), '2027');
    await user.clear(screen.getByLabelText('End year'));
    await user.type(screen.getByLabelText('End year'), '2023');
    await user.clear(screen.getByLabelText('GPA'));
    await user.type(screen.getByLabelText('GPA'), '4.5');
    await user.type(screen.getByLabelText('Portfolio URL'), 'ftp://files.example.com');
    await user.clear(screen.getByLabelText('Full name'));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Enter your full name')).toBeInTheDocument();
    expect(screen.getByText("End year can't be before the start year")).toBeInTheDocument();
    expect(screen.getByText('GPA must be between 0 and 4')).toBeInTheDocument();
    expect(screen.getByText('Enter a full link starting with http:// or https://')).toBeInTheDocument();
    expect(screen.getByLabelText('Full name')).toHaveFocus();
    expect(students.updateMyProfile).not.toHaveBeenCalled();

    // Errors update live once the user starts fixing them.
    await user.type(screen.getByLabelText('Full name'), 'Amir');
    expect(screen.queryByText('Enter your full name')).not.toBeInTheDocument();
  });

  it('adds skills with Enter or comma, ignores duplicates and removes with ×', async () => {
    const user = userEvent.setup();
    await renderLoaded();
    const input = screen.getByRole('textbox', { name: 'Your skills' });
    const list = () => within(screen.getByRole('list', { name: 'Added skills' }));

    await user.type(input, 'Rust{Enter}');
    expect(list().getByText('Rust')).toBeInTheDocument();
    await user.type(input, 'Go,');
    expect(list().getByText('Go')).toBeInTheDocument();
    expect(input).toHaveValue('');

    await user.type(input, 'python{Enter}');
    expect(screen.getByText('“python” is already on your list')).toBeInTheDocument();
    expect(list().getAllByRole('listitem')).toHaveLength(10);

    await user.click(screen.getByRole('button', { name: 'Remove Rust' }));
    expect(list().queryByText('Rust')).not.toBeInTheDocument();
    expect(input).toHaveFocus();

    // Suggestions come from the marketplace filters, minus skills already listed.
    expect(screen.queryByRole('button', { name: 'Add Python' })).not.toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Add React' }));
    expect(list().getByText('React')).toBeInTheDocument();
  });

  it('saves the full payload, updates the cache and returns to the profile', async () => {
    const user = userEvent.setup();
    const saved: StudentProfilePayload = {
      ...amirPayload,
      profile: { ...amirProfile, headline: 'Backend Engineer', githubUrl: 'https://github.com/amir-zh' },
      completion: { percent: 93, missing: ['Add custom portfolio project link'] },
    };
    students.updateMyProfile.mockResolvedValue(saved);
    const { queryClient, router } = await renderLoaded();

    await user.clear(screen.getByLabelText('Headline'));
    await user.type(screen.getByLabelText('Headline'), '  Backend Engineer ');
    await user.type(screen.getByLabelText('GitHub URL'), 'github.com/amir-zh');
    await user.tab(); // blur normalises the link
    expect(screen.getByLabelText('GitHub URL')).toHaveValue('https://github.com/amir-zh');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/profile'));
    expect(students.updateMyProfile).toHaveBeenCalledWith({
      fullName: 'Amir Zhanseitov',
      headline: 'Backend Engineer',
      location: 'Almaty, Kazakhstan',
      about: amirProfile.about,
      university: 'Kazakh-British Technical University',
      degree: 'Bachelor of Information Systems',
      studyStartYear: 2023,
      studyEndYear: 2027,
      gpa: 3.7,
      skills: ['Python', 'FastAPI', 'PostgreSQL', 'Git', 'Figma', 'Docker', 'REST APIs', 'SQLAlchemy'],
      portfolioUrl: '',
      githubUrl: 'https://github.com/amir-zh',
    });
    expect(toast.success).toHaveBeenCalledWith('Profile updated');
    expect(queryClient.getQueryData(qk.myProfile)).toEqual(saved);
    expect(queryClient.getQueryState(qk.myProfile)?.isInvalidated).toBe(false);
  });

  it('maps server field errors onto the form', async () => {
    const user = userEvent.setup();
    students.updateMyProfile.mockRejectedValue(
      new ApiError(400, 'VALIDATION_ERROR', 'githubUrl: Enter a valid http(s) URL', [
        { field: 'githubUrl', message: 'Enter a valid http(s) URL' },
      ]),
    );
    await renderLoaded();

    await user.type(screen.getByLabelText('GitHub URL'), 'https://github.com/amir');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Enter a valid http(s) URL')).toBeInTheDocument();
    expect(screen.getByLabelText('GitHub URL')).toHaveFocus();
    expect(screen.getByLabelText('GitHub URL')).toHaveAttribute('aria-invalid', 'true');
  });

  it('shows other request errors inline', async () => {
    const user = userEvent.setup();
    students.updateMyProfile.mockRejectedValue(new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the server.'));
    await renderLoaded();

    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.');
  });

  it('focuses the field named in the URL hash', async () => {
    await renderLoaded('/profile/edit#githubUrl');
    await waitFor(() => expect(screen.getByLabelText('GitHub URL')).toHaveFocus());
  });
});
