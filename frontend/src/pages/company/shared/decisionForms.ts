import type { ChoiceOption } from '../../../components/ui/ChoiceChips';
import {
  CHANGE_NOTE_MAX,
  CHANGE_NOTE_MIN,
  DECLINE_REASON_MAX,
  END_REASON_MAX,
  END_REASON_MIN,
  MAX_REVISIONS,
} from '../../../lib/limits';

/** Client-side rules of the company workflow dialogs (decline, end engagement, request changes). */

export type DeclineReasonKey = 'skills' | 'filled' | 'portfolio';

export const DECLINE_REASON_OPTIONS: readonly ChoiceOption<DeclineReasonKey>[] = [
  { value: 'skills', label: "Skills don't match yet" },
  { value: 'filled', label: 'Position filled' },
  { value: 'portfolio', label: 'Missing portfolio' },
];

export function declineReasonLabel(key: DeclineReasonKey | null): string | null {
  return DECLINE_REASON_OPTIONS.find((option) => option.value === key)?.label ?? null;
}

/** "Missing portfolio. Please share a Figma file next time." — '' when neither a chip nor a note is given. */
export function composeDeclineReason(chip: string | null, note: string): string {
  return [chip, note.trim()].filter((part): part is string => Boolean(part)).join('. ');
}

const tooLong = (max: number) => `Keep the reason under ${max.toLocaleString('en-US')} characters`;

export function validateDeclineReason(reason: string): string | undefined {
  return reason.length > DECLINE_REASON_MAX ? tooLong(DECLINE_REASON_MAX) : undefined;
}

export function validateEndReason(reason: string): string | undefined {
  const trimmed = reason.trim();
  if (trimmed.length < END_REASON_MIN) return `Tell the student why the engagement ends (at least ${END_REASON_MIN} characters)`;
  return trimmed.length > END_REASON_MAX ? tooLong(END_REASON_MAX) : undefined;
}

export function validateChangeNote(note: string): string | undefined {
  const trimmed = note.trim();
  if (trimmed.length < CHANGE_NOTE_MIN) return `Describe what should be improved (at least ${CHANGE_NOTE_MIN} characters)`;
  return trimmed.length > CHANGE_NOTE_MAX
    ? `Keep the note under ${CHANGE_NOTE_MAX.toLocaleString('en-US')} characters`
    : undefined;
}

export function revisionsLeft(revisionCount: number): number {
  return Math.max(0, MAX_REVISIONS - revisionCount);
}

/** "1 of 2 revisions left" before sending a change request. */
export function revisionsLeftLabel(revisionCount: number): string {
  const left = revisionsLeft(revisionCount);
  return left === 0 ? 'No revisions left' : `${left} of ${MAX_REVISIONS} revisions left`;
}
