import type { StudentProfile } from '../../api/types';

/** "2023 – 2027", "Since 2023", "Class of 2027", or "" when no years are known. */
export function formatStudyYears(start: number | null, end: number | null): string {
  if (start !== null && end !== null) return `${start} – ${end}`;
  if (start !== null) return `Since ${start}`;
  if (end !== null) return `Class of ${end}`;
  return '';
}

/** "GPA 3.7 / 4.0" — one decimal, as in Figma. */
export function formatGpa(gpa: number): string {
  return `GPA ${gpa.toFixed(1)} / 4.0`;
}

/** "1 company project" / "3 company projects". */
export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

/** "github.com/amir-zh/repo" — a link without protocol, "www." and trailing slash. */
export function displayUrl(value: string): string {
  return value
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/$/, '');
}

export function hasEducation(profile: StudentProfile): boolean {
  return Boolean(
    profile.university.trim() ||
      profile.degree.trim() ||
      profile.studyStartYear !== null ||
      profile.studyEndYear !== null ||
      profile.gpa !== null,
  );
}
