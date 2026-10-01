import { z } from 'zod';
import { blankToUndefined } from '../../lib/schemas.js';

const DEFAULT_PAGE_SIZE = 12;
const MAX_PAGE_SIZE = 50;
const DEFAULT_RECOMMENDATIONS = 6;
const MAX_RECOMMENDATIONS = 12;

function optionalParam<T extends z.ZodType>(schema: T) {
  return z.preprocess(blankToUndefined, schema.optional());
}

/** Query string of GET /api/projects. Blank values are treated as "not set". */
export const ProjectListQuerySchema = z.object({
  q: optionalParam(z.string().trim().max(100, 'Search text must be at most 100 characters')),
  skill: optionalParam(z.string().trim().max(100, 'Skill must be at most 100 characters')),
  duration: optionalParam(z.enum(['short', 'medium', 'long'], { message: 'Duration must be short, medium or long' })),
  paid: optionalParam(z.enum(['paid', 'unpaid'], { message: 'Paid must be "paid" or "unpaid"' })),
  format: optionalParam(z.enum(['remote', 'onsite', 'hybrid'], { message: 'Format must be remote, onsite or hybrid' })),
  /** v0.0.2: `newest` (default) or `deadline`; the cut `match` is a 400 like any other value. */
  sort: optionalParam(z.enum(['newest', 'deadline'], { message: 'Sort must be newest or deadline' })),
  page: z.preprocess(
    blankToUndefined,
    z.coerce.number().int('Page must be a whole number').min(1, 'Page must be at least 1').default(1),
  ),
  limit: z.preprocess(
    blankToUndefined,
    z.coerce
      .number()
      .int('Limit must be a whole number')
      .min(1, 'Limit must be at least 1')
      .max(MAX_PAGE_SIZE, `Limit must be at most ${MAX_PAGE_SIZE}`)
      .default(DEFAULT_PAGE_SIZE),
  ),
});

export type ProjectListQuery = z.infer<typeof ProjectListQuerySchema>;

/** Query string of GET /api/projects/recommended. */
export const RecommendedQuerySchema = z.object({
  limit: z.preprocess(
    blankToUndefined,
    z.coerce
      .number({ message: 'Limit must be a number' })
      .int('Limit must be a whole number')
      .min(1, 'Limit must be at least 1')
      .max(MAX_RECOMMENDATIONS, `Limit must be at most ${MAX_RECOMMENDATIONS}`)
      .default(DEFAULT_RECOMMENDATIONS),
  ),
});
