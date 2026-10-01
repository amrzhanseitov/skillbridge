import type { Db } from '../../db/pool.js';
import { todayIsoDate } from '../../lib/dates.js';
import { notFound } from '../../lib/errors.js';
import { firstName, truncateText } from '../../lib/text.js';
import type { CompanyPublicProfile, CompanyReviewExcerpt } from '../../types/api.js';
import {
  type CompanyPublicRepository,
  createCompanyPublicRepository,
  type PublicReviewRecord,
} from './company-public-repository.js';

export const COMPANY_NOT_FOUND = 'Company not found';

/** docs/api-contract.md, "Company brand and public page". */
export const OPEN_PROJECTS_LIMIT = 12;
export const RECENT_REVIEWS_LIMIT = 3;
export const EXCERPT_LENGTH = 160;

export interface CompanyPublicService {
  /** The public company page; 404 `Company not found` for an unknown id. */
  profile(companyId: string): Promise<CompanyPublicProfile>;
}

/** First name only and a 160-character excerpt: the page never names or fully quotes a student. */
export function toReviewExcerpt(record: PublicReviewRecord): CompanyReviewExcerpt {
  return {
    projectTitle: record.projectTitle,
    rating: record.rating,
    excerpt: truncateText(record.feedback, EXCERPT_LENGTH),
    studentFirstName: firstName(record.studentFullName),
    completedAt: record.createdAt,
  };
}

async function profile(repository: CompanyPublicRepository, companyId: string): Promise<CompanyPublicProfile> {
  const company = await repository.findCompany(companyId);
  if (!company) throw notFound(COMPANY_NOT_FOUND);
  const today = todayIsoDate();
  const [openProjects, stats, reviews] = await Promise.all([
    repository.openProjects(companyId, today, OPEN_PROJECTS_LIMIT),
    repository.stats(companyId, today),
    repository.recentReviews(companyId, RECENT_REVIEWS_LIMIT),
  ]);
  return {
    company: company.details,
    stats: { ...stats, memberSince: company.memberSince },
    openProjects,
    recentReviews: reviews.map(toReviewExcerpt),
  };
}

/** `db` must be a pool (the three page queries run in parallel). */
export function createCompanyPublicService(db: Db): CompanyPublicService {
  const repository = createCompanyPublicRepository(db);
  return { profile: (companyId) => profile(repository, companyId) };
}
