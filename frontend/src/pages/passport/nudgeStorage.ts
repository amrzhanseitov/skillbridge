/**
 * One-time dismissal of the passport's "Let companies find you?" nudge, per student and browser. Storage can be
 * unavailable (private mode, blocked site data): every access is wrapped, and the nudge then simply shows again.
 */
const KEY_PREFIX = 'skillbridge.discoveryNudgeDismissed.';

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function isNudgeDismissed(studentId: string): boolean {
  try {
    return storage()?.getItem(`${KEY_PREFIX}${studentId}`) === '1';
  } catch {
    return false;
  }
}

export function dismissNudge(studentId: string): void {
  try {
    storage()?.setItem(`${KEY_PREFIX}${studentId}`, '1');
  } catch {
    // Not persisted: the nudge is hidden for this visit only.
  }
}
