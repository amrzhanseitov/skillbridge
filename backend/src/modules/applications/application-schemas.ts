import { z } from 'zod';
import { blankToUndefined, httpUrl, requiredText, skillList, trimmedText } from '../../lib/schemas.js';
import { roundTo } from '../../lib/text.js';

const RATING_RANGE = 'Rating must be between 1 and 5';

export const ApplySchema = z.object({
  motivation: trimmedText(2000, 'Motivation').default(''),
});

export const SubmissionSchema = z.object({
  linkUrl: httpUrl(500),
  notes: trimmedText(2000, 'Notes').default(''),
});

export const ReviewSchema = z.object({
  rating: z
    .number({ message: 'Rating must be a number between 1 and 5' })
    .min(1, RATING_RANGE)
    .max(5, RATING_RANGE)
    .transform((rating) => roundTo(rating, 1)),
  feedback: requiredText(1, 2000, 'Feedback'),
  /** Omitted → the project's skills are verified. */
  verifiedSkills: skillList(0, 10, 'Verified skills').optional(),
});

/** Optional: an empty body declines without feedback. */
export const DeclineSchema = z.object({
  reason: trimmedText(500, 'Reason').default(''),
});

export const RequestChangesSchema = z.object({
  note: requiredText(10, 2000, 'Note'),
});

export const EndEngagementSchema = z.object({
  reason: requiredText(10, 500, 'Reason'),
});

export const LeaveProjectSchema = z.object({
  reason: trimmedText(500, 'Reason').default(''),
});

export const MyApplicationsQuerySchema = z.object({
  tab: z.preprocess(
    blankToUndefined,
    z
      .enum(['all', 'active', 'submitted', 'completed'], { message: 'Tab must be all, active, submitted or completed' })
      .default('all'),
  ),
});

export type ApplyInput = z.infer<typeof ApplySchema>;
export type SubmissionInput = z.infer<typeof SubmissionSchema>;
export type ReviewInput = z.infer<typeof ReviewSchema>;
export type DeclineInput = z.infer<typeof DeclineSchema>;
export type RequestChangesInput = z.infer<typeof RequestChangesSchema>;
export type EndEngagementInput = z.infer<typeof EndEngagementSchema>;
export type LeaveProjectInput = z.infer<typeof LeaveProjectSchema>;
