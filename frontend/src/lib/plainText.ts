/**
 * Plain-text rendering rules for everything users write (messages, invitation messages, reasons, notes, motivations):
 * no HTML, bidi override characters removed, and only http(s) URLs become links. Pure, so it is unit-tested apart
 * from the `PlainText` component.
 */

export type PlainTextToken =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'link'; readonly text: string; readonly href: string };

/** Bidi embeddings/overrides (U+202A–U+202E) and isolates (U+2066–U+2069), used to disguise file names and links. */
const BIDI_CONTROLS = /[‪-‮⁦-⁩]/g;
/** Link candidates: an http(s) scheme at a word boundary, up to the next whitespace or quote/angle bracket. */
const URL_CANDIDATE = /\bhttps?:\/\/[^\s<>"'`]+/gi;
const TRAILING_PUNCTUATION = /[.,;:!?'"]$/;

export function stripBidiControls(text: string): string {
  return text.replace(BIDI_CONTROLS, '');
}

function count(text: string, char: string): number {
  return text.split(char).length - 1;
}

/** Drops trailing punctuation and closing brackets that have no opening partner inside the URL. */
function trimCandidate(candidate: string): string {
  let result = candidate;
  for (;;) {
    if (TRAILING_PUNCTUATION.test(result)) {
      result = result.slice(0, -1);
    } else if (result.endsWith(')') && count(result, '(') < count(result, ')')) {
      result = result.slice(0, -1);
    } else if (result.endsWith(']') && count(result, '[') < count(result, ']')) {
      result = result.slice(0, -1);
    } else {
      return result;
    }
  }
}

/** The normalised href for a safe http(s) link, or null (other schemes, no host, embedded credentials). */
function safeHref(candidate: string): string | null {
  try {
    const url = new URL(candidate);
    const httpScheme = url.protocol === 'http:' || url.protocol === 'https:';
    if (!httpScheme || !url.hostname || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

function pushText(tokens: PlainTextToken[], text: string): void {
  if (!text) return;
  const last = tokens[tokens.length - 1];
  if (last?.kind === 'text') tokens[tokens.length - 1] = { kind: 'text', text: last.text + text };
  else tokens.push({ kind: 'text', text });
}

/** Splits user text into text and link tokens (adjacent text is merged; empty input gives []). */
export function tokenizePlainText(raw: string): readonly PlainTextToken[] {
  const text = stripBidiControls(raw);
  const tokens: PlainTextToken[] = [];
  let cursor = 0;
  for (const match of text.matchAll(URL_CANDIDATE)) {
    const start = match.index;
    const candidate = trimCandidate(match[0]);
    const href = safeHref(candidate);
    if (!href) continue;
    pushText(tokens, text.slice(cursor, start));
    tokens.push({ kind: 'link', text: candidate, href });
    cursor = start + candidate.length;
  }
  pushText(tokens, text.slice(cursor));
  return tokens;
}
