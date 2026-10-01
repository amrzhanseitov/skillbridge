/** Test fixtures for the certificate page and links. Only imported by *.test.ts(x) files. */
import type { Certificate } from '../../api/types';
import { TEST_CERTIFICATE_CODE } from '../../test/fixtures';

export const AMIR_ID = '00000000-0000-4000-8000-000000000001';
export const STRIPE_ID = '00000000-0000-4000-8000-0000000000c1';

/** Issued mid-month at noon UTC, so the local month is September in every test time zone. */
export const testCertificate: Certificate = {
  code: TEST_CERTIFICATE_CODE,
  student: { id: AMIR_ID, fullName: 'Amir Zhanseitov' },
  project: { id: 'project-checkout', title: 'UI Redesign for checkout', durationWeeks: 4 },
  company: { id: STRIPE_ID, name: 'Stripe', logoUrl: null, isVerified: true, industry: 'Fintech' },
  rating: 4.8,
  feedback: 'Excellent research and a polished prototype. See https://example.com/case-study',
  verifiedSkills: ['Figma', 'User Testing'],
  issuedAt: '2026-09-15T12:00:00.000Z',
};

/** The same certificate while the student's profile is private (no passport link). */
export const privateCertificate: Certificate = {
  ...testCertificate,
  student: { id: null, fullName: 'Amir Zhanseitov' },
  company: { ...testCertificate.company, isVerified: false },
};
