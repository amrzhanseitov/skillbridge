import { useEffect, useId, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { cn } from '../../lib/cn';

interface FormSectionProps {
  readonly title: string;
  readonly description?: string;
  /** The first section has no divider above it. */
  readonly first?: boolean;
  /**
   * DOM id of the section, e.g. "visibility": `/profile/edit#visibility` scrolls to and focuses it
   * (see `useFocusFromHash`).
   */
  readonly id?: string;
  readonly children: ReactNode;
}

/** A titled group inside the form sheet; sections are separated by a 1px divider (28px rhythm). */
export function FormSection({ title, description, first = false, id, children }: FormSectionProps) {
  const headingId = useId();
  return (
    <section
      id={id}
      tabIndex={id ? -1 : undefined}
      aria-labelledby={headingId}
      className={cn('flex flex-col gap-6 outline-none', !first && 'border-t border-line pt-7')}
    >
      <div className="flex flex-col gap-1">
        <h2 id={headingId} className="text-18 font-bold text-navy">
          {title}
        </h2>
        {description && <p className="text-13 leading-[1.5] text-body">{description}</p>}
      </div>
      {children}
    </section>
  );
}

/** Focuses the element named by the URL hash (e.g. /profile/edit#githubUrl from a completion tip). */
export function useFocusFromHash(): void {
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    const element = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (!element) return;
    element.scrollIntoView?.({ block: 'center' });
    element.focus({ preventScroll: true });
  }, [hash]);
}

/** Moves focus to a form control by id (used for the first invalid field). */
export function focusField(id: string | undefined): void {
  if (!id) return;
  const element = document.getElementById(id);
  element?.scrollIntoView?.({ block: 'center' });
  element?.focus({ preventScroll: true });
}
