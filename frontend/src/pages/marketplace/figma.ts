/**
 * Figma rounds Inter's line heights to whole pixels (14px → 17px, 18px → 22px, 12px → 15px, 13px → 16px, …), while the
 * shared `text-*` tokens use the unrounded 1.21 ratio (16.94px, 21.78px, …). Setting the token variables on a page
 * root makes every text box, and therefore every card, match the Figma frames exactly (project cards 288px instead of
 * 286.4px). The `text-*` utilities read `var(--text-N--line-height)`, and explicit `leading-*` classes still win.
 * Used by the marketplace and project-details pages; a candidate for styles/index.css.
 */
export const FIGMA_LINE_HEIGHTS = [
  '[--text-10--line-height:12px]',
  '[--text-11--line-height:13px]',
  '[--text-12--line-height:15px]',
  '[--text-13--line-height:16px]',
  '[--text-14--line-height:17px]',
  '[--text-15--line-height:18px]',
  '[--text-16--line-height:19px]',
  '[--text-18--line-height:22px]',
  '[--text-20--line-height:24px]',
  '[--text-24--line-height:29px]',
].join(' ');

/**
 * Figma strokes the outline CTA at 1.5px, but Chrome floors the shared outline Button's `border-[1.5px]` to 1px.
 * An inset box-shadow is not snapped, so it draws the exact 1.5px stroke in every browser.
 */
export const OUTLINE_STROKE = 'border-0! shadow-[inset_0_0_0_1.5px_var(--color-navy)]';
