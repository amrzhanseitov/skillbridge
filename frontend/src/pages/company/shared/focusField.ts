/**
 * Focuses a form control and scrolls it to the middle of its scroll container, so it never ends up
 * hidden under the sticky 72px top nav (a plain `focus()` scrolls it flush with the top edge).
 */
export function focusField(element: HTMLElement | null): void {
  if (!element) return;
  element.focus({ preventScroll: true });
  // Not implemented in jsdom; always available in browsers.
  if (typeof element.scrollIntoView === 'function') {
    element.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
}

export function focusFieldById(id: string): void {
  focusField(document.getElementById(id));
}
