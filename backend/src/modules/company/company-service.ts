import type { Db } from '../../db/pool.js';
import { notFound } from '../../lib/errors.js';
import { companyIdOf } from '../../middleware/current-user.js';
import type {
  CompanyDashboard,
  CompanyDetails,
  CompanyProjectDetails,
  CompanyProjectRow,
  ProjectDetails,
} from '../../types/api.js';
import { type ApplicationRepository, createApplicationRepository } from '../applications/application-repository.js';
import type { AuthUser } from '../auth/types.js';
import { createProjectRepository, type ProjectRepository } from '../projects/project-repository.js';
import { PROJECT_NOT_FOUND } from '../projects/project-service.js';
import { listProjectApplicants, listReviewQueue, rankApplicants } from './company-applicants.js';
import {
  type CompanyChanges,
  type CompanyRepository,
  createCompanyRepository,
  type NewProject,
} from './company-repository.js';
import { type ListingChanges, updateListing } from './listing-update.js';

const RECENT_APPLICANTS_LIMIT = 5;
const REVIEW_QUEUE_LIMIT = 5;

export interface CompanyService {
  dashboard(user: AuthUser): Promise<CompanyDashboard>;
  listProjects(user: AuthUser): Promise<readonly CompanyProjectRow[]>;
  createProject(user: AuthUser, project: NewProject): Promise<ProjectDetails>;
  /** 404 unless the project belongs to the user's company. */
  projectDetails(user: AuthUser, projectId: string): Promise<CompanyProjectDetails>;
  /** Status and/or deadline (v0.0.2 rules in `listing-update.ts`); 404 unless the project is the company's. */
  updateProject(user: AuthUser, projectId: string, changes: ListingChanges): Promise<ProjectDetails>;
  updateProfile(user: AuthUser, changes: CompanyChanges): Promise<CompanyDetails>;
}

interface Repositories {
  readonly db: Db;
  readonly companies: CompanyRepository;
  readonly projects: ProjectRepository;
  readonly applications: ApplicationRepository;
}

async function loadCompany(repos: Repositories, companyId: string): Promise<CompanyDetails> {
  const company = await repos.companies.findDetails(companyId);
  if (!company) throw notFound('Company not found');
  return company;
}

/** Project details as the owning company sees them (it never has an application, fit or invitation of its own). */
async function ownedProject(repos: Repositories, companyId: string, projectId: string): Promise<ProjectDetails> {
  const project = await repos.projects.findById(projectId);
  if (!project || project.company.id !== companyId) throw notFound(PROJECT_NOT_FOUND);
  return { ...project, myApplication: null, match: null, myInvitation: null };
}

async function dashboard(repos: Repositories, user: AuthUser): Promise<CompanyDashboard> {
  const companyId = companyIdOf(user);
  const [company, stats, activeProjects, recent, reviewQueue] = await Promise.all([
    loadCompany(repos, companyId),
    repos.companies.stats(companyId),
    repos.companies.projectRows(companyId, { onlyOpen: true }),
    repos.applications.listRecentApplicants(companyId, RECENT_APPLICANTS_LIMIT),
    listReviewQueue(repos.db, companyId, REVIEW_QUEUE_LIMIT),
  ]);
  const recentApplicants = await rankApplicants(repos.db, recent);
  return { company, stats, activeProjects, recentApplicants, reviewQueue };
}

async function createProject(repos: Repositories, user: AuthUser, project: NewProject): Promise<ProjectDetails> {
  const companyId = companyIdOf(user);
  const projectId = await repos.companies.insertProject(companyId, project);
  return ownedProject(repos, companyId, projectId);
}

async function projectDetails(repos: Repositories, user: AuthUser, projectId: string): Promise<CompanyProjectDetails> {
  const project = await ownedProject(repos, companyIdOf(user), projectId);
  const applicants = await rankApplicants(repos.db, await listProjectApplicants(repos.db, projectId));
  return { project, applicants };
}

async function updateProject(
  repos: Repositories,
  user: AuthUser,
  projectId: string,
  changes: ListingChanges,
): Promise<ProjectDetails> {
  const companyId = companyIdOf(user);
  await updateListing(repos.db, { userId: user.id, companyId }, projectId, changes);
  return ownedProject(repos, companyId, projectId);
}

async function updateProfile(repos: Repositories, user: AuthUser, changes: CompanyChanges): Promise<CompanyDetails> {
  const companyId = companyIdOf(user);
  await repos.companies.update(companyId, changes);
  return loadCompany(repos, companyId);
}

export function createCompanyService(db: Db): CompanyService {
  const repos: Repositories = {
    db,
    companies: createCompanyRepository(db),
    projects: createProjectRepository(db),
    applications: createApplicationRepository(db),
  };
  return {
    dashboard: (user) => dashboard(repos, user),
    listProjects: (user) => repos.companies.projectRows(companyIdOf(user), { onlyOpen: false }),
    createProject: (user, project) => createProject(repos, user, project),
    projectDetails: (user, projectId) => projectDetails(repos, user, projectId),
    updateProject: (user, projectId, changes) => updateProject(repos, user, projectId, changes),
    updateProfile: (user, changes) => updateProfile(repos, user, changes),
  };
}
