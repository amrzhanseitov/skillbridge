import { safeNextPath } from '../../auth/useAuth';

// Tabs/newlines are stripped by the URL parser ("/\t/evil.com" → "//evil.com"); backslashes act as "/".
const UNSAFE_CHARACTERS = /[\u0000-\u001F\u007F\\]/;

/**
 * `safeNextPath` plus defence in depth: the value must also resolve to a same-origin path and must not
 * contain control characters or backslashes. Returns the normalised path (pathname + search + hash).
 */
export function resolveNextPath(raw: string | null): string | null {
  const next = safeNextPath(raw);
  if (!next || UNSAFE_CHARACTERS.test(next)) return null;
  try {
    const url = new URL(next, window.location.origin);
    return url.origin === window.location.origin ? `${url.pathname}${url.search}${url.hash}` : null;
  } catch {
    return null;
  }
}
