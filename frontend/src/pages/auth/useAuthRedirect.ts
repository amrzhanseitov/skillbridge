import { useCallback, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';

/**
 * Leaves the login/signup page for `destination` right after `login()` / `register()` resolved.
 *
 * Why not a plain `navigate(destination)`: both pages sit inside `GuestOnly`, which redirects as soon
 * as the new user reaches React, to `?next` or the role's home. TanStack Query delivers that update a
 * tick later, so a plain navigate would either be overridden by the guard (signup → /profile/edit is
 * not the student home) or land on a `RequireAuth` route while the context still says "signed out".
 * So we first write the destination into `?next` synchronously — the guard then goes exactly there —
 * and only navigate ourselves if the guard has not taken over by the next tick (e.g. in unit tests).
 */
export function useAuthRedirect(): (destination: string) => void {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  return useCallback(
    (destination: string) => {
      const params = new URLSearchParams(search);
      params.set('next', destination);
      navigate(
        { pathname, search: `?${params.toString()}` },
        { replace: true, flushSync: true, preventScrollReset: true },
      );
      window.setTimeout(() => {
        if (mounted.current) navigate(destination, { replace: true });
      }, 0);
    },
    [navigate, pathname, search],
  );
}
