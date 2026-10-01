import type { z } from 'zod';
import { validationError } from './errors.js';

/** Parses untrusted input with a zod schema, throwing a 400 AppError with field details on failure. */
export function parseInput<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const fields = result.error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    const first = fields[0];
    const message = first ? `${first.field ? `${first.field}: ` : ''}${first.message}` : 'Invalid input';
    throw validationError(message, fields);
  }
  return result.data;
}
