import { z } from 'zod';
import { blankToUndefined, trimmedText } from '../../lib/schemas.js';
import { ACCEPT_MOTIVATION_MAX, INVITE_MESSAGE_MAX } from './invitation-rules.js';

/** Request validation for the invitation routes (docs/api-contract.md, "Invitations"). */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A UUID in a body or query: malformed → 400 (path ids use `parseId` → 404 instead). */
function uuid(label: string) {
  return z
    .string({ message: `${label} is required` })
    .trim()
    .regex(UUID, `${label} must be a valid id`)
    .transform((value) => value.toLowerCase());
}

function optionalQuery<T extends z.ZodType>(schema: T) {
  return z.preprocess(blankToUndefined, schema.optional());
}

export const InviteSchema = z.object({
  studentId: uuid('Student'),
  message: trimmedText(INVITE_MESSAGE_MAX, 'Message').default(''),
});

const INVITATION_STATUSES = ['pending', 'accepted', 'declined', 'cancelled', 'expired'] as const;

export const CompanyInvitationQuerySchema = z.object({
  projectId: optionalQuery(uuid('Project')),
  studentId: optionalQuery(uuid('Student')),
  status: optionalQuery(
    z.enum(INVITATION_STATUSES, { message: 'Status must be pending, accepted, declined, cancelled or expired' }),
  ),
});

export const MyInvitationsQuerySchema = z.object({
  status: z.preprocess(
    blankToUndefined,
    z.enum(['pending', 'all'], { message: 'Status must be pending or all' }).default('all'),
  ),
});

export const AcceptInvitationSchema = z.object({
  motivation: trimmedText(ACCEPT_MOTIVATION_MAX, 'Motivation').default(''),
});

export const DeclineInvitationSchema = z.object({
  reason: z
    .enum(['busy', 'not_interested', 'skills_mismatch', 'other'], {
      message: 'Reason must be busy, not_interested, skills_mismatch or other',
    })
    .optional(),
  blockCompany: z.boolean({ message: 'blockCompany must be true or false' }).default(false),
});

export type InviteInput = z.infer<typeof InviteSchema>;
export type CompanyInvitationQuery = z.infer<typeof CompanyInvitationQuerySchema>;
export type MyInvitationsQuery = z.infer<typeof MyInvitationsQuerySchema>;
export type AcceptInvitationInput = z.infer<typeof AcceptInvitationSchema>;
export type DeclineInvitationInput = z.infer<typeof DeclineInvitationSchema>;
