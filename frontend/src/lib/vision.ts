/**
 * Low-vision mode: larger text and stronger contrast for the whole app (CSS in styles/index.css under
 * `:root[data-vision='low']`). The choice is kept per browser; storage can be unavailable (private mode,
 * blocked site data), then the mode simply lasts for this visit.
 */
const KEY = 'skillbridge.vision';

export function readLowVision(): boolean {
  try {
    return window.localStorage.getItem(KEY) === 'low';
  } catch {
    return false;
  }
}

export function applyLowVision(on: boolean, root: HTMLElement = document.documentElement): void {
  if (on) root.dataset.vision = 'low';
  else delete root.dataset.vision;
}

export function saveLowVision(on: boolean): void {
  applyLowVision(on);
  try {
    if (on) window.localStorage.setItem(KEY, 'low');
    else window.localStorage.removeItem(KEY);
  } catch {
    // Not persisted: the mode lasts for this visit only.
  }
}
