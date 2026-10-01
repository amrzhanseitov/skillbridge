import type { RankedApplicant } from '../../../api/types';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Modal';
import { SkillLevelIcon } from './CompareCells';
import { CompareTable } from './CompareTable';

function Legend() {
  return (
    <ul aria-label="Legend" className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-12 text-body">
      <li className="inline-flex items-center gap-1.5">
        <SkillLevelIcon level="verified" />
        Verified by a completed project
      </li>
      <li className="inline-flex items-center gap-1.5">
        <SkillLevelIcon level="self_reported" />
        Self-reported
      </li>
      <li className="inline-flex items-center gap-1.5">
        <SkillLevelIcon level="missing" />
        Missing
      </li>
      <li className="inline-flex items-center gap-1.5">
        <span aria-hidden className="size-3.5 rounded-sm bg-success-bg ring-1 ring-success/40" />
        Best value in the row
      </li>
    </ul>
  );
}

interface CompareModalProps {
  readonly open: boolean;
  /** The selected applicants, in column order. */
  readonly applicants: readonly RankedApplicant[];
  readonly onClose: () => void;
}

/** "Compare applicants": the selected applicants side by side, with Accept / Decline under each column. */
export function CompareModal({ open, applicants, onClose }: CompareModalProps) {
  const projectTitle = applicants[0]?.project.title ?? '';
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title="Compare applicants"
      description={`For “${projectTitle}”. The best value in each row is highlighted.`}
      footer={
        <Button variant="secondary" size="md" onClick={onClose}>
          Close
        </Button>
      }
    >
      {open && (
        <>
          <Legend />
          <CompareTable applicants={applicants} />
        </>
      )}
    </Modal>
  );
}
