import { act, renderHook, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import type { MouseEvent, ReactNode } from 'react';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { invitationsApi } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import type { AuthUser } from '../../api/types';
import { AuthContext } from '../../auth/AuthProvider';
import { formatShortDate } from '../../lib/format';
import { companyUser, renderWithProviders, studentUser } from '../../test/render';
import {
  APPLICATION_ID,
  type BannerProject,
  fromToday,
  INVITATION_ID,
  makeBannerProject,
  makeCompanyInvitation,
  makeCompanyList,
  makeMyApplication,
  makeStudentInvitation,
  PROJECT_ID,
} from './testFixtures';
import { ProjectInvitationBanner, ProjectInvitationsSection, usePendingInvitation, usePendingInvitationCount } from './widgets';

vi.mock('../../api/endpoints', () => ({
  invitationsApi: { mine: vi.fn(), accept: vi.fn(), decline: vi.fn(), companyList: vi.fn(), cancel: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('../messages/widgets', () => ({
  MessageButton: ({ label }: { label?: string }) => <button type="button">{label ?? 'Message'}</button>,
}));

const api = vi.mocked(invitationsApi);

beforeEach(() => {
  vi.resetAllMocks();
});

function hookWrapper(user: AuthUser | null) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const auth = { user, isLoading: false, login: vi.fn(), register: vi.fn(), logout: vi.fn() };
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>
    </QueryClientProvider>
  );
}

describe('usePendingInvitationCount / usePendingInvitation', () => {
  it('counts the pending invitations of a student and finds the one for a project', async () => {
    api.mine.mockResolvedValue([makeStudentInvitation(), makeStudentInvitation({ id: 'x', project: { ...makeStudentInvitation().project, id: 'other' } })]);
    const count = renderHook(() => usePendingInvitationCount(), { wrapper: hookWrapper(studentUser) });
    await waitFor(() => expect(count.result.current).toBe(2));
    expect(api.mine).toHaveBeenCalledWith('pending');
    const one = renderHook(() => usePendingInvitation(PROJECT_ID), { wrapper: hookWrapper(studentUser) });
    await waitFor(() => expect(one.result.current?.id).toBe(INVITATION_ID));
  });

  it('never fetches for companies', () => {
    const count = renderHook(() => usePendingInvitationCount(), { wrapper: hookWrapper(companyUser) });
    expect(count.result.current).toBe(0);
    expect(api.mine).not.toHaveBeenCalled();
  });
});

describe('ProjectInvitationBanner', () => {
  it('renders nothing without an open invitation', () => {
    const { container } = renderWithProviders(<ProjectInvitationBanner project={makeBannerProject({ myInvitation: null })} />, {
      user: studentUser,
    });
    expect(container).toBeEmptyDOMElement();
  });

  it('shows the invitation and starts the project on Accept & start', async () => {
    api.accept.mockResolvedValue(makeMyApplication());
    const user = userEvent.setup();
    renderWithProviders(<ProjectInvitationBanner project={makeBannerProject()} />, { user: studentUser });
    const banner = within(screen.getByRole('region', { name: 'Stripe invited you' }));
    expect(banner.getByText('Hi Amir, we would love your help.')).toBeInTheDocument();
    expect(banner.getByText('— Sarah Chen, Stripe')).toBeInTheDocument();
    expect(banner.getByText(`Accept by ${formatShortDate(fromToday(10))}`)).toBeInTheDocument();
    await user.click(banner.getByRole('button', { name: 'Accept & start' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Accept & start' }));
    await waitFor(() => expect(api.accept).toHaveBeenCalledWith(INVITATION_ID));
    expect(await screen.findByRole('button', { name: 'Say hi to Stripe' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to My Projects' })).toHaveAttribute('href', '/my-projects?tab=active');
  });

  it('declines from the banner', async () => {
    api.decline.mockResolvedValue(makeStudentInvitation({ status: 'declined' }));
    const user = userEvent.setup();
    renderWithProviders(<ProjectInvitationBanner project={makeBannerProject()} />, { user: studentUser });
    await user.click(screen.getByRole('button', { name: 'Decline' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Decline invitation' }));
    await waitFor(() => expect(api.decline).toHaveBeenCalledWith(INVITATION_ID, { blockCompany: false }));
  });

  it('stays hidden while the student already has a live application, and for companies', () => {
    const applied = makeBannerProject({ myApplication: { id: APPLICATION_ID, status: 'applied' } });
    const first = renderWithProviders(<ProjectInvitationBanner project={applied} />, { user: studentUser });
    expect(first.container).toBeEmptyDOMElement();
    first.unmount();
    const second = renderWithProviders(<ProjectInvitationBanner project={makeBannerProject()} />, { user: companyUser });
    expect(second.container).toBeEmptyDOMElement();
  });

  it('still shows after the student withdrew an earlier application', () => {
    const withdrawn = makeBannerProject({ myApplication: { id: APPLICATION_ID, status: 'withdrawn' } });
    renderWithProviders(<ProjectInvitationBanner project={withdrawn} />, { user: studentUser });
    expect(screen.getByRole('region', { name: 'Stripe invited you' })).toBeInTheDocument();
  });

  it('shows the safety hint for unverified companies', () => {
    const project = makeBannerProject();
    renderWithProviders(<ProjectInvitationBanner project={{ ...project, company: { ...project.company, isVerified: false } }} />, {
      user: studentUser,
    });
    expect(screen.getByText('Not verified yet')).toBeInTheDocument();
    expect(screen.getByText(/Never share passwords or pay to get a project/)).toBeInTheDocument();
  });
});

async function acceptFromBanner(user: UserEvent): Promise<void> {
  const banner = within(await screen.findByRole('region', { name: 'Stripe invited you' }));
  await user.click(banner.getByRole('button', { name: 'Accept & start' }));
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Accept & start' }));
}

/** The toast's action button (sonner is mocked, so the test presses it by calling onClick). */
function acceptToastAction(): { readonly label: ReactNode; readonly onClick: (event: MouseEvent<HTMLButtonElement>) => void } {
  const [message, options] = vi.mocked(toast.success).mock.calls[0] ?? [];
  expect(message).toBe("You're in! Customer Success Automation Workflow Map has started");
  const action = options?.action;
  if (!action || typeof action !== 'object' || !('onClick' in action)) throw new Error('The accept toast has no action');
  return action;
}

describe('ProjectInvitationBanner on the project page', () => {
  const loadProject = vi.fn<() => Promise<BannerProject>>();
  const started = makeBannerProject({ myInvitation: null, myApplication: { id: APPLICATION_ID, status: 'in_progress' } });

  /** Like ProjectDetailsPage: the banner reads the project query that the accept invalidates. */
  function ProjectPage() {
    const query = useQuery({ queryKey: qk.project(PROJECT_ID), queryFn: loadProject });
    return query.data ? <ProjectInvitationBanner project={query.data} /> : null;
  }

  it('keeps "You\'re in!" after the refetched project no longer carries the invitation', async () => {
    loadProject.mockResolvedValueOnce(makeBannerProject()).mockResolvedValue(started);
    api.accept.mockResolvedValue(makeMyApplication());
    const user = userEvent.setup();
    renderWithProviders(<ProjectPage />, { user: studentUser });
    await acceptFromBanner(user);
    await waitFor(() => expect(loadProject).toHaveBeenCalledTimes(2));
    expect(screen.getByRole('region', { name: "You're in! The project has started" })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Say hi to Stripe' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Stripe invited you' })).not.toBeInTheDocument();
  });

  it('offers "Say hi to Stripe" in the accept toast, which opens the conversation even if the banner is gone', async () => {
    api.accept.mockResolvedValue(makeMyApplication());
    const user = userEvent.setup();
    const { router, unmount } = renderWithProviders(<ProjectInvitationBanner project={makeBannerProject()} />, {
      user: studentUser,
      route: `/projects/${PROJECT_ID}`,
      extraRoutes: [{ path: '/messages', element: <h1>Messages</h1> }],
    });
    await acceptFromBanner(user);
    await waitFor(() => expect(toast.success).toHaveBeenCalledTimes(1));
    const action = acceptToastAction();
    expect(action.label).toBe('Say hi to Stripe');
    act(() => action.onClick({} as MouseEvent<HTMLButtonElement>));
    await waitFor(() => expect(router.state.location.pathname).toBe('/messages'));
    expect(router.state.location.search).toBe(`?application=${APPLICATION_ID}`);
    unmount();
  });
});

describe('ProjectInvitationsSection', () => {
  it('lists pending, declined and expired invitations with reasons and cancels a pending one', async () => {
    api.companyList.mockResolvedValue(
      makeCompanyList({
        items: [
          makeCompanyInvitation(),
          makeCompanyInvitation({ id: 'd', status: 'declined', declineReason: 'busy', student: { ...makeCompanyInvitation().student, id: 's2', fullName: 'Madina Karimova' } }),
          makeCompanyInvitation({ id: 'e', status: 'expired', student: { ...makeCompanyInvitation().student, id: 's3', fullName: 'Ethan Walker' } }),
          makeCompanyInvitation({ id: 'a', status: 'accepted', applicationId: APPLICATION_ID, student: { ...makeCompanyInvitation().student, id: 's4', fullName: 'Hidden Accepted' } }),
        ],
      }),
    );
    api.cancel.mockResolvedValue(makeCompanyInvitation({ status: 'cancelled' }));
    const user = userEvent.setup();
    renderWithProviders(<ProjectInvitationsSection projectId={PROJECT_ID} />, { user: companyUser });
    const section = within(await screen.findByRole('region', { name: /Invited/ }));
    expect(api.companyList).toHaveBeenCalledWith({ projectId: PROJECT_ID });
    expect(section.getByText('Alex Mercer')).toBeInTheDocument();
    expect(section.getByText('Madina Karimova')).toBeInTheDocument();
    expect(section.getByText('Reason: Too busy right now')).toBeInTheDocument();
    expect(section.getByText('Expired')).toBeInTheDocument();
    expect(section.queryByText('Hidden Accepted')).not.toBeInTheDocument();
    expect(section.getByText('2 of 30 pending invitations')).toBeInTheDocument();

    await user.click(section.getByRole('button', { name: 'Cancel invitation for Alex Mercer' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel invitation' }));
    await waitFor(() => expect(api.cancel).toHaveBeenCalledWith(INVITATION_ID));
    expect(toast.success).toHaveBeenCalledWith('Invitation to Alex Mercer cancelled');
  });

  it('renders nothing when nobody was invited', async () => {
    api.companyList.mockResolvedValue(makeCompanyList());
    const { container } = renderWithProviders(<ProjectInvitationsSection projectId={PROJECT_ID} />, { user: companyUser });
    await waitFor(() => expect(api.companyList).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
