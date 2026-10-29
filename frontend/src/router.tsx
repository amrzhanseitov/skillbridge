import type { ComponentType } from 'react';
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import type { UserRole } from './api/types';
import { GuestOnly, RequireAuth } from './auth/guards';
import { AppLayout } from './components/layout/AppLayout';
import { PageLoader } from './components/ui/PageState';
import { NotFoundPage } from './pages/NotFoundPage';
import { RouteErrorPage } from './pages/RouteErrorPage';

/** `auth` = any signed-in user (both roles); a role name = only that role. */
export type Access = 'public' | 'guest' | 'auth' | UserRole;

/**
 * Lazily loaded page route: each page is its own chunk, so a broken page only breaks its own route
 * (the error boundary shows RouteErrorPage) instead of the whole app.
 */
function page(path: string, load: () => Promise<ComponentType>, access: Access = 'public'): RouteObject {
  return {
    path,
    lazy: async () => {
      const Page = await load();
      if (access === 'guest') return { element: <GuestOnly><Page /></GuestOnly> };
      if (access === 'public') return { Component: Page };
      if (access === 'auth') return { element: <RequireAuth><Page /></RequireAuth> };
      return { element: <RequireAuth role={access}><Page /></RequireAuth> };
    },
  };
}

export const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    errorElement: <RouteErrorPage />,
    // Shown only while the first page chunk loads.
    hydrateFallbackElement: <PageLoader className="min-h-screen bg-page" />,
    children: [
      { index: true, element: <Navigate to="/projects" replace /> },
      page('projects', () => import('./pages/marketplace/MarketplacePage').then((m) => m.MarketplacePage)),
      page('projects/:projectId', () => import('./pages/project-details/ProjectDetailsPage').then((m) => m.ProjectDetailsPage)),
      page('login', () => import('./pages/auth/LoginPage').then((m) => m.LoginPage), 'guest'),
      page('signup', () => import('./pages/auth/SignupPage').then((m) => m.SignupPage), 'guest'),
      page('for-companies', () => import('./pages/company/ForCompaniesPage').then((m) => m.ForCompaniesPage)),
      page('my-projects', () => import('./pages/my-projects/MyProjectsPage').then((m) => m.MyProjectsPage), 'student'),
      page('passport', () => import('./pages/passport/SkillPassportPage').then((m) => m.SkillPassportPage), 'student'),
      page('profile', () => import('./pages/profile/StudentProfilePage').then((m) => m.StudentProfilePage), 'student'),
      page('profile/edit', () => import('./pages/profile/EditProfilePage').then((m) => m.EditProfilePage), 'student'),
      page('students/:studentId', () => import('./pages/profile/StudentProfilePage').then((m) => m.PublicProfilePage)),
      page('students/:studentId/passport', () =>
        import('./pages/passport/SkillPassportPage').then((m) => m.PublicPassportPage),
      ),
      page('company', () => import('./pages/company/CompanyDashboardPage').then((m) => m.CompanyDashboardPage), 'company'),
      page('company/projects/new', () => import('./pages/company/CreateProjectPage').then((m) => m.CreateProjectPage), 'company'),
      page('company/projects/:projectId', () =>
        import('./pages/company/CompanyProjectPage').then((m) => m.CompanyProjectPage), 'company',
      ),
      // v0.0.2
      page('company/talent', () => import('./pages/talent/TalentPage').then((m) => m.TalentPage), 'company'),
      page('messages', () => import('./pages/messages/MessagesPage').then((m) => m.MessagesPage), 'auth'),
      page('account', () => import('./pages/account/AccountSettingsPage').then((m) => m.AccountSettingsPage), 'auth'),
      page('companies/:companyId', () => import('./pages/companies/CompanyPublicPage').then((m) => m.CompanyPublicPage)),
      page('verify/:code', () => import('./pages/verify/CertificatePage').then((m) => m.CertificatePage)),
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

export const router = createBrowserRouter(routes);
