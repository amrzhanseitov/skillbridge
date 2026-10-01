import { addUniqueItem, normalizeEntry } from '../../../lib/tagList';
import { LIMITS } from './profileForm';

export interface AddSkillsResult {
  readonly skills: readonly string[];
  /** Text that could not be added (kept in the input so the user can fix it). */
  readonly rest: string;
  /** Why something was not added (duplicate, too long, limit reached). */
  readonly notice?: string;
}

/** Collapses inner whitespace: "  React   Native " → "React Native". */
export function cleanSkill(raw: string): string {
  return normalizeEntry(raw);
}

/**
 * Adds comma-separated skills to `skills` without mutating it: unique ignoring case,
 * 1–40 characters each, at most `max` in total.
 */
export function addSkills(skills: readonly string[], raw: string, max: number = LIMITS.skills): AddSkillsResult {
  const limits = { max, maxLength: LIMITS.skillLength };
  const parts = raw.split(',').map(cleanSkill).filter(Boolean);
  return parts.reduce<AddSkillsResult>(
    (acc, part) => {
      const result = addUniqueItem(acc.skills, part, limits);
      if (result.ok) return { ...acc, skills: result.items };
      if (result.reason === 'duplicate') return { ...acc, notice: `“${part}” is already on your list` };
      const notice =
        result.reason === 'too-long'
          ? `Skill names must be at most ${LIMITS.skillLength} characters`
          : `You can add up to ${max} skills`;
      return { skills: acc.skills, rest: acc.rest ? `${acc.rest}, ${part}` : part, notice };
    },
    { skills, rest: '' },
  );
}

export function removeSkill(skills: readonly string[], skill: string): readonly string[] {
  return skills.filter((item) => item !== skill);
}
