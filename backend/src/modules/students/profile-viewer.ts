import type { StudentProfile } from '../../types/api.js';
import type { AuthUser } from '../auth/types.js';
import { canSeeGpa, type CompanyRelation, type ProfileViewer } from '../shared/privacy.js';
import { EMPTY_AVAILABILITY } from '../shared/talent-profiles.js';
import type { VisibilitySettings } from './visibility-rules.js';

/** Who is looking at /api/students/:id/{profile,passport}, and what that viewer may see of the profile. */

export type ViewerIdentity = Pick<AuthUser, 'id' | 'role' | 'company'>;

/**
 * Classifies the signed-in user (or an anonymous visitor) relative to the student. `relation` is the company's
 * relation to the student when it was loaded (only needed for private profiles); null means "not related".
 */
export function viewerFor(
  auth: ViewerIdentity | undefined,
  studentId: string,
  relation: CompanyRelation | null,
): ProfileViewer {
  if (!auth) return { kind: 'anonymous' };
  if (auth.role === 'student') return auth.id === studentId ? { kind: 'owner' } : { kind: 'student' };
  return { kind: 'company', related: relation?.related ?? false, blocked: relation?.blocked ?? false };
}

/**
 * The profile as the viewer may see it: the owner gets the stored values; everyone else gets no GPA when the
 * student hides it and no availability unless the student is discoverable. Returns a new object.
 */
export function presentProfile(profile: StudentProfile, settings: VisibilitySettings, viewer: ProfileViewer): StudentProfile {
  if (viewer.kind === 'owner') return profile;
  return {
    ...profile,
    gpa: canSeeGpa(settings.showGpa, viewer) ? profile.gpa : null,
    availability: settings.discoverable ? profile.availability : EMPTY_AVAILABILITY,
  };
}
