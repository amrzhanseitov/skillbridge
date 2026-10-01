import type { FieldIssue, ReviewInput } from '../../../api/types';

/** Limits from docs/api-contract.md (Review). */
export const REVIEW_LIMITS = {
  ratingMin: 1,
  ratingMax: 5,
  feedbackMax: 2000,
  verifiedSkillsMax: 10,
} as const;

export const RATING_WORDS: Readonly<Record<number, string>> = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Great',
  5: 'Excellent',
};

export interface ReviewFormValues {
  /** 0 = not rated yet. */
  readonly rating: number;
  readonly feedback: string;
  readonly verifiedSkills: readonly string[];
}

export type ReviewField = 'rating' | 'feedback' | 'verifiedSkills';
export type ReviewFormErrors = Partial<Record<ReviewField, string>>;

/** Ratings below this do not verify skills by default. */
export const LOW_RATING_BELOW = 3;

function defaultSkills(projectSkills: readonly string[]): readonly string[] {
  return projectSkills.slice(0, REVIEW_LIMITS.verifiedSkillsMax);
}

export function initialReviewForm(projectSkills: readonly string[]): ReviewFormValues {
  return { rating: 0, feedback: '', verifiedSkills: defaultSkills(projectSkills) };
}

/** 1–2 stars (0 = not rated yet). */
export function isLowRating(rating: number): boolean {
  return rating > 0 && rating < LOW_RATING_BELOW;
}

/**
 * Sets the rating. Dropping below 3 stars unchecks every skill (weak work should not verify skills by accident);
 * going back up restores the project skills if the company has not re-checked any in the meantime.
 */
export function rateReview(values: ReviewFormValues, rating: number, projectSkills: readonly string[]): ReviewFormValues {
  const wasLow = isLowRating(values.rating);
  const nowLow = isLowRating(rating);
  if (nowLow && !wasLow) return { ...values, rating, verifiedSkills: [] };
  if (!nowLow && wasLow && values.verifiedSkills.length === 0) {
    return { ...values, rating, verifiedSkills: defaultSkills(projectSkills) };
  }
  return { ...values, rating };
}

export function validateReview(values: ReviewFormValues): ReviewFormErrors {
  const L = REVIEW_LIMITS;
  const feedback = values.feedback.trim();
  const checks: ReadonlyArray<readonly [ReviewField, string | null]> = [
    [
      'rating',
      Number.isInteger(values.rating) && values.rating >= L.ratingMin && values.rating <= L.ratingMax
        ? null
        : 'Choose a rating from 1 to 5 stars',
    ],
    [
      'feedback',
      feedback.length === 0
        ? 'Write a short feedback for the student'
        : feedback.length > L.feedbackMax
          ? `Feedback can be up to ${L.feedbackMax.toLocaleString('en-US')} characters`
          : null,
    ],
    [
      'verifiedSkills',
      values.verifiedSkills.length > L.verifiedSkillsMax ? `You can verify up to ${L.verifiedSkillsMax} skills` : null,
    ],
  ];
  return Object.fromEntries(checks.filter(([, message]) => message !== null)) as ReviewFormErrors;
}

/** Toggles a skill while keeping the original project order. */
export function toggleSkill(
  selected: readonly string[],
  skill: string,
  order: readonly string[],
): readonly string[] {
  const next = selected.includes(skill) ? selected.filter((item) => item !== skill) : [...selected, skill];
  return order.filter((item) => next.includes(item));
}

export function toReviewInput(values: ReviewFormValues): ReviewInput {
  return { rating: values.rating, feedback: values.feedback.trim(), verifiedSkills: values.verifiedSkills };
}

export function serverReviewErrors(details: readonly FieldIssue[]): ReviewFormErrors {
  const fields: readonly ReviewField[] = ['rating', 'feedback', 'verifiedSkills'];
  return details.reduce<ReviewFormErrors>((errors, issue) => {
    const field = fields.find((name) => name === issue.field.split('.')[0]);
    return field && !errors[field] ? { ...errors, [field]: issue.message } : errors;
  }, {});
}
