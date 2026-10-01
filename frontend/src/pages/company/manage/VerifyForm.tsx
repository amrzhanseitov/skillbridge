import { useId, useState, type FormEvent } from 'react';
import type { CompanyApplicant, ReviewInput } from '../../../api/types';
import { Field, TextArea } from '../../../components/ui/FormControls';
import { focusField, focusFieldById } from '../shared/focusField';
import { useServerFieldErrors } from '../shared/useServerFieldErrors';
import {
  initialReviewForm,
  isLowRating,
  rateReview,
  REVIEW_LIMITS,
  serverReviewErrors,
  toReviewInput,
  validateReview,
  type ReviewFormValues,
} from './reviewForm';
import { SkillChecklist } from './SkillChecklist';
import { StarRating } from './StarRating';
import { SubmissionSummary } from './SubmissionSummary';

const LOW_RATING_HINT = 'Ratings under 3 stars don’t verify skills. Check a skill only if the work clearly showed it.';

interface RatingFieldProps {
  readonly id: string;
  readonly value: number;
  readonly error?: string;
  readonly onChange: (rating: number) => void;
}

function RatingField({ id, value, error, onChange }: RatingFieldProps) {
  return (
    <div className="flex flex-col gap-2">
      <span id={id} className="text-14 font-semibold text-navy">
        Rating
      </span>
      <StarRating
        value={value}
        onChange={onChange}
        labelledBy={id}
        describedBy={error ? `${id}-error` : undefined}
        invalid={Boolean(error)}
      />
      {error && (
        <p id={`${id}-error`} role="alert" className="text-12 font-medium text-danger-ink">
          {error}
        </p>
      )}
    </div>
  );
}

interface FeedbackFieldProps {
  readonly id: string;
  readonly value: string;
  readonly studentName: string;
  readonly error?: string;
  readonly onChange: (feedback: string) => void;
}

function FeedbackField({ id, value, studentName, error, onChange }: FeedbackFieldProps) {
  const max = REVIEW_LIMITS.feedbackMax.toLocaleString('en-US');
  return (
    <Field
      label="Feedback"
      htmlFor={id}
      error={error}
      className="gap-2!"
      aside={<span className="text-12 text-muted tabular-nums">{`${value.length.toLocaleString('en-US')} / ${max}`}</span>}
    >
      <TextArea
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={`What did ${studentName.split(' ')[0] ?? 'the student'} do well? What could be improved?`}
        maxLength={REVIEW_LIMITS.feedbackMax}
        rows={4}
        invalid={Boolean(error)}
      />
    </Field>
  );
}

interface SkillsFieldProps {
  readonly id: string;
  readonly skills: readonly string[];
  readonly selected: readonly string[];
  readonly error?: string;
  readonly lowRating: boolean;
  readonly onChange: (selected: readonly string[]) => void;
}

function SkillsField({ id, skills, selected, error, lowRating, onChange }: SkillsFieldProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-1">
        <span id={id} className="text-14 font-semibold text-navy">
          Verified skills
        </span>
        <span className="text-13 text-muted">Checked skills are added to the student’s Skill Passport.</span>
      </div>
      <SkillChecklist
        skills={skills}
        selected={selected}
        onChange={onChange}
        labelledBy={id}
        error={error}
        note={lowRating ? LOW_RATING_HINT : undefined}
      />
    </div>
  );
}

interface VerifyFormProps {
  readonly id: string;
  readonly applicant: CompanyApplicant;
  readonly serverError: unknown;
  readonly onSubmit: (input: ReviewInput) => void;
}

/** Rating, feedback and the verified skills of a submitted application. */
export function VerifyForm({ id, applicant, serverError, onSubmit }: VerifyFormProps) {
  const ids = { rating: useId(), skills: useId(), feedback: useId() };
  const projectSkills = applicant.project.skills;
  const [values, setValues] = useState<ReviewFormValues>(() => initialReviewForm(projectSkills));
  const [submitted, setSubmitted] = useState(false);
  const server = useServerFieldErrors(serverError, serverReviewErrors);
  const errors = { ...server.errors, ...(submitted ? validateReview(values) : {}) };

  const update = <K extends keyof ReviewFormValues>(field: K, value: ReviewFormValues[K]) => {
    setValues((current) => ({ ...current, [field]: value }));
    server.markEdited(field);
  };
  const rate = (rating: number) => {
    setValues((current) => rateReview(current, rating, projectSkills));
    server.markEdited('rating');
    server.markEdited('verifiedSkills');
  };
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    const validation = validateReview(values);
    if (validation.rating) focusField(document.querySelector<HTMLButtonElement>(`[aria-labelledby="${ids.rating}"] button`));
    else if (validation.feedback) focusFieldById(ids.feedback);
    else if (!validation.verifiedSkills) onSubmit(toReviewInput(values));
  };

  return (
    <form id={id} noValidate onSubmit={handleSubmit} className="flex flex-col gap-6">
      <SubmissionSummary submission={applicant.submission} />
      <RatingField id={ids.rating} value={values.rating} error={errors.rating} onChange={rate} />
      <FeedbackField
        id={ids.feedback}
        value={values.feedback}
        studentName={applicant.student.fullName}
        error={errors.feedback}
        onChange={(feedback) => update('feedback', feedback)}
      />
      <SkillsField
        id={ids.skills}
        skills={projectSkills}
        selected={values.verifiedSkills}
        error={errors.verifiedSkills}
        lowRating={isLowRating(values.rating)}
        onChange={(selected) => update('verifiedSkills', selected)}
      />
    </form>
  );
}
