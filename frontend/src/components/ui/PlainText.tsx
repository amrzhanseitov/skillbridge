import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { tokenizePlainText } from '../../lib/plainText';

/** Rendered on every link built from user text (target=_blank + no referrer, no SEO credit, user-generated). */
export const USER_LINK_REL = 'noopener noreferrer nofollow ugc';

const LINK_CLASS = 'font-medium text-info-ink underline underline-offset-2 break-all hover:text-navy';

/**
 * The text and links of a user-written string, without a wrapper element (for use inside an existing <p>).
 * Never renders HTML: only http(s) URLs become links (href built with `new URL`), bidi overrides are stripped.
 */
export function PlainTextContent({ text, linkClassName }: { readonly text: string; readonly linkClassName?: string }) {
  const nodes: ReactNode[] = tokenizePlainText(text).map((token, index) =>
    token.kind === 'link' ? (
      <a key={index} href={token.href} target="_blank" rel={USER_LINK_REL} className={cn(LINK_CLASS, linkClassName)}>
        {token.text}
      </a>
    ) : (
      token.text
    ),
  );
  return <>{nodes}</>;
}

interface PlainTextProps {
  readonly text: string;
  /** Wrapper element; `p` for paragraphs, `span` inline (default), `div` for blocks such as chat bubbles. */
  readonly as?: 'p' | 'span' | 'div';
  /** Added to the defaults (`whitespace-pre-line break-words`: keeps the author's line breaks, wraps long words). */
  readonly className?: string;
  readonly linkClassName?: string;
  readonly id?: string;
}

/**
 * Renders anything a user wrote: messages, invitation messages, decline/end/leave reasons, change requests,
 * shortlist notes, motivations and feedback (decisions.md, "Messages & notifications").
 */
export function PlainText({ text, as: Element = 'span', className, linkClassName, id }: PlainTextProps) {
  return (
    <Element id={id} className={cn('whitespace-pre-line break-words', className)}>
      <PlainTextContent text={text} linkClassName={linkClassName} />
    </Element>
  );
}
