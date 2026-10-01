import { useContext } from 'react';
import type { UserRole } from '../api/types';
import { AuthContext, type AuthContextValue } from './AuthProvider';

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}

/** Where a user lands after signing in (or when a page is not meant for their role). */
export function homePathFor(role: UserRole | undefined): string {
  return role === 'company' ? '/company' : '/projects';
}

// Control characters and backslashes are stripped or normalised by URL parsers ("/\t/evil.com" → "//evil.com").
const UNSAFE_CHARS = /[\u0000-\u001F\u007F\\]/;

/**
 * Only allow same-origin relative redirects (prevents open redirects via ?next=): the value must start
 * with "/", contain no control characters or backslashes, and still resolve to this origin once parsed.
 */
export function safeNextPath(next: string | null, origin: string = window.location.origin): string | null {
  if (!next || !next.startsWith('/') || UNSAFE_CHARS.test(next)) return null;
  try {
    const url = new URL(next, origin);
    if (url.origin !== origin) return null;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}
