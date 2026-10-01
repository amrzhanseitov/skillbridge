import { useId, useLayoutEffect, useRef, useState } from 'react';
import { cn } from '../../lib/cn';
import { PlainTextContent } from './PlainText';

interface ClampedTextProps {
  /** User-written text; rendered through PlainText rules (http(s) links only, bidi overrides stripped). */
  readonly text: string;
  readonly className?: string;
}

/** Paragraph clamped to 2 lines with a "Show more" toggle that only appears when the text overflows. */
export function ClampedText({ text, className }: ClampedTextProps) {
  const id = useId();
  const ref = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || expanded) return;
    const measure = () => setOverflowing(element.scrollHeight > element.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [text, expanded]);

  return (
    <div className="flex flex-col items-start gap-1">
      <p
        id={id}
        ref={ref}
        className={cn('text-14 leading-[1.6] break-words whitespace-pre-line text-body', !expanded && 'line-clamp-2', className)}
      >
        <PlainTextContent text={text} />
      </p>
      {(overflowing || expanded) && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded((value) => !value)}
          className="rounded text-13 font-semibold text-navy hover:underline"
        >
          {expanded ? 'Show less' : 'Show more'}
        </button>
      )}
    </div>
  );
}
