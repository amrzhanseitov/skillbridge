const UNIQUE_VIOLATION = '23505';

/** True for a Postgres unique-constraint violation (e.g. two concurrent inserts of the same pair). */
export function isUniqueViolation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && err.code === UNIQUE_VIOLATION;
}
