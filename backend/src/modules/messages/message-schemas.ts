import { z } from 'zod';
import { blankToUndefined, requiredText, trimmedText } from '../../lib/schemas.js';

export const MESSAGE_BODY_MAX = 2000;
export const REPORT_REASON_MAX = 500;

/** POST /api/applications/:id/messages: plain text, 1–2000 characters after trimming. */
export const SendMessageSchema = z.object({
  body: requiredText(1, MESSAGE_BODY_MAX, 'Message'),
});

/** POST /api/messages/:id/report: an optional reason, 0–500 characters. */
export const ReportMessageSchema = z.object({
  reason: trimmedText(REPORT_REASON_MAX, 'Reason').default(''),
});

/** GET /api/applications/:id/messages?after=<ISO timestamp>: only messages newer than `after` (for polling). */
export const ThreadQuerySchema = z.object({
  after: z.preprocess(
    blankToUndefined,
    z.iso.datetime({ offset: true, message: 'after must be an ISO timestamp' }).optional(),
  ),
});

export type SendMessageInput = z.infer<typeof SendMessageSchema>;
export type ReportMessageInput = z.infer<typeof ReportMessageSchema>;
export type ThreadQuery = z.infer<typeof ThreadQuerySchema>;
