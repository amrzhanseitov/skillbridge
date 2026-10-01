import { Link } from 'react-router';
import type { RankedApplicant } from '../../../api/types';
import { Avatar } from '../../../components/ui/Avatar';
import { Chip } from '../../../components/ui/Badges';
import { Card } from '../../../components/ui/Card';
import { MatchPill } from '../../../components/ui/MatchPill';
import { SkillEvidenceList } from '../../../components/ui/SkillEvidenceList';
import { cn } from '../../../lib/cn';
import { ShortlistNotePreview, ShortlistToggle } from '../../talent/widgets';
import { SkillTagList } from '../shared/SkillTagList';
import { ApplicantFooter } from './ApplicantFooter';
import { ApplicantStatusPill, SignalsLine } from './ApplicantSignals';
import { ClampedText } from './ClampedText';
import { CompareCheckbox, type CompareControl } from './CompareCheckbox';

function RequiredSkills({ applicant }: { readonly applicant: RankedApplicant }) {
  const { match } = applicant.signals;
  if (!match) return <SkillTagList skills={applicant.student.skills} max={5} label={`${applicant.student.fullName}'s skills`} />;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-12 font-semibold text-muted">Required skills</p>
      <SkillEvidenceList skills={match.skills} label={`Required skills: ${applicant.student.fullName}`} />
    </div>
  );
}

interface ApplicantCardProps {
  readonly applicant: RankedApplicant;
  /** Given for cards that can be compared (new applications and work in progress). */
  readonly compare?: CompareControl;
}

/**
 * Applicant card on the manage page: who they are, the evidence behind them (rating, verified projects, availability
 * and the required skills), why they applied, and what to do next. The match pill shows for new applications only.
 */
export function ApplicantCard({ applicant, compare }: ApplicantCardProps) {
  const { student } = applicant;
  const subtitle = [student.university, student.headline].filter(Boolean).join(' · ');
  return (
    <Card className={cn('group/card flex h-full flex-col gap-4 p-[23px]', compare?.selected && 'ring-[1.5px] ring-navy')}>
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-[200px] flex-1 items-start gap-3">
          <Avatar name={student.fullName} src={student.avatarUrl} size={44} />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <Link
                to={`/students/${encodeURIComponent(student.id)}/passport`}
                className="w-fit max-w-full text-16 font-bold break-words text-navy hover:underline"
              >
                {student.fullName}
              </Link>
              {applicant.source === 'invitation' && <Chip>Invited</Chip>}
            </div>
            {subtitle && <p className="truncate text-13 text-muted">{subtitle}</p>}
            <SignalsLine signals={applicant.signals} />
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {compare && <CompareCheckbox name={student.fullName} control={compare} />}
          {applicant.status === 'applied' && <MatchPill match={applicant.signals.match} audience="company" />}
          <ApplicantStatusPill applicant={applicant} />
          <ShortlistToggle studentId={student.id} studentName={student.fullName} variant="icon" />
        </div>
      </div>
      <RequiredSkills applicant={applicant} />
      <ShortlistNotePreview studentId={student.id} />
      {applicant.motivation.trim() && <ClampedText text={applicant.motivation.trim()} />}
      <div className="mt-auto border-t border-line pt-4">
        <ApplicantFooter applicant={applicant} />
      </div>
    </Card>
  );
}
