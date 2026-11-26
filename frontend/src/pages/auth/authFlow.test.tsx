import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useMemo, useState, type ReactNode } from 'react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthUser } from '../../api/types';
import { AuthContext, type AuthContextValue } from '../../auth/AuthProvider';
import { GuestOnly, RequireAuth } from '../../auth/guards';
import { companyUser, studentUser } from '../../test/render';
import { LoginPage } from './LoginPage';
import { SignupPage } from './SignupPage';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

interface ReactiveAuthProps {
  readonly account: AuthUser;
  readonly children: ReactNode;
}

/** Like the real AuthProvider: the new user reaches React one tick after login()/register() resolve. */
function ReactiveAuth({ account, children }: ReactiveAuthProps) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const value = useMemo<AuthContextValue>(() => {
    const signIn = async () => {
      setTimeout(() => setUser(account), 0);
      return account;
    };
    return { user, isLoading: false, login: signIn, register: signIn, logout: async () => setUser(null) };
  }, [user, account]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function renderApp(initialEntry: string, account: AuthUser) {
  const router = createMemoryRouter(
    [
      { path: '/login', element: <GuestOnly><LoginPage /></GuestOnly> },
      { path: '/signup', element: <GuestOnly><SignupPage /></GuestOnly> },
      { path: '/projects', element: <h1>Marketplace</h1> },
      { path: '/company', element: <RequireAuth role="company"><h1>Company console</h1></RequireAuth> },
      { path: '/my-projects', element: <RequireAuth role="student"><h1>My projects</h1></RequireAuth> },
      { path: '/profile/edit', element: <RequireAuth role="student"><h1>Edit profile</h1></RequireAuth> },
    ],
    { initialEntries: [initialEntry] },
  );
  const visited: string[] = [];
  router.subscribe((state) => visited.push(`${state.location.pathname}${state.location.search}`));
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <ReactiveAuth account={account}>
        <RouterProvider router={router} />
      </ReactiveAuth>
    </QueryClientProvider>,
  );
  return { router, visited };
}

beforeEach(() => {
  vi.clearAllMocks();
  // Demo buttons type the account in; reduced motion makes that instant.
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce') }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('auth pages inside the real route guards', () => {
  it('signs a company in and lands on the console without detours', async () => {
    const user = userEvent.setup();
    const { router, visited } = renderApp('/login?next=%2Fcompany', companyUser);

    await user.click(screen.getByRole('button', { name: 'Company demo' }));

    expect(await screen.findByRole('heading', { name: 'Company console' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/company');
    expect(visited.some((path) => path.startsWith('/projects'))).toBe(false);
  });

  it('takes a new student to the welcome editor, not the guard default (/projects)', async () => {
    const user = userEvent.setup();
    const { router, visited } = renderApp('/signup', studentUser);

    await user.type(screen.getByLabelText('Full name'), 'Amir Zhanseitov');
    await user.type(screen.getByLabelText('Email'), 'new@skillbridge.dev');
    await user.type(screen.getByLabelText('Password'), 'supersecret');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('heading', { name: 'Edit profile' })).toBeInTheDocument();
    expect(`${router.state.location.pathname}${router.state.location.search}`).toBe('/profile/edit?welcome=1');
    // Never bounced through the marketplace or back to the login page.
    expect(visited.some((path) => path.startsWith('/projects') || path.startsWith('/login'))).toBe(false);
  });

  it('neutralises a tab-smuggled ?next and goes to the role home', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/login?next=%2F%09%2Fevil.com', studentUser);

    await user.click(screen.getByRole('button', { name: 'Student demo' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/projects'));
    // The marketplace page is lazy: under a loaded test run its chunk can arrive after the navigation.
    expect(await screen.findByRole('heading', { name: 'Marketplace' })).toBeInTheDocument();
  });
});
