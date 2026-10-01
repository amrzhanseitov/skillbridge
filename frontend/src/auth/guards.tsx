import type { ReactNode } from 'react';
import { Navigate, useLocation, useSearchParams } from 'react-router';
import type { UserRole } from '../api/types';
import { PageLoader } from '../components/ui/PageState';
import { homePathFor, safeNextPath, useAuth } from './useAuth';

interface RequireAuthProps {
  readonly role?: UserRole;
  readonly children: ReactNode;
}

/** Sends anonymous visitors to /login?next=…, and users of the wrong role to their own home. */
export function RequireAuth({ role, children }: RequireAuthProps) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <PageLoader />;
  if (!user) {
    const next = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  if (role && user.role !== role) return <Navigate to={homePathFor(user.role)} replace />;
  return <>{children}</>;
}

/** Login / signup pages: already signed-in users go straight to where they were heading. */
export function GuestOnly({ children }: { readonly children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const [params] = useSearchParams();

  if (isLoading) return <PageLoader />;
  if (user) return <Navigate to={safeNextPath(params.get('next')) ?? homePathFor(user.role)} replace />;
  return <>{children}</>;
}
