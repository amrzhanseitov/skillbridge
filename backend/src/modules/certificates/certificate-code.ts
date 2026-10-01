import { z } from 'zod';
import { notFound } from '../../lib/errors.js';

export const CERTIFICATE_NOT_FOUND = 'Certificate not found';

/** 12 characters of 0–9 / A–F in any case (reviews.certificate_code, migration 010), upper-cased once valid. */
const CertificateCodeSchema = z
  .string()
  .regex(/^[0-9a-f]{12}$/i)
  .transform((code) => code.toUpperCase());

/**
 * Validates the `:code` path segment. Like `parseId`, a value that can never match a certificate is a 404,
 * not a 400, so probing malformed codes looks exactly like probing unknown ones.
 */
export function parseCertificateCode(value: unknown): string {
  const result = CertificateCodeSchema.safeParse(value);
  if (!result.success) throw notFound(CERTIFICATE_NOT_FOUND);
  return result.data;
}
