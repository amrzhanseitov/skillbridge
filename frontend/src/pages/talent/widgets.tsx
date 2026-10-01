/**
 * Cross-track widgets owned by T1 (Talent & shortlist). Other tracks place them (ApplicantCard, passport/profile for
 * company viewers); they render nothing for anyone but company users.
 */
import { Bookmark, BookmarkCheck, StickyNote } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '../../components/ui/Button';
import { PlainText } from '../../components/ui/PlainText';
import { cn } from '../../lib/cn';
import { useIsCompanyViewer, useShortlistMark, useShortlistMarks, useToggleShortlist } from './useShortlist';

export interface ShortlistToggleProps {
  readonly studentId: string;
  /** For the accessible name: "Add Alex Mercer to shortlist" / "Remove … from shortlist". */
  readonly studentName: string;
  /** `icon`: bookmark icon button (cards); `button`: outline button with a label (passport, profile). */
  readonly variant?: 'icon' | 'button';
  readonly className?: string;
}

const ICON_BUTTON =
  'inline-flex size-9 shrink-0 items-center justify-center rounded-lg border transition-colors disabled:cursor-not-allowed disabled:opacity-50';

/**
 * Bookmark toggle for the company's shortlist. Renders only for company viewers; optimistic via `qk.shortlistMarks`
 * (rollback on error); invalidates only `INVALIDATE.shortlist`.
 */
export function ShortlistToggle({ studentId, studentName, variant = 'icon', className }: ShortlistToggleProps): ReactNode {
  const isCompany = useIsCompanyViewer();
  const marks = useShortlistMarks();
  const toggle = useToggleShortlist(studentId, studentName);
  if (!isCompany) return null;

  const saved = Boolean(marks.data?.some((mark) => mark.studentId === studentId));
  const label = saved ? `Remove ${studentName} from shortlist` : `Add ${studentName} to shortlist`;
  const Icon = saved ? BookmarkCheck : Bookmark;
  const onClick = () => toggle.mutate(!saved);

  if (variant === 'button') {
    return (
      <Button
        variant={saved ? 'secondary' : 'outline'}
        size="md"
        aria-pressed={saved}
        aria-label={label}
        disabled={marks.isPending}
        onClick={onClick}
        icon={<Icon size={16} nonScalingStroke aria-hidden className={cn(saved && 'fill-navy/15 text-navy')} />}
        className={className}
      >
        {saved ? 'Shortlisted' : 'Shortlist'}
      </Button>
    );
  }
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={label}
      title={saved ? 'Shortlisted' : 'Add to shortlist'}
      disabled={marks.isPending}
      onClick={onClick}
      className={cn(
        ICON_BUTTON,
        saved ? 'border-navy bg-navy text-white hover:bg-navy-hover' : 'border-line bg-white text-body hover:bg-subtle hover:text-navy',
        className,
      )}
    >
      <Icon size={18} nonScalingStroke aria-hidden />
    </button>
  );
}

export interface ShortlistNotePreviewProps {
  readonly studentId: string;
  readonly className?: string;
}

/** "Your note" block with the company's private note and tags for this student, or nothing when there is none. */
export function ShortlistNotePreview({ studentId, className }: ShortlistNotePreviewProps): ReactNode {
  const isCompany = useIsCompanyViewer();
  const mark = useShortlistMark(studentId);
  if (!isCompany || !mark || (mark.note === '' && mark.tags.length === 0)) return null;
  return (
    <section aria-label="Your note" className={cn('flex flex-col gap-2 rounded-lg bg-subtle px-3.5 py-3', className)}>
      <h4 className="flex items-center gap-1.5 text-12 font-semibold text-navy">
        <StickyNote size={13} nonScalingStroke aria-hidden />
        Your note
        <span className="font-normal text-muted">· only your company sees this</span>
      </h4>
      {mark.note && <PlainText as="p" text={mark.note} className="line-clamp-3 text-13 leading-[1.5] text-body" />}
      {mark.tags.length > 0 && (
        <ul aria-label="Tags" className="flex flex-wrap gap-1.5">
          {mark.tags.map((tag) => (
            <li key={tag} className="rounded-full bg-white px-2.5 py-0.5 text-11 font-semibold text-tag-ink ring-1 ring-line">
              #{tag}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
