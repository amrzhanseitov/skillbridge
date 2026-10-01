import type { Queryable } from '../../db/pool.js';
import type { MatchBreakdown, ProjectSummary, RecommendedProject } from '../../types/api.js';
import { scoreMatch, STUDENT_MATCH_MIN } from '../shared/match-rules.js';
import { loadTalentProfiles } from '../shared/talent-profiles.js';

/**
 * The signed-in student's fit on the marketplace side (per-card match chip, "Your fit", "Recommended for you"),
 * scored by the same engine as the company side.
 */

/** Scores a project's skills against one student's evidence; null when the project lists no skills. */
export type FitScorer = (projectSkills: readonly string[]) => MatchBreakdown | null;

/** Loads the student's self-reported and verified skills once (two queries) and returns a scorer. */
export async function loadStudentFit(db: Queryable, studentId: string): Promise<FitScorer> {
  const profile = (await loadTalentProfiles(db, [studentId])).get(studentId);
  const selfSkills = profile?.skills ?? [];
  const verified = profile?.verified ?? [];
  return (projectSkills) => scoreMatch(projectSkills, selfSkills, verified);
}

/** New list items that carry the student's `match`. */
export function withMatch(items: readonly ProjectSummary[], fit: FitScorer): ProjectSummary[] {
  return items.map((item) => ({ ...item, match: fit(item.skills) }));
}

function byRecommendationOrder(a: RecommendedProject, b: RecommendedProject): number {
  return (
    b.match.score - a.match.score ||
    a.deadline.localeCompare(b.deadline) ||
    b.createdAt.localeCompare(a.createdAt) ||
    a.id.localeCompare(b.id)
  );
}

/**
 * Candidates the student scores at least STUDENT_MATCH_MIN on, best first: score desc, then deadline asc, then
 * newest, then id. At most `limit` items.
 */
export function rankRecommendations(
  candidates: readonly ProjectSummary[],
  fit: FitScorer,
  limit: number,
): RecommendedProject[] {
  return candidates
    .flatMap((project): RecommendedProject[] => {
      const match = fit(project.skills);
      return match && match.score >= STUDENT_MATCH_MIN ? [{ ...project, match }] : [];
    })
    .sort(byRecommendationOrder)
    .slice(0, limit);
}
