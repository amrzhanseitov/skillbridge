import type { Db } from '../../db/pool.js';
import { withTransaction } from '../../db/pool.js';
import { notFound, validationError } from '../../lib/errors.js';
import type { SkillPassport, StudentProfile, StudentProfilePayload } from '../../types/api.js';
import { canViewProfile, loadCompanyRelation, type CompanyRelation, type ProfileViewer } from '../shared/privacy.js';
import { buildPassport, profileCompletion } from './passport-rules.js';
import { presentProfile, viewerFor, type ViewerIdentity } from './profile-viewer.js';
import type { ProfileChanges } from './student-schemas.js';
import { createStudentRepository } from './student-repository.js';
import { createVisibilityRepository } from './visibility-repository.js';
import type { VisibilitySettings } from './visibility-rules.js';
import { createVisibilityService, STUDENT_NOT_FOUND, type VisibilityService } from './visibility-service.js';

export { COMPANY_NOT_FOUND, STUDENT_NOT_FOUND } from './visibility-service.js';

export interface StudentService extends VisibilityService {
  /** The owner's own payload: stored values, `completion` and `visibility` filled in. */
  ownProfile(studentId: string): Promise<StudentProfilePayload>;
  /** The owner's own passport (nothing masked). */
  ownPassport(studentId: string): Promise<SkillPassport>;
  /**
   * /api/students/:id/profile for any viewer (anonymous when `viewer` is undefined): 404 when the viewer may not see
   * the profile; GPA and availability masked per the payload rules; `completion` and `visibility` are always null.
   */
  viewProfile(studentId: string, viewer: ViewerIdentity | undefined): Promise<StudentProfilePayload>;
  /** /api/students/:id/passport with the same viewer and payload rules. */
  viewPassport(studentId: string, viewer: ViewerIdentity | undefined): Promise<SkillPassport>;
  updateProfile(studentId: string, changes: ProfileChanges): Promise<StudentProfilePayload>;
}

function keep<T>(next: T | undefined, current: T): T {
  return next === undefined ? current : next;
}

/** Applies only the fields present in `changes`; returns a new profile. */
function mergeProfile(current: StudentProfile, changes: ProfileChanges): StudentProfile {
  return {
    ...current,
    fullName: keep(changes.fullName, current.fullName),
    headline: keep(changes.headline, current.headline),
    location: keep(changes.location, current.location),
    about: keep(changes.about, current.about),
    university: keep(changes.university, current.university),
    degree: keep(changes.degree, current.degree),
    studyStartYear: keep(changes.studyStartYear, current.studyStartYear),
    studyEndYear: keep(changes.studyEndYear, current.studyEndYear),
    gpa: keep(changes.gpa, current.gpa),
    skills: keep(changes.skills, current.skills),
    portfolioUrl: keep(changes.portfolioUrl, current.portfolioUrl),
    githubUrl: keep(changes.githubUrl, current.githubUrl),
  };
}

function assertStudyYears(profile: StudentProfile): void {
  const { studyStartYear: start, studyEndYear: end } = profile;
  if (start !== null && end !== null && end < start) {
    const message = 'End year cannot be before the start year';
    throw validationError(`studyEndYear: ${message}`, [{ field: 'studyEndYear', message }]);
  }
}

interface ResolvedViewer {
  readonly settings: VisibilitySettings;
  readonly viewer: ProfileViewer;
}

export function createStudentService(db: Db): StudentService {
  const students = createStudentRepository(db);
  const visibility = createVisibilityRepository(db);
  const visibilityService = createVisibilityService(db);

  async function loadProfile(studentId: string): Promise<StudentProfile> {
    const profile = await students.findProfile(studentId);
    if (!profile) throw notFound(STUDENT_NOT_FOUND);
    return profile;
  }

  /** The company's relation is only needed (and only loaded) for a company looking at a private profile. */
  async function relationFor(
    studentId: string,
    settings: VisibilitySettings,
    auth: ViewerIdentity | undefined,
  ): Promise<CompanyRelation | null> {
    if (settings.profileVisibility !== 'private' || auth?.role !== 'company' || !auth.company) return null;
    return loadCompanyRelation(db, studentId, auth.company.id);
  }

  /** 404 `Student not found` for unknown ids, non-students and profiles hidden from this viewer (never 403). */
  async function resolveViewer(studentId: string, auth: ViewerIdentity | undefined): Promise<ResolvedViewer> {
    const settings = await visibility.findSettings(studentId);
    if (!settings) throw notFound(STUDENT_NOT_FOUND);
    const viewer = viewerFor(auth, studentId, await relationFor(studentId, settings, auth));
    if (!canViewProfile(settings.profileVisibility, viewer)) throw notFound(STUDENT_NOT_FOUND);
    return { settings, viewer };
  }

  async function passportFor(studentId: string, present: (profile: StudentProfile) => StudentProfile): Promise<SkillPassport> {
    const profile = present(await loadProfile(studentId));
    return buildPassport(profile, await students.listCompletedEvidence(studentId));
  }

  async function ownProfile(studentId: string): Promise<StudentProfilePayload> {
    const passport = await passportFor(studentId, (profile) => profile);
    const settings = await visibilityService.visibility(studentId);
    return { ...passport, completion: profileCompletion(passport.profile), visibility: settings };
  }

  async function viewPassport(studentId: string, auth: ViewerIdentity | undefined): Promise<SkillPassport> {
    const { settings, viewer } = await resolveViewer(studentId, auth);
    return passportFor(studentId, (profile) => presentProfile(profile, settings, viewer));
  }

  return {
    ...visibilityService,
    ownProfile,
    ownPassport: (studentId) => passportFor(studentId, (profile) => profile),
    viewPassport,

    async viewProfile(studentId, auth) {
      return { ...(await viewPassport(studentId, auth)), completion: null, visibility: null };
    },

    async updateProfile(studentId, changes) {
      await withTransaction(db, async (client) => {
        const repository = createStudentRepository(client);
        const current = await repository.findProfile(studentId, { lock: true });
        if (!current) throw notFound(STUDENT_NOT_FOUND);
        const next = mergeProfile(current, changes);
        assertStudyYears(next);
        await repository.saveProfile(next);
      });
      return ownProfile(studentId);
    },
  };
}
