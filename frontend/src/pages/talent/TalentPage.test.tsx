import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import { companyApi, invitationsApi, shortlistApi, talentApi } from '../../api/endpoints';
import type { TalentQuery } from '../../api/types';
import { companyUser, renderWithProviders } from '../../test/render';
import { makeMatch, skillMatch } from '../../test/fixtures';
import { TalentPage } from './TalentPage';
import {
  ALEX_ID,
  EMILY_ID,
  invitationList,
  makeCard,
  makeEntry,
  makeInvitation,
  makeMark,
  makeProjectRow,
  PROJECT_ID,
  talentPage,
} from './testFixtures';

vi.mock('../../api/endpoints', () => ({
  talentApi: { search: vi.fn(), filters: vi.fn() },
  shortlistApi: { list: vi.fn(), marks: vi.fn(), save: vi.fn(), remove: vi.fn() },
  invitationsApi: { companyList: vi.fn(), cancel: vi.fn() },
  companyApi: { projects: vi.fn() },
}));
vi.mock('../invitations/widgets', () => ({
  InviteToProjectButton: ({ student, defaultProjectId }: { student: { fullName: string }; defaultProjectId?: string }) => (
    <button type="button" data-project={defaultProjectId ?? ''}>
      Invite {student.fullName}
    </button>
  ),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const search = vi.mocked(talentApi.search);
const filters = vi.mocked(talentApi.filters);
const shortlistList = vi.mocked(shortlistApi.list);
const marks = vi.mocked(shortlistApi.marks);
const companyInvitations = vi.mocked(invitationsApi.companyList);
const cancel = vi.mocked(invitationsApi.cancel);
const projects = vi.mocked(companyApi.projects);

const MATCH = makeMatch(92, [skillMatch('Figma', 'verified', 2, 4.9), skillMatch('User Testing', 'self_reported'), skillMatch('Mobile UI', 'missing')]);

function renderPage(route = '/company/talent') {
  return renderWithProviders(<TalentPage />, { route, path: '/company/talent', user: companyUser });
}

function lastQuery(): TalentQuery | undefined {
  return search.mock.lastCall?.[0];
}

beforeEach(() => {
  vi.clearAllMocks();
  filters.mockResolvedValue({ skills: ['React', 'Figma'], universities: ['Stanford University', 'MIT'] });
  projects.mockResolvedValue([makeProjectRow(), makeProjectRow({ id: 'p-closed', title: 'Old audit', status: 'closed' })]);
  marks.mockResolvedValue([makeMark({ note: 'dataviz', tags: ['frontend'] })]);
  companyInvitations.mockResolvedValue(invitationList([makeInvitation()]));
  search.mockImplementation(async (query) =>
    talentPage([makeCard(query.forProject ? { signals: { ...makeCard().signals, match: MATCH } } : {})]),
  );
});

describe('TalentPage: search', () => {
  it('renders the hero, tab counts and the talent cards', async () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'Find verified student talent' })).toBeInTheDocument();
    const card = (await screen.findByRole('link', { name: 'Alex Mercer: view Skill Passport' })).closest('li');
    expect(card).not.toBeNull();
    const scope = within(card as HTMLElement);
    expect(scope.getByText('4.9')).toBeInTheDocument();
    expect(scope.getByText('3 verified projects')).toBeInTheDocument();
    expect(scope.getByText('Available now · 10 h/week')).toBeInTheDocument();
    expect(scope.getByRole('list', { name: 'Verified skills' })).toHaveTextContent('React & TypeScript');
    expect(scope.getByRole('button', { name: 'Remove Alex Mercer from shortlist' })).toBeInTheDocument();
    expect(scope.getByRole('button', { name: 'Invite Alex Mercer' })).toBeInTheDocument();
    expect(scope.queryByText(/% match/)).not.toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Shortlist (1)' })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Invited (1)' })).toBeInTheDocument();
    expect(lastQuery()).toEqual({ limit: 12, page: 1 });
  });

  it('reads every filter from the URL', async () => {
    renderPage('/company/talent?q=ana&skills=React&verifiedOnly=true&minRating=4&university=MIT&availableNow=true&sort=newest');
    expect(await screen.findByRole('button', { name: 'Remove React from the skills filter' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Verified only' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Available now' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Rating: 4.0+ rating' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'University: MIT' })).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Search students' })).toHaveValue('ana');
    await waitFor(() =>
      expect(lastQuery()).toEqual({
        q: 'ana',
        skills: 'React',
        verifiedOnly: true,
        minRating: 4,
        university: 'MIT',
        availableNow: true,
        sort: 'newest',
        limit: 12,
        page: 1,
      }),
    );
  });

  it('shows the match pill and the skill evidence once a project is picked', async () => {
    const user = userEvent.setup();
    const { router } = renderPage();
    await screen.findByRole('link', { name: 'Alex Mercer: view Skill Passport' });

    await user.click(screen.getByRole('button', { name: 'Match against project' }));
    await user.click(await screen.findByRole('menuitemradio', { name: /^UI Redesign for Mobile/ }));

    expect(router.state.location.search).toBe(`?forProject=${PROJECT_ID}`);
    expect(await screen.findByText('92% match')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Required skills' })).toHaveTextContent('Figma');
    expect(screen.getByRole('status')).toHaveTextContent('1 student, best match first');
    expect(screen.getByRole('button', { name: 'Invite Alex Mercer' })).toHaveAttribute('data-project', PROJECT_ID);
  });

  it('combines several skills (a student needs any of them) and removes one', async () => {
    const user = userEvent.setup();
    const { router } = renderPage('/company/talent?skills=React');
    const skillsParam = () => new URLSearchParams(router.state.location.search).get('skills');

    await user.click(await screen.findByRole('button', { name: 'Skills' }));
    expect(screen.queryByRole('menuitemradio', { name: 'React' })).not.toBeInTheDocument();
    await user.click(await screen.findByRole('menuitemradio', { name: 'Figma' }));
    expect(skillsParam()).toBe('React,Figma');
    await waitFor(() => expect(lastQuery()).toEqual({ skills: 'React,Figma', limit: 12, page: 1 }));

    await user.click(screen.getByRole('button', { name: 'Remove React from the skills filter' }));
    expect(skillsParam()).toBe('Figma');
    expect(screen.queryByRole('button', { name: 'Remove React from the skills filter' })).not.toBeInTheDocument();
  });

  it('stops offering skills once five are picked', async () => {
    const user = userEvent.setup();
    renderPage('/company/talent?skills=React,Figma,Go,Rust,SQL');
    expect(await screen.findAllByRole('button', { name: /from the skills filter$/ })).toHaveLength(5);
    await user.click(screen.getByRole('button', { name: 'Skills' }));
    expect(await screen.findByText('Up to 5 skills at a time')).toBeInTheDocument();
    expect(screen.queryByRole('menuitemradio')).not.toBeInTheDocument();
  });

  it('toggles Verified only and applies the hero search in the URL', async () => {
    const user = userEvent.setup();
    const { router } = renderPage();
    await user.click(await screen.findByRole('button', { name: 'Verified only' }));
    expect(router.state.location.search).toBe('?verifiedOnly=true');
    await user.type(screen.getByRole('searchbox', { name: 'Search students' }), 'stanford{Enter}');
    expect(router.state.location.search).toBe('?q=stanford&verifiedOnly=true');
    await waitFor(() => expect(lastQuery()).toEqual({ q: 'stanford', verifiedOnly: true, limit: 12, page: 1 }));
  });

  it('says so when nobody has opted in yet', async () => {
    search.mockResolvedValue(talentPage([]));
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Nobody has opted in yet' })).toBeInTheDocument();
  });

  it('suggests removing Verified only when nothing matches', async () => {
    search.mockResolvedValue(talentPage([]));
    const user = userEvent.setup();
    const { router } = renderPage('/company/talent?verifiedOnly=true&skills=Rust');
    expect(await screen.findByRole('heading', { name: 'No students match' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Remove Verified only' }));
    expect(router.state.location.search).toBe('?skills=Rust');
  });

  it('shows the daily cap message from the API', async () => {
    search.mockRejectedValue(new ApiError(409, 'CONFLICT', 'Unverified companies can view up to 300 student cards a day. Try again tomorrow'));
    renderPage();
    expect(await screen.findByText(/view up to 300 student cards a day/)).toBeInTheDocument();
  });

  it('loads more students', async () => {
    search.mockImplementation(async (query) =>
      query.page === 2 ? { items: [makeCard({}, EMILY_ID, 'Emily Stone')], meta: { total: 2, page: 2, limit: 1 } } : { items: [makeCard()], meta: { total: 2, page: 1, limit: 1 } },
    );
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Load more students' }));
    expect(await screen.findByRole('link', { name: 'Emily Stone: view Skill Passport' })).toBeInTheDocument();
  });
});

describe('TalentPage: shortlist and invited tabs', () => {
  it('shows the shortlist with notes and filters it by tag', async () => {
    shortlistList.mockResolvedValue([
      makeEntry(makeCard(), { note: 'dataviz', tags: ['frontend', 'dataviz'] }),
      makeEntry(makeCard({}, EMILY_ID, 'Emily Stone'), { note: 'react', tags: ['frontend'] }),
    ]);
    marks.mockResolvedValue([
      makeMark({ note: 'dataviz', tags: ['frontend', 'dataviz'] }),
      makeMark({ studentId: EMILY_ID, note: 'react', tags: ['frontend'] }),
    ]);
    const user = userEvent.setup();
    const { router } = renderPage('/company/talent?tab=shortlist');

    expect(await screen.findAllByRole('region', { name: 'Your note' })).toHaveLength(2);
    expect(search).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: '#dataviz, 1 student' }));

    expect(router.state.location.search).toBe('?tab=shortlist&tag=dataviz');
    expect(screen.getAllByRole('region', { name: 'Your note' })).toHaveLength(1);
    expect(screen.queryByRole('link', { name: 'Emily Stone: view Skill Passport' })).not.toBeInTheDocument();
  });

  it('explains an empty shortlist', async () => {
    shortlistList.mockResolvedValue([]);
    renderPage('/company/talent?tab=shortlist');
    expect(await screen.findByRole('heading', { name: 'Your shortlist is empty' })).toBeInTheDocument();
  });

  it('lists invitations with status and expiry, and cancels a pending one', async () => {
    companyInvitations.mockResolvedValue(
      invitationList([makeInvitation(), makeInvitation({ id: 'i2', status: 'declined', declineReason: 'busy', respondedAt: '2026-09-22T09:00:00.000Z' })]),
    );
    cancel.mockResolvedValue(makeInvitation({ status: 'cancelled' }));
    const user = userEvent.setup();
    renderPage('/company/talent?tab=invited');

    const list = await screen.findByRole('list', { name: 'Invitations' });
    expect(within(list).getByText('Expires Oct 06, 2026')).toBeInTheDocument();
    expect(within(list).getByText('Too busy right now')).toBeInTheDocument();
    expect(screen.getByText('pending invitations', { exact: false })).toHaveTextContent('1 of 30 pending invitations');

    await user.click(within(list).getByRole('button', { name: 'Cancel invitation for Alex Mercer' }));
    await user.click(screen.getByRole('button', { name: 'Cancel invitation' }));
    expect(cancel).toHaveBeenCalledWith(makeInvitation().id);
  });

  it('keeps working while the invitations endpoint is unavailable', async () => {
    companyInvitations.mockRejectedValue(new ApiError(404, 'NOT_FOUND', 'Route not found'));
    renderPage('/company/talent?tab=invited');
    expect(await screen.findByRole('heading', { name: 'We could not load your invitations' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Invited' })).toBeInTheDocument();
  });
});

describe('TalentPage: ids', () => {
  it('links every card to the passport', async () => {
    renderPage();
    expect(await screen.findByRole('link', { name: 'Alex Mercer: view Skill Passport' })).toHaveAttribute('href', `/students/${ALEX_ID}/passport`);
  });
});
