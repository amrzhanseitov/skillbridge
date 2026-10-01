import { DeadlineField as SharedDeadlineField, type DeadlineFieldProps } from '../../../components/ui/DeadlineField';
import { FIELD_IDS } from './fieldIds';

/**
 * Moved to `components/ui/DeadlineField`. This wrapper keeps the Create Project form's id and label, so existing
 * imports and tests behave exactly as before.
 */
export function DeadlineField(props: Omit<DeadlineFieldProps, 'id' | 'label'>) {
  return <SharedDeadlineField id={FIELD_IDS.deadline} label="Submission Deadline" {...props} />;
}
