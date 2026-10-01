import { describe, expect, it } from 'vitest';
import type { Certificate } from '../../api/types';
import { certificatePath, certificateUrl, isCertificateCode, linkedInAddUrl } from './certificateLinks';
import { testCertificate } from './testData';

describe('isCertificateCode', () => {
  it('accepts 12 hex characters in any case', () => {
    expect(isCertificateCode('A1B2C3D4E5F6')).toBe(true);
    expect(isCertificateCode('a1b2c3d4e5f6')).toBe(true);
  });

  it.each(['', 'A1B2C3D4E5F', 'A1B2C3D4E5F60', 'G1B2C3D4E5F6', 'A1B2-C3D4-E5', ' A1B2C3D4E5F6'])('rejects %j', (code) => {
    expect(isCertificateCode(code)).toBe(false);
  });
});

describe('certificatePath / certificateUrl', () => {
  it('points at /verify/:code in upper case', () => {
    expect(certificatePath('a1b2c3d4e5f6')).toBe('/verify/A1B2C3D4E5F6');
  });

  it('encodes anything unexpected instead of building another path', () => {
    expect(certificatePath('../admin')).toBe('/verify/..%2FADMIN');
  });

  it('builds the absolute verification URL from the origin', () => {
    expect(certificateUrl('A1B2C3D4E5F6', 'https://skillbridge.app')).toBe('https://skillbridge.app/verify/A1B2C3D4E5F6');
    expect(certificateUrl('A1B2C3D4E5F6')).toBe(`${window.location.origin}/verify/A1B2C3D4E5F6`);
  });
});

describe('linkedInAddUrl', () => {
  it('opens the LinkedIn "Add license or certification" form with every field filled in', () => {
    const url = new URL(linkedInAddUrl(testCertificate, 'https://skillbridge.app/verify/A1B2C3D4E5F6'));

    expect(`${url.origin}${url.pathname}`).toBe('https://www.linkedin.com/profile/add');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      startTask: 'CERTIFICATION_NAME',
      name: 'UI Redesign for checkout (Stripe)',
      organizationName: 'SkillBridge',
      issueYear: '2026',
      issueMonth: '9',
      certUrl: 'https://skillbridge.app/verify/A1B2C3D4E5F6',
      certId: 'A1B2C3D4E5F6',
    });
  });

  it('encodes titles with reserved characters safely', () => {
    const certificate: Certificate = { ...testCertificate, project: { ...testCertificate.project, title: 'Q&A bot #2 = 100%?' } };

    const url = new URL(linkedInAddUrl(certificate, 'https://skillbridge.app/verify/A1B2C3D4E5F6'));

    expect(url.searchParams.get('name')).toBe('Q&A bot #2 = 100%? (Stripe)');
    expect(url.searchParams.get('organizationName')).toBe('SkillBridge');
  });
});
