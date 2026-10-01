import { notFound } from './errors.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Validates an id taken from the URL path. A value that is not a UUID can never match a row,
 * so it is reported as a 404 instead of reaching the database (where it would be a 500).
 */
export function parseId(value: unknown, notFoundMessage: string): string {
  if (typeof value !== 'string' || !UUID_PATTERN.test(value)) throw notFound(notFoundMessage);
  return value.toLowerCase();
}
