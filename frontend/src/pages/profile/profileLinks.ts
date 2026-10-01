/**
 * Deep links into the edit form. The ids are element ids on /profile/edit; the edit page focuses
 * the matching field when it is opened with that hash (e.g. /profile/edit#githubUrl).
 */
export type EditAnchor =
  | 'avatar'
  | 'fullName'
  | 'headline'
  | 'location'
  | 'about'
  | 'university'
  | 'skills'
  | 'portfolioUrl'
  | 'githubUrl'
  | 'visibility';

export const EDIT_PROFILE_PATH = '/profile/edit';

export function editProfilePath(anchor?: EditAnchor): string {
  return anchor ? `${EDIT_PROFILE_PATH}#${anchor}` : EDIT_PROFILE_PATH;
}

/** `ProfileCompletion.missing` tips (docs/api-contract.md) → the field that fixes them. */
const TIP_ANCHORS: Readonly<Record<string, EditAnchor>> = {
  'Add a profile photo': 'avatar',
  'Add your headline': 'headline',
  'Add your location': 'location',
  'Write a short bio': 'about',
  'Add your education': 'university',
  'Add at least 3 skills': 'skills',
  'Add custom portfolio project link': 'portfolioUrl',
  'Link verified GitHub repository': 'githubUrl',
};

export function completionTipPath(tip: string): string {
  return editProfilePath(TIP_ANCHORS[tip]);
}

export function passportPath(studentId: string, isOwner: boolean): string {
  return isOwner ? '/passport' : `/students/${encodeURIComponent(studentId)}/passport`;
}
