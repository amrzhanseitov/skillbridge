import type { CompanyDetails, FieldIssue, TeamSize, UpdateCompanyInput } from '../../../api/types';
import { HEADQUARTERS_MAX, TAGLINE_MAX } from '../../../lib/limits';
import { isHttpUrl } from '../../../lib/url';

/** Limits of PATCH /api/company/profile (docs/api-contract.md, "UpdateCompanyInput validation"). */
export const COMPANY_PROFILE_LIMITS = {
  nameMax: 120,
  industryMax: 80,
  websiteMax: 300,
  descriptionMax: 2000,
  taglineMax: TAGLINE_MAX,
  headquartersMax: HEADQUARTERS_MAX,
} as const;

export interface CompanyProfileValues {
  readonly name: string;
  readonly industry: string;
  readonly website: string;
  readonly description: string;
  readonly tagline: string;
  readonly headquarters: string;
  readonly teamSize: TeamSize;
}

export type CompanyProfileField = keyof CompanyProfileValues;
export type CompanyProfileErrors = Partial<Record<CompanyProfileField, string>>;

const FIELDS: readonly CompanyProfileField[] = [
  'name',
  'industry',
  'website',
  'tagline',
  'headquarters',
  'teamSize',
  'description',
];
type BrandField = 'tagline' | 'headquarters' | 'teamSize';

export function companyProfileValues(company: CompanyDetails): CompanyProfileValues {
  return {
    name: company.name,
    industry: company.industry,
    website: company.website,
    description: company.description,
    tagline: company.tagline,
    headquarters: company.headquarters,
    teamSize: company.teamSize,
  };
}

function websiteError(website: string): string | null {
  if (!website) return null;
  if (website.length > COMPANY_PROFILE_LIMITS.websiteMax) {
    return `The website address can be up to ${COMPANY_PROFILE_LIMITS.websiteMax} characters`;
  }
  return isHttpUrl(website) ? null : 'Enter a full web address, e.g. https://example.com';
}

function tooLong(value: string, max: number, label: string): string | null {
  return value.trim().length > max ? `The ${label} can be up to ${max.toLocaleString('en-US')} characters` : null;
}

export function validateCompanyProfile(values: CompanyProfileValues): CompanyProfileErrors {
  const L = COMPANY_PROFILE_LIMITS;
  const name = values.name.trim();
  const checks: ReadonlyArray<readonly [CompanyProfileField, string | null]> = [
    ['name', !name ? 'Enter your company name' : tooLong(name, L.nameMax, 'name')],
    ['industry', tooLong(values.industry, L.industryMax, 'industry')],
    ['website', websiteError(values.website.trim())],
    ['tagline', tooLong(values.tagline, L.taglineMax, 'tagline')],
    ['headquarters', tooLong(values.headquarters, L.headquartersMax, 'headquarters')],
    ['description', tooLong(values.description, L.descriptionMax, 'description')],
  ];
  return Object.fromEntries(checks.filter(([, message]) => message !== null)) as CompanyProfileErrors;
}

/**
 * The PATCH body, trimmed. The name, industry, website and description are always sent; the brand fields only when
 * they differ from `initial` (all of them without it), so saving the basics never rewrites the brand.
 */
export function toUpdateCompanyInput(values: CompanyProfileValues, initial?: CompanyProfileValues): UpdateCompanyInput {
  const tagline = values.tagline.trim();
  const headquarters = values.headquarters.trim();
  const changed = (field: BrandField, value: string) => !initial || initial[field].trim() !== value;
  return {
    name: values.name.trim(),
    industry: values.industry.trim(),
    website: values.website.trim(),
    description: values.description.trim(),
    ...(changed('tagline', tagline) ? { tagline } : {}),
    ...(changed('headquarters', headquarters) ? { headquarters } : {}),
    ...(changed('teamSize', values.teamSize) ? { teamSize: values.teamSize } : {}),
  };
}

export function serverCompanyErrors(details: readonly FieldIssue[]): CompanyProfileErrors {
  return details.reduce<CompanyProfileErrors>((errors, issue) => {
    const field = FIELDS.find((name) => name === issue.field.split('.')[0]);
    return field && !errors[field] ? { ...errors, [field]: issue.message } : errors;
  }, {});
}

/** Form order, used to focus the first invalid field. */
export const COMPANY_PROFILE_FIELD_ORDER = FIELDS;
