import type { Queryable } from '../../db/pool.js';
import { roundTo } from '../../lib/text.js';
import type { Availability, ProfileVisibility, TalentSignals, VerifiedSkill } from '../../types/api.js';
import { matchPercent } from '../students/passport-rules.js';
import { scoreMatch, type VerifiedEvidence } from './match-rules.js';

/**
 * Evidence about students, loaded in bulk for Talent cards and applicant cards (no N+1: two queries for any
 * number of students), and the TalentSignals built from it. Never loads email, GPA or shortlist notes.
 */

export interface TalentProfile {
  readonly studentId: string;
  /** Self-reported skills. */
  readonly skills: readonly string[];
  readonly location: string;
  readonly discoverable: boolean;
  readonly profileVisibility: ProfileVisibility;
  /** Stored values, not masked; `buildSignals` masks them for students who are not discoverable. */
  readonly availability: Availability;
  readonly completedProjects: number;
  readonly averageRating: number | null;
  /** Skills verified by reviews of completed projects, in passport order (projects desc, then name). */
  readonly verified: readonly VerifiedEvidence[];
}

/** Passport sort: most projects first, then name. */
export const TOP_VERIFIED_SKILLS = 6;

export const EMPTY_AVAILABILITY: Availability = Object.freeze({ weeklyHours: null, availableFrom: null });

interface EvidenceRow {
  readonly student_id: string;
  readonly name: string;
  readonly project_count: number;
  readonly average_rating: number;
}

interface ProfileRow {
  readonly student_id: string;
  readonly skills: string[];
  readonly location: string;
  readonly discoverable: boolean;
  readonly profile_visibility: ProfileVisibility;
  readonly weekly_hours: number | null;
  readonly available_from: string | null;
  /** Ratings of completed reviews, newest first (the passport's order, so averages round the same way). */
  readonly ratings: number[];
}

/**
 * Per (student, lower(skill)): the spelling of the most recent review (as the passport shows it), the number of
 * distinct completed applications that verified it and their average rating. A skill listed twice in one review
 * counts once.
 */
const EVIDENCE_SQL = `
  WITH verified AS (
    SELECT DISTINCT ON (a.id, lower(v.skill))
           a.student_id, a.id AS application_id, v.skill AS name, lower(v.skill) AS skill_key,
           r.rating, r.created_at
    FROM applications a
    JOIN reviews r ON r.application_id = a.id
    CROSS JOIN LATERAL unnest(r.verified_skills) WITH ORDINALITY AS v(skill, position)
    WHERE a.student_id = ANY($1::uuid[]) AND a.status = 'completed'
    ORDER BY a.id, lower(v.skill), v.position
  )
  SELECT student_id,
         (array_agg(name ORDER BY created_at DESC, application_id DESC))[1] AS name,
         count(*)::int AS project_count,
         round(avg(rating), 1)::float8 AS average_rating
  FROM verified
  GROUP BY student_id, skill_key`;

const PROFILE_SQL = `
  SELECT u.id AS student_id,
         COALESCE(sp.skills, '{}') AS skills,
         COALESCE(sp.location, '') AS location,
         COALESCE(sp.is_discoverable, false) AS discoverable,
         COALESCE(sp.profile_visibility, 'public') AS profile_visibility,
         sp.weekly_hours,
         to_char(sp.available_from, 'YYYY-MM-DD') AS available_from,
         COALESCE(done.ratings, '{}') AS ratings
  FROM users u
  LEFT JOIN student_profiles sp ON sp.user_id = u.id
  LEFT JOIN LATERAL (
    SELECT array_agg(r.rating::float8 ORDER BY r.created_at DESC, a.id DESC) AS ratings
    FROM applications a JOIN reviews r ON r.application_id = a.id
    WHERE a.student_id = u.id AND a.status = 'completed'
  ) done ON true
  WHERE u.id = ANY($1::uuid[]) AND u.role = 'student'`;

function byPassportOrder(a: { name: string; projectCount: number }, b: { name: string; projectCount: number }): number {
  return b.projectCount - a.projectCount || a.name.localeCompare(b.name, 'en');
}

/** Same arithmetic as the passport's `profileStats`, so a card and the passport never disagree. */
function averageOf(ratings: readonly number[]): number | null {
  if (ratings.length === 0) return null;
  return roundTo(ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length, 1);
}

function groupEvidence(rows: readonly EvidenceRow[]): ReadonlyMap<string, readonly VerifiedEvidence[]> {
  const grouped = new Map<string, VerifiedEvidence[]>();
  for (const row of rows) {
    const evidence: VerifiedEvidence = { name: row.name, projectCount: row.project_count, averageRating: row.average_rating };
    grouped.set(row.student_id, [...(grouped.get(row.student_id) ?? []), evidence]);
  }
  return new Map([...grouped].map(([studentId, list]) => [studentId, [...list].sort(byPassportOrder)]));
}

function toTalentProfile(row: ProfileRow, verified: readonly VerifiedEvidence[]): TalentProfile {
  return {
    studentId: row.student_id,
    skills: row.skills,
    location: row.location,
    discoverable: row.discoverable,
    profileVisibility: row.profile_visibility,
    availability: { weeklyHours: row.weekly_hours, availableFrom: row.available_from },
    completedProjects: row.ratings.length,
    averageRating: averageOf(row.ratings),
    verified,
  };
}

/** Evidence for many students in exactly two queries. Unknown ids and non-students are absent from the map. */
export async function loadTalentProfiles(
  db: Queryable,
  studentIds: readonly string[],
): Promise<ReadonlyMap<string, TalentProfile>> {
  const ids = [...new Set(studentIds)];
  if (ids.length === 0) return new Map();
  // Sequential on purpose: `db` may be a single transaction client.
  const evidence = await db.query<EvidenceRow>(EVIDENCE_SQL, [ids]);
  const profiles = await db.query<ProfileRow>(PROFILE_SQL, [ids]);
  const verifiedByStudent = groupEvidence(evidence.rows);
  return new Map(
    profiles.rows.map((row) => [row.student_id, toTalentProfile(row, verifiedByStudent.get(row.student_id) ?? [])]),
  );
}

function topVerifiedSkills(verified: readonly VerifiedEvidence[], topN: number): VerifiedSkill[] {
  return [...verified]
    .sort(byPassportOrder)
    .slice(0, topN)
    .map((skill) => ({ name: skill.name, projectCount: skill.projectCount, matchPercent: matchPercent(skill.projectCount) }));
}

/**
 * What a company sees about a student: stats, top verified skills, the match against `targetSkills` (null without
 * a target), location, and availability only when the student is discoverable.
 */
export function buildSignals(
  profile: TalentProfile,
  targetSkills: readonly string[] | null,
  topN: number = TOP_VERIFIED_SKILLS,
): TalentSignals {
  return {
    stats: {
      completedProjects: profile.completedProjects,
      verifiedSkills: profile.verified.length,
      averageRating: profile.averageRating,
    },
    topVerifiedSkills: topVerifiedSkills(profile.verified, topN),
    match: targetSkills ? scoreMatch(targetSkills, profile.skills, profile.verified) : null,
    location: profile.location,
    availability: profile.discoverable ? profile.availability : EMPTY_AVAILABILITY,
  };
}

/** Placeholder signals for a student without evidence (or before a track wires the real ones). */
export function emptySignals(): TalentSignals {
  return {
    stats: { completedProjects: 0, verifiedSkills: 0, averageRating: null },
    topVerifiedSkills: [],
    match: null,
    location: '',
    availability: EMPTY_AVAILABILITY,
  };
}
