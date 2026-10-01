import { describe, expect, it } from 'vitest';
import { suggestedDeadline } from './DeadlineModal';
import {
  composeDeclineReason,
  DECLINE_REASON_OPTIONS,
  revisionsLeftLabel,
  validateChangeNote,
  validateDeclineReason,
  validateEndReason,
} from './decisionForms';

describe('decline reasons', () => {
  it('offers the three quick reasons', () => {
    expect(DECLINE_REASON_OPTIONS.map((option) => option.label)).toEqual([
      "Skills don't match yet",
      'Position filled',
      'Missing portfolio',
    ]);
  });

  it('joins the chip and the note into one trimmed reason (empty when neither is given)', () => {
    expect(composeDeclineReason(null, '   ')).toBe('');
    expect(composeDeclineReason('Position filled', '')).toBe('Position filled');
    expect(composeDeclineReason(null, '  We went with a senior designer.  ')).toBe('We went with a senior designer.');
    expect(composeDeclineReason('Missing portfolio', 'Please share a Figma file next time.')).toBe(
      'Missing portfolio. Please share a Figma file next time.',
    );
  });

  it('allows at most 500 characters', () => {
    expect(validateDeclineReason('x'.repeat(500))).toBeUndefined();
    expect(validateDeclineReason('x'.repeat(501))).toBe('Keep the reason under 500 characters');
  });
});

describe('end engagement reason', () => {
  it('requires 10–500 characters', () => {
    expect(validateEndReason('   ')).toBe('Tell the student why the engagement ends (at least 10 characters)');
    expect(validateEndReason('Too short')).toBe('Tell the student why the engagement ends (at least 10 characters)');
    expect(validateEndReason(' Budget was cut this quarter. ')).toBeUndefined();
    expect(validateEndReason('x'.repeat(501))).toBe('Keep the reason under 500 characters');
  });
});

describe('change requests', () => {
  it('requires a note of 10–2000 characters', () => {
    expect(validateChangeNote('Fix it')).toBe('Describe what should be improved (at least 10 characters)');
    expect(validateChangeNote('Please add the usability report.')).toBeUndefined();
    expect(validateChangeNote('x'.repeat(2001))).toBe('Keep the note under 2,000 characters');
  });

  it('counts the revision rounds left', () => {
    expect(revisionsLeftLabel(0)).toBe('2 of 2 revisions left');
    expect(revisionsLeftLabel(1)).toBe('1 of 2 revisions left');
    expect(revisionsLeftLabel(2)).toBe('No revisions left');
    expect(revisionsLeftLabel(5)).toBe('No revisions left');
  });
});

describe('suggestedDeadline', () => {
  it('starts two weeks after the current deadline, or after today once it passed', () => {
    expect(suggestedDeadline('2026-10-15', '2026-09-26')).toBe('2026-10-29');
    expect(suggestedDeadline('2026-09-20', '2026-09-26')).toBe('2026-10-10');
    expect(suggestedDeadline('2026-09-26', '2026-09-26')).toBe('2026-10-10');
  });
});
