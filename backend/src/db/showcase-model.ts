import type { NoticeSubject } from '../modules/applications/application-rules.js';
import type { Queryable } from './pool.js';
import { applicationId, certificateCode, projectId, seedId } from './seed-ids.js';
import { APP_STORE_KIT, type ShowcaseApplicant, SHOWCASE_COMPANY, SHOWCASE_PROJECTS } from './showcase-story.js';

/** Ids, shared types and notice subjects of the showcase (showcase.ts). */

export const showcaseProjectId = (key: string): string => projectId(`showcase:${key}`);
export const showcaseApplicationId = (key: string): string => applicationId(`showcase:${key}`);
export const showcaseInvitationId = (key: string): string => seedId(`showcase-invitation:${key}`);
export const SHOWCASE_CERTIFICATE = certificateCode(`showcase:${APP_STORE_KIT}`);

export interface ShowcaseStudent {
  readonly id: string;
  readonly fullName: string;
  readonly firstName: string;
}

export interface ShowcaseContext {
  readonly q: Queryable;
  readonly now: Date;
  readonly student: ShowcaseStudent;
  readonly ownerId: string;
  readonly companyId: string;
}

/** A demo applicant of the open referral project that exists in this database. */
export interface Applicant extends ShowcaseApplicant {
  readonly id: string;
  readonly fullName: string;
}

export function projectOf(key: string): (typeof SHOWCASE_PROJECTS)[number] {
  const project = SHOWCASE_PROJECTS.find((candidate) => candidate.key === key);
  if (!project) throw new Error(`Unknown showcase project ${key}`);
  return project;
}

export function subjectFor(projectKey: string, studentName: string): NoticeSubject {
  return {
    studentName,
    projectId: showcaseProjectId(projectKey),
    projectTitle: projectOf(projectKey).title,
    companyName: SHOWCASE_COMPANY.name,
  };
}
