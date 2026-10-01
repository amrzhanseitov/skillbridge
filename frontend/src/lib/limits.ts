/**
 * v0.0.2 client-side limits. They mirror the API rules in docs/api-contract.md ("Limits at a glance"), so forms can
 * validate before sending; the server stays the source of truth.
 */

// ---------- applications workflow ----------
/** Change requests per application. */
export const MAX_REVISIONS = 2;
export const DECLINE_REASON_MAX = 500;
export const LEAVE_REASON_MAX = 500;
export const END_REASON_MIN = 10;
export const END_REASON_MAX = 500;
export const CHANGE_NOTE_MIN = 10;
export const CHANGE_NOTE_MAX = 2000;
export const MOTIVATION_MAX = 2000;
/** Pending (`applied`) applications per student. */
export const PENDING_APPLICATIONS_MAX = 10;
/** Due dates within this many days are shown in the warning colour. */
export const DUE_SOON_DAYS = 3;

// ---------- messages ----------
export const MESSAGE_MAX = 2000;
/** The composer shows its character counter from this length on. */
export const MESSAGE_COUNTER_FROM = 1800;
export const REPORT_REASON_MAX = 500;
/** An open thread polls this often (only while the tab is visible). */
export const THREAD_POLL_MS = 10_000;
/** The thread list polls this often, only on /messages and only while the tab is visible. */
export const THREAD_LIST_POLL_MS = 30_000;
/** The bell (and with it the Messages nav dot) polls this often. */
export const NOTIFICATIONS_POLL_MS = 30_000;

// ---------- invitations ----------
export const INVITE_MESSAGE_MAX = 1000;
export const INVITATION_TTL_DAYS = 14;

// ---------- talent & shortlist ----------
export const TALENT_PAGE_SIZE = 12;
export const TALENT_PAGE_MAX = 24;
export const TALENT_QUERY_MAX = 100;
/** Max entries in the comma-separated `skills` filter. */
export const TALENT_SKILLS_MAX = 5;
export const SHORTLIST_MAX = 200;
export const SHORTLIST_NOTE_MAX = 2000;
export const SHORTLIST_TAGS_MAX = 8;
export const SHORTLIST_TAG_MAX_LENGTH = 24;
/** Applicants that can be compared side by side. */
export const COMPARE_MAX = 4;

// ---------- matching ----------
/** Students see match chips (and get recommendations) only from this score on; companies see every score. */
export const STUDENT_MATCH_MIN = 40;

// ---------- student visibility ----------
export const WEEKLY_HOURS_MIN = 1;
export const WEEKLY_HOURS_MAX = 60;
/** Choices of the "Hours per week" select. */
export const WEEKLY_HOURS_OPTIONS: readonly number[] = [5, 10, 15, 20, 30];
/** `availableFrom` may be at most this many days ahead. */
export const AVAILABLE_FROM_MAX_DAYS = 365;

// ---------- company brand ----------
export const TAGLINE_MAX = 140;
export const HEADQUARTERS_MAX = 80;

// ---------- certificates ----------
/** 12 characters, 0–9 and A–F, case-insensitive. */
export const CERTIFICATE_CODE_PATTERN = /^[0-9a-f]{12}$/i;
