import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import { studentsApi } from '../../api/endpoints';
import { makeVisibility, TEST_CERTIFICATE_CODE } from '../../test/fixtures';
import { companyUser, renderWithProviders, studentUser } from '../../test/render';
import { PublicPassportPage, SkillPassportPage } from './SkillPassportPage';
import { ALEX_ID, alexPassport, emptyPassport } from './testData';

vi.mock('../../api/endpoints', () => ({
  studentsApi: { myPassport: vi.fn(), passport: vi.fn(), myProfile: vi.fn(), updateVisibility: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
// Cross-track widgets (T1/T2) are placed here, not tested here.
vi.mock('../talent/widgets', () => ({
  ShortlistToggle: (props: { studentName: string }) => <button type="button">{`Shortlist ${props.studentName}`}</button>,
}));
vi.mock('../invitations/widgets', () => ({
  InviteToProjectButton: (props: { student: { fullName: string } }) => (
    <button type="button">{`Invite ${props.student.fullName}`}</button>
  ),
}));

const myPassport = vi.mocked(studentsApi.myPassport);
const publicPassport = vi.mocked(studentsApi.passport);
const myProfile = vi.mocked(studentsApi.myProfile);
const updateVisibility = vi.mocked(studentsApi.updateVisibility);

function ownSettings(overrides: Parameters<typeof makeVisibility>[0] = {}) {
  const visibility = makeVisibility(overrides);
  myProfile.mockResolvedValue({ ...alexPassport, completion: null, visibility });
  return visibility;
}
const alexUser = { ...studentUser, id: ALEX_ID, fullName: 'Alex Mercer' };

function renderOwn() {
  return renderWithProviders(<SkillPassportPage />, { user: alexUser, route: '/passport' });
}

function renderPublic(studentId = ALEX_ID, user: typeof studentUser | null = null) {
  return renderWithProviders(<PublicPassportPage />, {
    user,
    route: `/students/${studentId}/passport`,
    path: '/students/:studentId/passport',
  });
}

/** Call after userEvent.setup(), which installs its own clipboard stub. */
function mockClipboard(writeText: (text: string) => Promise<void>) {
  Object.defineProperty(window.navigator, 'clipboard', { value: { writeText }, configurable: true });
}

beforeEach(() => {
  vi.resetAllMocks();
  window.localStorage.clear();
  ownSettings();
});

describe('SkillPassportPage (own passport)', () => {
  it('renders the header with the verified pill, education and bio', async () => {
    myPassport.mockResolvedValue(alexPassport);
    renderOwn();

    expect(await screen.findByRole('heading', { level: 1, name: 'Alex Mercer' })).toBeInTheDocument();
    expect(screen.getByText('Verified Student Passport')).toBeInTheDocument();
    expect(screen.queryByText('Passport in progress')).not.toBeInTheDocument();
    expect(screen.getByText('Stanford University • B.S. Computer Science & Design')).toBeInTheDocument();
    expect(screen.getByText(alexPassport.profile.about)).toBeInTheDocument();
    expect(document.title).toBe('Skill Passport · SkillBridge');
  });

  it('draws one bar per verified skill with the match width, cycling colors and project counts', async () => {
    myPassport.mockResolvedValue(alexPassport);
    renderOwn();

    const bars = await screen.findAllByRole('progressbar');
    expect(bars).toHaveLength(4);
    const fills = bars.map((bar) => bar.firstElementChild as HTMLElement);
    expect(fills.map((fill) => fill.style.width)).toEqual(['90%', '75%', '50%', '50%']);
    expect(fills.map((fill) => fill.className.match(/bg-(info|success|warning)/)?.[0])).toEqual([
      'bg-info',
      'bg-success',
      'bg-warning',
      'bg-info',
    ]);
    expect(bars[0]).toHaveAttribute('aria-valuenow', '90');
    expect(bars[0]).toHaveAccessibleName('React & TypeScript match');

    expect(screen.getByText('90% Match')).toBeInTheDocument();
    expect(screen.getByText('Verified through 3 company projects')).toBeInTheDocument();
    expect(screen.getByText('Verified through 2 company projects')).toBeInTheDocument();
    expect(screen.getAllByText('Verified through 1 company project')).toHaveLength(2);
  });

  it('lists completed project evidence with rating and quoted feedback', async () => {
    myPassport.mockResolvedValue(alexPassport);
    renderOwn();

    const evidence = await screen.findByRole('region', { name: 'Completed Project Evidence' });
    const cards = within(evidence).getAllByRole('listitem');
    expect(cards).toHaveLength(2);

    const brex = within(cards[0] as HTMLElement);
    expect(brex.getByRole('link', { name: 'Financial Dashboard Data Visualization' })).toHaveAttribute(
      'href',
      '/projects/project-brex',
    );
    expect(brex.getByText('Brex')).toBeInTheDocument();
    expect(brex.getByText('Verified')).toBeInTheDocument();
    expect(brex.getByText('5.0 / 5.0')).toBeInTheDocument();
    expect(brex.getByText('"Alex produced phenomenal charts for our internal financial tool."')).toBeInTheDocument();

    const supabase = within(cards[1] as HTMLElement);
    expect(supabase.getByText('4.8 / 5.0')).toBeInTheDocument();
    expect(supabase.queryByText('Verified')).not.toBeInTheDocument();
  });

  it('links every evidence card to its public certificate', async () => {
    myPassport.mockResolvedValue(alexPassport);
    renderOwn();

    const evidence = await screen.findByRole('region', { name: 'Completed Project Evidence' });
    const links = within(evidence).getAllByRole('link', { name: 'View certificate' });
    expect(links).toHaveLength(2);
    for (const link of links) expect(link).toHaveAttribute('href', `/verify/${TEST_CERTIFICATE_CODE}`);
  });

  it('copies the public passport link', async () => {
    myPassport.mockResolvedValue(alexPassport);
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    mockClipboard(writeText);
    renderOwn();

    await user.click(await screen.findByRole('button', { name: 'Copy public link' }));

    await waitFor(() => expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/students/${ALEX_ID}/passport`));
    expect(toast.success).toHaveBeenCalledWith('Passport link copied');
  });

  it('reports when the link cannot be copied', async () => {
    myPassport.mockResolvedValue(alexPassport);
    const user = userEvent.setup();
    mockClipboard(vi.fn().mockRejectedValue(new Error('denied')));
    renderOwn();

    await user.click(await screen.findByRole('button', { name: 'Copy public link' }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('Could not copy the link', {
        description: `${window.location.origin}/students/${ALEX_ID}/passport`,
      }),
    );
  });

  it('shows the in-progress pill and empty states before any verified work', async () => {
    myPassport.mockResolvedValue(emptyPassport);
    renderOwn();

    expect(await screen.findByText('Passport in progress')).toBeInTheDocument();
    expect(screen.queryByText('Verified Student Passport')).not.toBeInTheDocument();
    expect(screen.getByText('No verified skills yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse projects' })).toHaveAttribute('href', '/projects');
    expect(screen.getByText('Complete a project to collect company feedback')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.queryByText(/•/)).not.toBeInTheDocument();
  });

  it('shows a skeleton while loading', async () => {
    myPassport.mockReturnValue(new Promise(() => {}));
    renderOwn();

    expect(await screen.findByRole('status')).toHaveTextContent('Loading Skill Passport');
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
  });

  it('shows an error state with retry', async () => {
    myPassport.mockRejectedValueOnce(new ApiError(500, 'INTERNAL_ERROR', 'Passport service unavailable'));
    myPassport.mockResolvedValue(alexPassport);
    const user = userEvent.setup();
    renderOwn();

    expect(await screen.findByText('Passport service unavailable')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Alex Mercer' })).toBeInTheDocument();
  });
});

describe('PublicPassportPage', () => {
  it('loads the passport from the URL without owner actions', async () => {
    publicPassport.mockResolvedValue(alexPassport);
    renderPublic();

    expect(await screen.findByRole('heading', { level: 1, name: 'Alex Mercer' })).toBeInTheDocument();
    expect(publicPassport).toHaveBeenCalledWith(ALEX_ID);
    expect(screen.queryByRole('button', { name: 'Copy public link' })).not.toBeInTheDocument();
    expect(document.title).toBe("Alex Mercer's Skill Passport · SkillBridge");
  });

  it('lets visitors open the certificates behind the evidence', async () => {
    publicPassport.mockResolvedValue(alexPassport);
    renderPublic();

    const evidence = await screen.findByRole('region', { name: 'Completed Project Evidence' });
    expect(within(evidence).getAllByRole('link', { name: 'View certificate' })).toHaveLength(2);
  });

  it('shows no "Browse projects" nudge to visitors of an empty passport', async () => {
    publicPassport.mockResolvedValue(emptyPassport);
    renderPublic(ALEX_ID, studentUser);

    expect(await screen.findByText('No verified skills yet')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Browse projects' })).not.toBeInTheDocument();
  });

  it('treats the owner viewing their public page as the owner', async () => {
    publicPassport.mockResolvedValue(alexPassport);
    renderPublic(ALEX_ID, alexUser);

    expect(await screen.findByRole('button', { name: 'Copy public link' })).toBeInTheDocument();
  });

  it('shows "Profile not available" for private passports and unknown students', async () => {
    publicPassport.mockRejectedValue(new ApiError(404, 'NOT_FOUND', 'Student not found'));
    renderPublic('unknown-student');

    expect(await screen.findByRole('heading', { name: 'Profile not available' })).toBeInTheDocument();
    expect(document.title).toBe('Profile not available · SkillBridge');
    expect(screen.getByRole('link', { name: 'Browse projects' })).toHaveAttribute('href', '/projects');
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
  });
});

describe('discovery on the passport', () => {
  it('shows "Visible to" next to Copy public link for the owner', async () => {
    ownSettings({ profileVisibility: 'public' });
    myPassport.mockResolvedValue(alexPassport);
    renderOwn();

    expect(await screen.findByRole('link', { name: /Visible to: Everyone/ })).toHaveAttribute('href', '/profile/edit#visibility');
  });

  it('nudges an owner with verified skills to turn discovery on', async () => {
    const visibility = ownSettings();
    myPassport.mockResolvedValue(alexPassport);
    updateVisibility.mockResolvedValue({ ...visibility, discoverable: true });
    const user = userEvent.setup();
    renderOwn();

    const nudge = within(await screen.findByRole('region', { name: 'Let companies find you' }));
    expect(nudge.getByText('Your passport has verified skills. Let companies find you?')).toBeInTheDocument();
    expect(nudge.getByText(/Anyone with a company account can find you/)).toBeInTheDocument();
    await user.click(nudge.getByRole('button', { name: 'Turn on' }));

    expect(updateVisibility).toHaveBeenCalledWith({ discoverable: true });
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Companies can now find you and invite you to projects'));
  });

  it('remembers a dismissed nudge', async () => {
    myPassport.mockResolvedValue(alexPassport);
    const user = userEvent.setup();
    const first = renderOwn();

    await user.click(await screen.findByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByRole('region', { name: 'Let companies find you' })).not.toBeInTheDocument();
    first.unmount();

    renderOwn();
    expect(await screen.findByRole('heading', { level: 1, name: 'Alex Mercer' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Let companies find you' })).not.toBeInTheDocument();
  });

  it('still works when storage is unavailable', async () => {
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    myPassport.mockResolvedValue(alexPassport);
    const user = userEvent.setup();
    renderOwn();

    await user.click(await screen.findByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByRole('region', { name: 'Let companies find you' })).not.toBeInTheDocument();
    getItem.mockRestore();
    setItem.mockRestore();
  });

  it('sends a private owner to the settings and skips the nudge without verified skills or once discoverable', async () => {
    ownSettings({ profileVisibility: 'private' });
    myPassport.mockResolvedValue(alexPassport);
    const view = renderOwn();
    const nudge = within(await screen.findByRole('region', { name: 'Let companies find you' }));
    expect(nudge.getByRole('link', { name: 'Turn on' })).toHaveAttribute('href', '/profile/edit#visibility');
    view.unmount();

    myPassport.mockResolvedValue(emptyPassport);
    ownSettings();
    const empty = renderOwn();
    expect(await screen.findByText('Passport in progress')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Let companies find you' })).not.toBeInTheDocument();
    empty.unmount();

    const open = { ...alexPassport.profile, discoverable: true, availability: { weeklyHours: 10, availableFrom: null } };
    myPassport.mockResolvedValue({ ...alexPassport, profile: open });
    ownSettings({ discoverable: true, availability: open.availability });
    renderOwn();
    expect(await screen.findByText('Open to projects · 10 h/week')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Let companies find you' })).not.toBeInTheDocument();
  });

  it('gives company viewers Shortlist and Invite, and no owner actions', async () => {
    publicPassport.mockResolvedValue(alexPassport);
    renderPublic(ALEX_ID, companyUser);

    expect(await screen.findByRole('button', { name: 'Shortlist Alex Mercer' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Invite Alex Mercer' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Copy public link' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Let companies find you' })).not.toBeInTheDocument();
    expect(myProfile).not.toHaveBeenCalled();
  });
});
