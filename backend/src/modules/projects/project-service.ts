import type { Db } from '../../db/pool.js';
import { todayIsoDate } from '../../lib/dates.js';
import { notFound } from '../../lib/errors.js';
import type { PageMeta } from '../../lib/http.js';
import type { ProjectDetails, ProjectFilters, ProjectSummary, RecommendedProject } from '../../types/api.js';
import type { AuthUser } from '../auth/types.js';
import { loadStudentFit, rankRecommendations, withMatch } from './project-fit.js';
import { createProjectRepository } from './project-repository.js';
import type { ProjectListQuery } from './project-schemas.js';
import { createProjectViewerRepository } from './project-viewer-repository.js';

export const PROJECT_NOT_FOUND = 'Project not found';

/** Recommendations are scored in TypeScript over at most this many of the newest open listings. */
const RECOMMENDATION_CANDIDATES_MAX = 500;

export type ProjectViewer = Pick<AuthUser, 'id' | 'role'>;

export interface ProjectListResult {
  readonly items: readonly ProjectSummary[];
  readonly meta: PageMeta;
}

export interface ProjectService {
  /** Open, unexpired listings; for a signed-in student every item carries the student's `match`. */
  list(query: ProjectListQuery, viewer?: ProjectViewer): Promise<ProjectListResult>;
  filters(): Promise<ProjectFilters>;
  /**
   * Public details (closed and expired projects too). For a signed-in student: `myApplication` (live application),
   * `match` and `myInvitation` (pending, not expired); null for anonymous visitors and companies.
   */
  details(projectId: string, viewer: ProjectViewer | undefined): Promise<ProjectDetails>;
  /** "Recommended for you": listings the student has not applied to that score 40 or more, best first. */
  recommended(studentId: string, limit: number): Promise<RecommendedProject[]>;
}

function isStudent(viewer: ProjectViewer | undefined): viewer is ProjectViewer {
  return viewer?.role === 'student';
}

export function createProjectService(db: Db): ProjectService {
  const projects = createProjectRepository(db);
  const viewerReads = createProjectViewerRepository(db);

  return {
    async list({ page, limit, ...search }, viewer) {
      const today = todayIsoDate();
      const { items, total } = await projects.searchOpen({ ...search, today }, { page, limit });
      const meta = { total, page, limit };
      if (!isStudent(viewer)) return { items, meta };
      return { items: withMatch(items, await loadStudentFit(db, viewer.id)), meta };
    },

    async filters() {
      return { skills: await projects.openSkillsByFrequency(todayIsoDate()) };
    },

    async details(projectId, viewer) {
      const project = await projects.findById(projectId);
      if (!project) throw notFound(PROJECT_NOT_FOUND);
      if (!isStudent(viewer)) return { ...project, myApplication: null, match: null, myInvitation: null };
      // Sequential on purpose: small reads on the shared pool.
      const myApplication = await projects.findActiveApplication(projectId, viewer.id);
      const myInvitation = await viewerReads.findOpenInvitation(projectId, viewer.id, todayIsoDate());
      const fit = await loadStudentFit(db, viewer.id);
      return { ...project, myApplication, match: fit(project.skills), myInvitation };
    },

    async recommended(studentId, limit) {
      const candidates = await viewerReads.listRecommendationCandidates(
        studentId,
        todayIsoDate(),
        RECOMMENDATION_CANDIDATES_MAX,
      );
      return rankRecommendations(candidates, await loadStudentFit(db, studentId), limit);
    },
  };
}
