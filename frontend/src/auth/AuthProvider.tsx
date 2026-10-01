import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useMemo, type ReactNode } from 'react';
import { ApiError } from '../api/client';
import { authApi } from '../api/endpoints';
import { qk } from '../api/queryKeys';
import type { AuthUser, LoginInput, RegisterInput } from '../api/types';

export interface AuthContextValue {
  /** null when signed out; undefined only while the first /me request is in flight. */
  readonly user: AuthUser | null | undefined;
  readonly isLoading: boolean;
  readonly login: (input: LoginInput) => Promise<AuthUser>;
  readonly register: (input: RegisterInput) => Promise<AuthUser>;
  readonly logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

async function fetchCurrentUser(): Promise<AuthUser | null> {
  try {
    return await authApi.me();
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export function AuthProvider({ children }: { readonly children: ReactNode }) {
  const queryClient = useQueryClient();
  const meQuery = useQuery({
    queryKey: qk.me,
    queryFn: fetchCurrentUser,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const signedIn = useCallback(
    async (user: AuthUser) => {
      // Drop anything cached for the previous (anonymous or other) session, then seed the new user.
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'auth' });
      queryClient.setQueryData(qk.me, user);
      return user;
    },
    [queryClient],
  );

  const login = useCallback(async (input: LoginInput) => signedIn(await authApi.login(input)), [signedIn]);
  const register = useCallback(async (input: RegisterInput) => signedIn(await authApi.register(input)), [signedIn]);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      queryClient.clear();
      queryClient.setQueryData(qk.me, null);
    }
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({ user: meQuery.data, isLoading: meQuery.isPending, login, register, logout }),
    [meQuery.data, meQuery.isPending, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
