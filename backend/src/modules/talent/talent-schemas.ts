import { z } from 'zod';
import { blankToUndefined, trimmedText } from '../../lib/schemas.js';
import { hasCaseInsensitiveDuplicates, uniqueCaseInsensitive } from '../../lib/text.js';

/** Request validation for Talent search and the shortlist (docs/api-contract.md, "Talent and shortlist"). */

export const TALENT_DEFAULT_LIMIT = 12;
export const TALENT_MAX_LIMIT = 24;
const QUERY_MAX = 100;
const UNIVERSITY_MAX = 160;
const SKILLS_MAX = 5;
const SKILL_MAX = 40;
export const NOTE_MAX = 2000;
const TAGS_MAX = 8;
const TAG_MAX = 24;
/** Same shape `parseId` accepts for path ids. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function optionalParam<T extends z.ZodType>(schema: T) {
  return z.preprocess(blankToUndefined, schema.optional());
}

/** Query booleans are sent as `true` / `false`; anything else is a 400. */
const queryBoolean = z
  .enum(['true', 'false'], { message: 'Use true or false' })
  .transform((value) => value === 'true');

/** "React, Figma" → ['React', 'Figma']: trimmed, blanks dropped, case-insensitive duplicates merged. */
const skillsParam = z
  .string()
  .transform((value) =>
    uniqueCaseInsensitive(
      value
        .split(',')
        .map((skill) => skill.trim().replace(/\s+/g, ' '))
        .filter(Boolean),
    ),
  )
  .pipe(
    z
      .array(z.string().max(SKILL_MAX, `Skill names must be at most ${SKILL_MAX} characters`))
      .max(SKILLS_MAX, `Filter by at most ${SKILLS_MAX} skills`),
  );

export const TalentQuerySchema = z.object({
  q: optionalParam(trimmedText(QUERY_MAX, 'Search text')),
  skills: optionalParam(skillsParam),
  verifiedOnly: optionalParam(queryBoolean),
  minRating: optionalParam(
    z.coerce.number({ message: 'Minimum rating must be a number' }).min(1, 'Minimum rating must be 1–5').max(5, 'Minimum rating must be 1–5'),
  ),
  university: optionalParam(trimmedText(UNIVERSITY_MAX, 'University')),
  availableNow: optionalParam(queryBoolean),
  forProject: optionalParam(z.string().regex(UUID, 'forProject must be a project id').transform((id) => id.toLowerCase())),
  sort: optionalParam(z.enum(['match', 'rating', 'verified', 'newest'], { message: 'Sort must be match, rating, verified or newest' })),
  page: z.preprocess(blankToUndefined, z.coerce.number().int('Page must be a whole number').min(1, 'Page must be at least 1').default(1)),
  limit: z.preprocess(
    blankToUndefined,
    z.coerce
      .number()
      .int('Limit must be a whole number')
      .min(1, 'Limit must be at least 1')
      .max(TALENT_MAX_LIMIT, `Limit must be at most ${TALENT_MAX_LIMIT}`)
      .default(TALENT_DEFAULT_LIMIT),
  ),
});

export type TalentSearchQuery = z.infer<typeof TalentQuerySchema>;

const tag = z
  .string({ message: 'Tags must be text' })
  .trim()
  .min(1, 'Tags cannot be empty')
  .max(TAG_MAX, `Tags must be at most ${TAG_MAX} characters`);

/** PUT /api/company/shortlist/:studentId. Omitted fields keep their current value. */
export const ShortlistInputSchema = z.object({
  note: z.string({ message: 'The note must be text' }).trim().max(NOTE_MAX, `The note must be at most ${NOTE_MAX} characters`).optional(),
  tags: z
    .array(tag, { message: 'Tags must be a list' })
    .max(TAGS_MAX, `Add at most ${TAGS_MAX} tags`)
    .refine((tags) => !hasCaseInsensitiveDuplicates(tags), 'Tags must be unique')
    .optional(),
});

export type ShortlistChanges = z.infer<typeof ShortlistInputSchema>;

export const ShortlistQuerySchema = z.object({
  tag: optionalParam(trimmedText(TAG_MAX, 'Tag')),
  q: optionalParam(trimmedText(QUERY_MAX, 'Search text')),
});

export type ShortlistFilter = z.infer<typeof ShortlistQuerySchema>;
