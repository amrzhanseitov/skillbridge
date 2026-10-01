import type { WorkFormat } from '../../../api/types';
import type { ProjectFormField } from './projectForm';

/** DOM ids of the Create Project inputs (labels, error ids and focus-on-error use them). */
export const FIELD_IDS = {
  title: 'project-title',
  category: 'project-category',
  description: 'project-description',
  skills: 'project-skills',
  durationWeeks: 'project-duration',
  deadline: 'project-deadline',
  location: 'project-location',
  stipend: 'project-stipend',
  deliverables: 'project-deliverables',
} as const;

export function radioId(format: WorkFormat): string {
  return `project-format-${format}`;
}

/** The element to focus for a field with an error (the checked radio for the work format). */
export function inputIdFor(field: ProjectFormField, workFormat: WorkFormat): string {
  return field === 'workFormat' ? radioId(workFormat) : FIELD_IDS[field];
}
