import { Star } from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';
import { cn } from '../../../lib/cn';
import { RATING_WORDS, REVIEW_LIMITS } from './reviewForm';

const STARS = Array.from({ length: REVIEW_LIMITS.ratingMax }, (_, index) => index + 1);

interface StarRatingProps {
  /** 0 = nothing selected. */
  readonly value: number;
  readonly onChange: (value: number) => void;
  readonly labelledBy: string;
  readonly describedBy?: string;
  readonly invalid?: boolean;
}

/**
 * 1–5 star picker: each star is a button ("Rate 4 out of 5"), Tab/Enter/Space work natively and
 * ←/→ change the rating while a star has focus.
 */
export function StarRating({ value, onChange, labelledBy, describedBy, invalid }: StarRatingProps) {
  const [hovered, setHovered] = useState(0);
  const shown = hovered || value;

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, star: number) => {
    const delta = event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    const next = Math.min(REVIEW_LIMITS.ratingMax, Math.max(REVIEW_LIMITS.ratingMin, (value || star) + delta));
    onChange(next);
    const sibling = event.currentTarget.parentElement?.querySelectorAll('button')[next - 1];
    sibling?.focus();
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div
        role="group"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        className="flex items-center gap-0.5"
        onMouseLeave={() => setHovered(0)}
      >
        {STARS.map((star) => (
          <button
            key={star}
            type="button"
            aria-label={`Rate ${star} out of 5`}
            aria-pressed={value === star}
            onClick={() => onChange(star)}
            onMouseEnter={() => setHovered(star)}
            onKeyDown={(event) => handleKeyDown(event, star)}
            className="rounded-md p-1 transition-transform hover:scale-110"
          >
            <Star
              aria-hidden
              strokeWidth={2}
              nonScalingStroke
              className={cn(
                'size-7 transition-colors',
                star <= shown
                  ? 'fill-warning text-warning'
                  : invalid
                    ? 'fill-transparent text-danger/60'
                    : 'fill-transparent text-muted/60',
              )}
            />
          </button>
        ))}
      </div>
      <span aria-live="polite" className={cn('text-14 font-medium', value ? 'text-navy' : 'text-muted')}>
        {value ? `${value}.0 / 5.0 · ${RATING_WORDS[value] ?? ''}` : 'Select a rating'}
      </span>
    </div>
  );
}
