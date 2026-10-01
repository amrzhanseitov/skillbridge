import { Inbox } from 'lucide-react';
import { Link } from 'react-router';
import type { RankedApplicant } from '../../../api/types';
import { Chip } from '../../../components/ui/Badges';
import { Card } from '../../../components/ui/Card';
import { MatchPill } from '../../../components/ui/MatchPill';
import { EmptyState } from '../../../components/ui/PageState';
import { SkillEvidenceList } from '../../../components/ui/SkillEvidenceList';
import { statusLabel } from '../../../lib/format';
import { ApplicantDecision } from '../shared/ApplicantDecision';
import { SkillTagList } from '../shared/SkillTagList';

/** Inner applicant card (Figma applicant-N: #F8FAFC fill, 1px border, radius 8, 16px padding, 12px gap). */
function RecentApplicant({ applicant }: { readonly applicant: RankedApplicant }) {
  const { student, project, signals } = applicant;
  return (
    <li className="flex flex-col gap-3 rounded-lg border border-line bg-page p-[15px]">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-[140px] flex-1 flex-col gap-0.5">
          <Link
            to={`/students/${encodeURIComponent(student.id)}/passport`}
            className="truncate text-14 font-bold text-navy hover:underline"
          >
            {student.fullName}
          </Link>
          <span className="truncate text-12 text-muted">{student.university || student.headline || 'Student'}</span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <MatchPill match={signals.match} audience="company" size="sm" />
          <Chip>{statusLabel(applicant.status, 'company')}</Chip>
        </div>
      </div>
      <p className="truncate text-12 text-muted">
        Applied to{' '}
        <Link to={`/company/projects/${encodeURIComponent(project.id)}`} className="font-medium text-body hover:text-navy hover:underline">
          {project.title}
        </Link>
      </p>
      {signals.match ? (
        <SkillEvidenceList skills={signals.match.skills} max={3} label={`Required skills: ${student.fullName}`} />
      ) : (
        <SkillTagList skills={student.skills} max={3} label={`${student.fullName}'s skills`} />
      )}
      <ApplicantDecision applicant={applicant} />
    </li>
  );
}

interface RecentApplicantsCardProps {
  readonly applicants: readonly RankedApplicant[];
}

/** Right column of the console (Figma recent-apps-card: fixed 480px, 24px padding, 16px gaps). */
export function RecentApplicantsCard({ applicants }: RecentApplicantsCardProps) {
  return (
    <Card className="flex w-full flex-col gap-4 p-[23px]">
      <h2 className="text-18 font-bold text-navy">Recent Applicants</h2>
      {applicants.length === 0 ? (
        <EmptyState
          icon={<Inbox strokeWidth={2} nonScalingStroke className="size-6" aria-hidden />}
          title="No new applications yet"
          description="When students apply to your open listings, you can accept or decline them right here."
        />
      ) : (
        <ul className="flex flex-col gap-4">
          {applicants.map((applicant) => (
            <RecentApplicant key={applicant.id} applicant={applicant} />
          ))}
        </ul>
      )}
    </Card>
  );
}
