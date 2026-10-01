import type { ProjectSummary } from '../../api/types';
import { VerifiedTag } from '../../components/ui/Badges';
import { CompanyLogo } from '../../components/ui/Avatar';

/** Compact "which project is this about" box used at the top of the row dialogs. */
export function ProjectSummaryLine({ project }: { readonly project: ProjectSummary }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-line bg-page p-3">
      <CompanyLogo company={project.company} size={36} />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="truncate text-14 font-semibold text-navy">{project.title}</p>
        <div className="flex items-center gap-1.5">
          <span className="text-13 font-medium text-body">{project.company.name}</span>
          {project.company.isVerified && <VerifiedTag />}
        </div>
      </div>
    </div>
  );
}
