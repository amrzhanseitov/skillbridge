import { screen } from '@testing-library/react';
import { createElement, type ComponentType, type ReactElement, type ReactNode } from 'react';
import type { RouteObject } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { routes } from './router';
import { companyUser, renderWithProviders, studentUser } from './test/render';

type LazyResult = { readonly element?: ReactNode; readonly Component?: ComponentType };

const children: readonly RouteObject[] = routes[0]?.children ?? [];

/** Resolves a lazy page route to the element the router would render. */
async function routeElement(path: string): Promise<ReactElement> {
  const route = children.find((child) => child.path === path);
  if (!route || typeof route.lazy !== 'function') throw new Error(`No lazy route for ${path}`);
  const result = (await (route.lazy as () => Promise<LazyResult>)()) ?? {};
  if (result.Component) return createElement(result.Component);
  return <>{result.element}</>;
}

const markers: RouteObject[] = [
  { path: '/login', element: <p>Login page</p> },
  { path: '/projects', element: <p>Projects page</p> },
  { path: '/company', element: <p>Company home</p> },
];

afterEach(() => {
  vi.restoreAllMocks();
});

describe('v0.0.2 routes', () => {
  it('opens Messages for both roles and sends visitors to sign in', async () => {
    const messages = await routeElement('messages');
    const asStudent = renderWithProviders(messages, { user: studentUser, route: '/messages', extraRoutes: markers });
    expect(await screen.findByRole('heading', { name: 'Messages' })).toBeInTheDocument();
    asStudent.unmount();

    const asCompany = renderWithProviders(messages, { user: companyUser, route: '/messages', extraRoutes: markers });
    expect(await screen.findByRole('heading', { name: 'Messages' })).toBeInTheDocument();
    asCompany.unmount();

    const { router } = renderWithProviders(messages, { user: null, route: '/messages?application=a1', extraRoutes: markers });
    expect(await screen.findByText('Login page')).toBeInTheDocument();
    expect(router.state.location.search).toBe(`?next=${encodeURIComponent('/messages?application=a1')}`);
  });

  it('keeps Find Talent for companies', async () => {
    const talent = await routeElement('company/talent');
    const asCompany = renderWithProviders(talent, { user: companyUser, route: '/company/talent', extraRoutes: markers });
    expect(await screen.findByRole('heading', { name: 'Find verified student talent' })).toBeInTheDocument();
    asCompany.unmount();

    renderWithProviders(talent, { user: studentUser, route: '/company/talent', extraRoutes: markers });
    expect(await screen.findByText('Projects page')).toBeInTheDocument();
  });

  it('serves the public company page and certificates to everyone (no sign-in redirect)', async () => {
    // Both pages are public: an anonymous visitor reaches the page itself, which shows its own 404 state.
    const notFound = () =>
      Promise.resolve(
        new Response(JSON.stringify({ success: false, data: null, error: { code: 'NOT_FOUND', message: 'Not found' } }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    vi.spyOn(globalThis, 'fetch').mockImplementation(notFound);

    const company = renderWithProviders(await routeElement('companies/:companyId'), {
      user: null,
      route: '/companies/c1',
      path: '/companies/:companyId',
      extraRoutes: markers,
    });
    expect(await screen.findByRole('heading', { name: 'Company not found' })).toBeInTheDocument();
    expect(screen.queryByText('Login page')).not.toBeInTheDocument();
    company.unmount();

    renderWithProviders(await routeElement('verify/:code'), {
      user: null,
      route: '/verify/A1B2C3D4E5F6',
      path: '/verify/:code',
      extraRoutes: markers,
    });
    expect(await screen.findByRole('heading', { name: 'Certificate not found' })).toBeInTheDocument();
    expect(screen.queryByText('Login page')).not.toBeInTheDocument();
  });

  it('keeps every v0.0.1 route', () => {
    const paths = children.map((child) => child.path ?? (child.index ? '(index)' : ''));
    expect(paths).toEqual(
      expect.arrayContaining([
        '(index)',
        'projects',
        'projects/:projectId',
        'login',
        'signup',
        'for-companies',
        'my-projects',
        'passport',
        'profile',
        'profile/edit',
        'students/:studentId',
        'students/:studentId/passport',
        'company',
        'company/projects/new',
        'company/projects/:projectId',
        '*',
      ]),
    );
  });
});
