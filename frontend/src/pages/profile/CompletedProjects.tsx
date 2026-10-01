import { ArrowRight, FolderCheck, Search } from 'lucide-react';
import { useId, useState } from 'react';
import { Link } from 'react-router';
import type { CompletedProjectEvidence } from '../../api/types';
import { CompanyLogo } from '../../components/ui/Avatar';
import { ButtonLink } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { formatWeeksLower } from '../../lib/format';
import { CertificateLink } from '../verify/widgets';
import { DeliverablesModal } from './DeliverablesModal';
import { EmptyPrompt, SkillChipList } from './profileUi';

function CompletedPill() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success-bg px-2.5 py-1 text-12 font-semibold text-success-ink">
      <span aria-hidden className="size-1.5 rounded-full bg-success" />
      Completed
    </span>
  );
}

interface ProjectCardProps {
  readonly evidence: CompletedProjectEvidence;
  readonly onOpen: (evidence: CompletedProjectEvidence) => void;
}

function CompletedProjectCard({ evidence, onOpen }: ProjectCardProps) {
  const titleId = useId();
  const { project, company, review } = evidence;
  // Show what the company verified; fall back to the project's skills for older reviews.
  const skills = review.verifiedSkills.length > 0 ? review.verifiedSkills : project.skills;

  return (
    <li>
      <Card className="flex flex-col gap-4 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <CompanyLogo company={company} size={24} />
            <span className="truncate text-14 font-semibold text-body">{company.name}</span>
          </div>
          <CompletedPill />
        </div>
        <div className="flex flex-col gap-1.5">
          <h3 id={titleId} className="text-18 font-bold text-navy">
            <Link to={`/projects/${encodeURIComponent(project.id)}`} className="hover:underline">
              {project.title}
            </Link>
          </h3>
          <p className="text-13 text-muted">
            Completed in {formatWeeksLower(project.durationWeeks)} • Verified on SkillBridge
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3.5">
          <SkillChipList skills={skills} label="Verified skills" className="gap-1.5" />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <CertificateLink code={review.certificateCode} />
            <button
              type="button"
              onClick={() => onOpen(evidence)}
              aria-describedby={titleId}
              className="inline-flex items-center gap-1 rounded text-13 font-semibold text-navy hover:underline"
            >
              View Deliverables
              <ArrowRight nonScalingStroke className="size-3.5" aria-hidden />
            </button>
          </div>
        </div>
      </Card>
    </li>
  );
}

interface CompletedProjectsProps {
  readonly projects: readonly CompletedProjectEvidence[];
  readonly isOwner: boolean;
}

export function CompletedProjects({ projects, isOwner }: CompletedProjectsProps) {
  const [selected, setSelected] = useState<CompletedProjectEvidence | null>(null);
  const [open, setOpen] = useState(false);

  const openDeliverables = (evidence: CompletedProjectEvidence) => {
    setSelected(evidence);
    setOpen(true);
  };

  return (
    <section className="flex flex-col gap-4" aria-labelledby="completed-projects-title">
      <h2 id="completed-projects-title" className="text-20 font-extrabold text-navy">
        Completed Projects
      </h2>
      {projects.length > 0 ? (
        <ul className="flex flex-col gap-4">
          {projects.map((evidence) => (
            <CompletedProjectCard key={evidence.applicationId} evidence={evidence} onOpen={openDeliverables} />
          ))}
        </ul>
      ) : (
        <Card className="p-5 sm:p-6">
          <EmptyPrompt
            icon={<FolderCheck nonScalingStroke className="size-4" aria-hidden />}
            title="No completed projects yet"
            description={
              isOwner
                ? 'Apply to a micro-project, deliver the work and get reviewed by the company.'
                : 'Reviewed projects will appear here once this student completes them.'
            }
            action={
              isOwner ? (
                <ButtonLink
                  to="/projects"
                  variant="outline"
                  size="sm"
                  icon={<Search nonScalingStroke className="size-3.5" aria-hidden />}
                >
                  Browse projects
                </ButtonLink>
              ) : undefined
            }
          />
        </Card>
      )}
      {selected && <DeliverablesModal evidence={selected} open={open} onClose={() => setOpen(false)} />}
    </section>
  );
}
