import { isHttpUrl } from '../../lib/url';
/** Client-side limits for POST /api/applications/:id/submission (see docs/api-contract.md). */
export const LINK_URL_MAX = 500;
export const NOTES_MAX = 2000;

export interface SubmissionValues {
  readonly linkUrl: string;
  readonly notes: string;
}

export interface SubmissionErrors {
  readonly linkUrl?: string;
  readonly notes?: string;
}

export function validateLinkUrl(value: string): string | undefined {
  const link = value.trim();
  if (!link) return 'Add a link to your work.';
  if (link.length > LINK_URL_MAX) return `Keep the link under ${LINK_URL_MAX} characters.`;
  if (!isHttpUrl(link)) return 'Enter a full link starting with https://, e.g. https://github.com/you/project.';
  return undefined;
}

export function validateNotes(value: string): string | undefined {
  return value.trim().length > NOTES_MAX ? `Notes can be up to ${NOTES_MAX} characters.` : undefined;
}

export function validateSubmission(values: SubmissionValues): SubmissionErrors {
  const linkUrl = validateLinkUrl(values.linkUrl);
  const notes = validateNotes(values.notes);
  return { ...(linkUrl ? { linkUrl } : {}), ...(notes ? { notes } : {}) };
}

export function hasErrors(errors: SubmissionErrors): boolean {
  return Boolean(errors.linkUrl || errors.notes);
}
