import { z } from 'zod';
import { isValidIsoDate, todayIsoDate } from '../../lib/dates.js';
import { httpUrlOrEmpty, requiredText, skillList, trimmedText } from '../../lib/schemas.js';
import type { TeamSize } from '../../types/api.js';

const STIPEND_RANGE = 'Stipend must be a whole number between 1 and 100000 USD';
const DURATION_RANGE = 'Duration must be between 1 and 52 weeks';
const StipendSchema = z.number().int().min(1).max(100_000);

/** A calendar date after today (`todayIsoDate()`, the same "today" as the apply rules). */
const FutureDeadlineSchema = z
  .string({ message: 'Deadline is required' })
  .refine(isValidIsoDate, 'Deadline must be a valid date (YYYY-MM-DD)')
  .refine((deadline) => deadline > todayIsoDate(), 'Deadline must be after today');

export const CreateProjectSchema = z
  .object({
    title: requiredText(5, 140, 'Title'),
    category: trimmedText(60, 'Category').default(''),
    description: requiredText(20, 5000, 'Description'),
    skills: skillList(1, 10),
    deliverables: z
      .array(requiredText(1, 200, 'Deliverable'), { message: 'Deliverables must be a list' })
      .min(1, 'Add at least one deliverable')
      .max(10, 'Add at most 10 deliverables'),
    durationWeeks: z
      .number({ message: 'Duration must be a number of weeks' })
      .int('Duration must be a whole number of weeks')
      .min(1, DURATION_RANGE)
      .max(52, DURATION_RANGE),
    deadline: FutureDeadlineSchema,
    workFormat: z.enum(['remote', 'onsite', 'hybrid'], { message: 'Work format must be remote, onsite or hybrid' }),
    location: trimmedText(80, 'Location').default(''),
    isPaid: z.boolean({ message: 'Specify whether the project is paid' }),
    /** Only meaningful for paid projects; any value is ignored (stored as null) otherwise. */
    stipendUsd: z.unknown().optional(),
  })
  .superRefine((project, ctx) => {
    if (project.isPaid && !StipendSchema.safeParse(project.stipendUsd).success) {
      ctx.addIssue({ code: 'custom', path: ['stipendUsd'], message: STIPEND_RANGE });
    }
  })
  .transform((project) => ({ ...project, stipendUsd: project.isPaid ? Number(project.stipendUsd) : null }));

/**
 * PATCH /api/company/projects/:id (v0.0.2): a new status and/or a later deadline. `declinePending` (decline every
 * `applied` application, "position filled") only goes together with closing the listing.
 */
export const UpdateProjectSchema = z
  .object({
    status: z.enum(['open', 'closed'], { message: 'Status must be open or closed' }).optional(),
    deadline: FutureDeadlineSchema.optional(),
    declinePending: z.boolean({ message: 'declinePending must be true or false' }).optional(),
  })
  .superRefine((input, ctx) => {
    if (input.status === undefined && input.deadline === undefined) {
      ctx.addIssue({ code: 'custom', path: [], message: 'Send a new status or a new deadline' });
    }
    if (input.declinePending === true && input.status !== 'closed') {
      ctx.addIssue({
        code: 'custom',
        path: ['declinePending'],
        message: 'Pending applicants can only be declined when the listing is closed',
      });
    }
  });

/** '' = not set. */
export const TEAM_SIZES = ['', '1-10', '11-50', '51-200', '201-1000', '1000+'] as const satisfies readonly TeamSize[];

/** PATCH /api/company/profile: omitted fields keep their value; '' clears the optional text and the team size. */
export const UpdateCompanySchema = z.object({
  name: requiredText(1, 120, 'Company name').optional(),
  industry: trimmedText(80, 'Industry').optional(),
  description: trimmedText(2000, 'Description').optional(),
  website: httpUrlOrEmpty(300).optional(),
  tagline: trimmedText(140, 'Tagline').optional(),
  headquarters: trimmedText(80, 'Headquarters').optional(),
  teamSize: z
    .enum(TEAM_SIZES, { message: 'Team size must be one of 1-10, 11-50, 51-200, 201-1000 or 1000+' })
    .optional(),
});

export type CreateProjectInput = z.infer<typeof CreateProjectSchema>;
export type UpdateCompanyInput = z.infer<typeof UpdateCompanySchema>;
export type UpdateProjectInput = z.infer<typeof UpdateProjectSchema>;
