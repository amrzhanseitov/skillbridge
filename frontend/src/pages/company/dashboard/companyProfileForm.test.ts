import { isHttpUrl } from '../../../lib/url';
import { describe, expect, it } from 'vitest';
import { stripe } from '../testFixtures';
import {
  companyProfileValues,
  serverCompanyErrors,
  toUpdateCompanyInput,
  validateCompanyProfile,
} from './companyProfileForm';

describe('company profile form', () => {
  const values = companyProfileValues(stripe);

  it('accepts the current profile and an empty website/description', () => {
    expect(validateCompanyProfile(values)).toEqual({});
    expect(validateCompanyProfile({ ...values, website: '', description: '' })).toEqual({});
  });

  it('requires a name and limits lengths', () => {
    expect(validateCompanyProfile({ ...values, name: '  ' }).name).toBe('Enter your company name');
    expect(validateCompanyProfile({ ...values, name: 'x'.repeat(121) }).name).toBeDefined();
    expect(validateCompanyProfile({ ...values, industry: 'x'.repeat(81) }).industry).toBeDefined();
    expect(validateCompanyProfile({ ...values, description: 'x'.repeat(2001) }).description).toBeDefined();
  });

  it('only accepts http(s) websites', () => {
    expect(isHttpUrl('https://stripe.com')).toBe(true);
    expect(isHttpUrl('stripe.com')).toBe(false);
    expect(isHttpUrl('javascript:alert(1)')).toBe(false);
    expect(validateCompanyProfile({ ...values, website: 'ftp://stripe.com' }).website).toBe(
      'Enter a full web address, e.g. https://example.com',
    );
  });

  it('trims the payload and maps server errors', () => {
    expect(toUpdateCompanyInput({ ...values, name: ' Stripe ', website: ' https://stripe.com ' })).toMatchObject({
      name: 'Stripe',
      website: 'https://stripe.com',
    });
    expect(serverCompanyErrors([{ field: 'website', message: 'Invalid URL' }])).toEqual({ website: 'Invalid URL' });
  });
});

describe('company profile form brand fields', () => {
  const values = companyProfileValues({ ...stripe, tagline: 'Payments', headquarters: 'San Francisco', teamSize: '1000+' });

  it('reads the brand fields from the company', () => {
    expect(values).toMatchObject({ tagline: 'Payments', headquarters: 'San Francisco', teamSize: '1000+' });
  });

  it('limits the tagline to 140 and the headquarters to 80 characters', () => {
    expect(validateCompanyProfile({ ...values, tagline: 't'.repeat(140), headquarters: 'h'.repeat(80) })).toEqual({});
    expect(validateCompanyProfile({ ...values, tagline: 't'.repeat(141) }).tagline).toBe(
      'The tagline can be up to 140 characters',
    );
    expect(validateCompanyProfile({ ...values, headquarters: 'h'.repeat(81) }).headquarters).toBe(
      'The headquarters can be up to 80 characters',
    );
  });

  it('sends only the brand fields that changed, trimmed', () => {
    expect(toUpdateCompanyInput(values, values)).toEqual({
      name: 'Stripe',
      industry: 'Financial Technology',
      website: 'https://stripe.com',
      description: 'Stripe is a financial infrastructure platform for the internet.',
    });
    expect(toUpdateCompanyInput({ ...values, tagline: '  Payments for all  ', teamSize: '' }, values)).toMatchObject({
      tagline: 'Payments for all',
      teamSize: '',
    });
    expect(toUpdateCompanyInput({ ...values, headquarters: ' San Francisco ' }, values)).not.toHaveProperty('headquarters');
    expect(toUpdateCompanyInput(values)).toMatchObject({ tagline: 'Payments', headquarters: 'San Francisco', teamSize: '1000+' });
  });

  it('maps server errors on the brand fields', () => {
    expect(
      serverCompanyErrors([
        { field: 'tagline', message: 'Tagline must be at most 140 characters' },
        { field: 'teamSize', message: 'Team size must be one of 1-10, 11-50, 51-200, 201-1000 or 1000+' },
      ]),
    ).toEqual({
      tagline: 'Tagline must be at most 140 characters',
      teamSize: 'Team size must be one of 1-10, 11-50, 51-200, 201-1000 or 1000+',
    });
  });
});
