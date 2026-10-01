import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, type RenderResult } from '@testing-library/react';
import type { ReactElement } from 'react';
import { createMemoryRouter, type RouteObject } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import type { AuthUser } from '../api/types';
import { AuthContext, type AuthContextValue } from '../auth/AuthProvider';

export const studentUser: AuthUser = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'student@skillbridge.dev',
  fullName: 'Amir Zhanseitov',
  role: 'student',
  avatarUrl: null,
  company: null,
};

export const companyUser: AuthUser = {
  id: '00000000-0000-4000-8000-000000000002',
  email: 'company@skillbridge.dev',
  fullName: 'Sarah Chen',
  role: 'company',
  avatarUrl: null,
  company: { id: '00000000-0000-4000-8000-0000000000c1', name: 'Stripe' },
};

interface RenderOptions {
  /** Signed-in user (null = anonymous). */
  readonly user?: AuthUser | null;
  /** Initial URL, e.g. "/projects?q=react". */
  readonly route?: string;
  /** Route pattern for the element, e.g. "/projects/:projectId" (defaults to the route's pathname). */
  readonly path?: string;
  /** Extra routes (e.g. navigation targets) rendered as simple markers. */
  readonly extraRoutes?: readonly RouteObject[];
  readonly auth?: Partial<AuthContextValue>;
}

export interface RenderWithProvidersResult extends RenderResult {
  readonly queryClient: QueryClient;
  readonly router: ReturnType<typeof createMemoryRouter>;
}

/**
 * Renders a page with QueryClient, a memory router and a fake auth context.
 * Mock the network with `vi.spyOn(globalThis, 'fetch')` or by mocking `../api/endpoints`.
 */
export function renderWithProviders(ui: ReactElement, options: RenderOptions = {}): RenderWithProvidersResult {
  const route = options.route ?? '/';
  const path = options.path ?? route.split('?')[0] ?? '/';
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const user = options.user === undefined ? null : options.user;
  const auth: AuthContextValue = {
    user,
    isLoading: false,
    login: async () => user ?? studentUser,
    register: async () => user ?? studentUser,
    logout: async () => {},
    ...options.auth,
  };
  const router = createMemoryRouter(
    [{ path, element: ui }, ...(options.extraRoutes ?? []), { path: '*', element: <div data-testid="route-fallback" /> }],
    { initialEntries: [route] },
  );
  const result = render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={auth}>
        <RouterProvider router={router} />
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
  return { ...result, queryClient, router };
}
