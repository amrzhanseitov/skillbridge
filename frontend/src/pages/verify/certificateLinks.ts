import { toast } from 'sonner';
import type { Certificate } from '../../api/types';

/** Review certificate codes: 12 characters of 0–9 / A–F, case-insensitive (docs/api-contract.md, "Certificates"). */
const CERTIFICATE_CODE = /^[0-9a-f]{12}$/i;

const LINKEDIN_ADD_URL = 'https://www.linkedin.com/profile/add';
const ISSUER = 'SkillBridge';

export function isCertificateCode(value: string): boolean {
  return CERTIFICATE_CODE.test(value);
}

/** In-app path of the public certificate, e.g. /verify/A1B2C3D4E5F6. */
export function certificatePath(code: string): string {
  return `/verify/${encodeURIComponent(code.toUpperCase())}`;
}

/** Absolute verification URL, the one people share and LinkedIn links to. */
export function certificateUrl(code: string, origin: string = window.location.origin): string {
  return `${origin}${certificatePath(code)}`;
}

/**
 * LinkedIn's "Add license or certification" form, pre-filled: the project (and company) as the name, SkillBridge as
 * the issuing organisation, the review month as the issue date, and the verification URL + code as the credential.
 */
export function linkedInAddUrl(certificate: Certificate, certUrl: string): string {
  const issued = new Date(certificate.issuedAt);
  const params = new URLSearchParams({
    startTask: 'CERTIFICATION_NAME',
    name: `${certificate.project.title} (${certificate.company.name})`,
    organizationName: ISSUER,
    issueYear: String(issued.getFullYear()),
    issueMonth: String(issued.getMonth() + 1),
    certUrl,
    certId: certificate.code,
  });
  return `${LINKEDIN_ADD_URL}?${params.toString()}`;
}

/** Copies the verification URL; if the Clipboard API is unavailable or denied, shows the URL for manual copying. */
export async function copyCertificateLink(url: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(url);
    toast.success('Certificate link copied');
  } catch {
    toast.error('Could not copy the link', { description: url });
  }
}
