import { SearchX, Users } from 'lucide-react';
import { useState } from 'react';
import type { ProjectStatus, RankedApplicant } from '../../../api/types';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { EmptyState } from '../../../components/ui/PageState';
import { ProjectInvitationsSection } from '../../invitations/widgets';
import { ApplicantCard } from './ApplicantCard';
import { groupApplicants, type ApplicantGroup } from './applicantGrouping';
import { ApplicantToolbar, useApplicantView } from './ApplicantToolbar';
import { applyApplicantView } from './applicantView';
import { CompareBar } from './CompareBar';
import type { CompareControl } from './CompareCheckbox';
import { CompareModal } from './CompareModal';
import { isComparable } from './compareSelection';
import { useCompareSelection, type CompareSelectionState } from './useCompareSelection';

/** Long groups (e.g. 11 completed) start collapsed to this many cards. */
const COLLAPSED_COUNT = 6;

/** The company's invitations ("Invited") sit right after the new applications, before the work in progress. */
const BEFORE_INVITED: ReadonlySet<string> = new Set(['submitted', 'applied']);

function compareControl(selection: CompareSelectionState, applicant: RankedApplicant): CompareControl {
  return {
    selected: selection.isSelected(applicant.id),
    active: selection.selected.length > 0,
    onChange: (selected) => selection.toggle(applicant, selected),
  };
}

interface GroupSectionProps {
  readonly group: ApplicantGroup<RankedApplicant>;
  /** Given for the groups whose applicants can be compared. */
  readonly selection?: CompareSelectionState;
}

function GroupSection({ group, selection }: GroupSectionProps) {
  const [showAll, setShowAll] = useState(false);
  const headingId = `applicants-${group.status}`;
  const collapsible = group.applicants.length > COLLAPSED_COUNT;
  const visible = collapsible && !showAll ? group.applicants.slice(0, COLLAPSED_COUNT) : group.applicants;
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4">
      <div className="flex items-center gap-2.5">
        <h2 id={headingId} className="text-18 font-bold text-navy">
          {group.title}
        </h2>
        <span className="rounded-full bg-tag px-2.5 py-0.5 text-12 font-semibold text-tag-ink tabular-nums">
          {group.applicants.length}
        </span>
      </div>
      <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {visible.map((applicant) => (
          <li key={applicant.id}>
            <ApplicantCard applicant={applicant} compare={selection && compareControl(selection, applicant)} />
          </li>
        ))}
      </ul>
      {collapsible && (
        <Button variant="secondary" size="sm" className="self-start" onClick={() => setShowAll((value) => !value)}>
          {showAll ? 'Show fewer' : `Show all ${group.applicants.length}`}
        </Button>
      )}
    </section>
  );
}

function NoApplicants({ projectStatus }: { readonly projectStatus: ProjectStatus }) {
  const open = projectStatus === 'open';
  return (
    <Card>
      <EmptyState
        icon={<Users strokeWidth={2} nonScalingStroke className="size-6" aria-hidden />}
        title={open ? 'No applicants yet — your listing is live on the marketplace' : 'No applicants yet'}
        description={
          open
            ? 'Students can find and apply to it right now. New applications will appear here.'
            : 'This listing is closed. Reopen it to start receiving applications.'
        }
      />
    </Card>
  );
}

function NoVerifiedApplicants({ onClear }: { readonly onClear: () => void }) {
  return (
    <Card>
      <EmptyState
        icon={<SearchX strokeWidth={2} nonScalingStroke className="size-6" aria-hidden />}
        title="No applicants with verified project skills"
        description="Nobody here has one of this project's skills verified by a completed project yet."
        action={
          <Button variant="secondary" size="sm" onClick={onClear}>
            Show all applicants
          </Button>
        }
      />
    </Card>
  );
}

interface ApplicantGroupsProps {
  readonly projectId: string;
  readonly applicants: readonly RankedApplicant[];
  readonly projectStatus: ProjectStatus;
}

/**
 * Applicants grouped by what needs the company's attention, sorted and filtered within each group from the URL
 * (`?sort=match|newest|rating&verified=1`), plus the "Invited" group of the company's invitations.
 */
export function ApplicantGroups({ projectId, applicants, projectStatus }: ApplicantGroupsProps) {
  const [view, setView] = useApplicantView();
  const selection = useCompareSelection(projectId, applicants);
  const [comparing, setComparing] = useState(false);
  // Nothing left to compare (cleared, declined from the modal, another project): the modal closes for good.
  if (comparing && selection.selected.length === 0) setComparing(false);
  const allGroups = groupApplicants(applicants);
  const groups = groupApplicants(applyApplicantView(applicants, view));
  const invited = <ProjectInvitationsSection projectId={projectId} />;

  if (allGroups.length === 0) {
    return (
      <div className="flex flex-col gap-10">
        <NoApplicants projectStatus={projectStatus} />
        {invited}
      </div>
    );
  }

  const first = groups.filter((group) => BEFORE_INVITED.has(group.status));
  const rest = groups.filter((group) => !BEFORE_INVITED.has(group.status));
  const section = (group: ApplicantGroup<RankedApplicant>) => (
    <GroupSection key={group.status} group={group} selection={isComparable(group) ? selection : undefined} />
  );
  return (
    <div className="flex flex-col gap-6">
      <ApplicantToolbar view={view} onChange={setView} />
      {groups.length === 0 ? (
        <div className="flex flex-col gap-10">
          <NoVerifiedApplicants onClear={() => setView({ ...view, verifiedOnly: false })} />
          {invited}
        </div>
      ) : (
        <div className="flex flex-col gap-10">
          {first.map(section)}
          {invited}
          {rest.map(section)}
        </div>
      )}
      {selection.selected.length > 0 && (
        <CompareBar
          selected={selection.selected}
          hint={selection.hint}
          onCompare={() => setComparing(true)}
          onClear={selection.clear}
        />
      )}
      <CompareModal open={comparing} applicants={selection.selected} onClose={() => setComparing(false)} />
    </div>
  );
}
