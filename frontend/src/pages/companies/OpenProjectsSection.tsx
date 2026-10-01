import { FolderOpen } from 'lucide-react';
import { useId } from 'react';
import type { ProjectSummary } from '../../api/types';
import { ButtonLink } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/PageState';
import { ProjectCard } from '../../components/ui/ProjectCard';
import { OUTLINE_STROKE } from '../../lib/figma';
import { CARD, SECTION_TITLE } from './layout';

interface OpenProjectsSectionProps {
  readonly companyName: string;
  /** Newest first, at most 12 (the API's limit). */
  readonly projects: readonly ProjectSummary[];
  /** Every open listing of the company (may exceed the ones listed). */
  readonly total: number;
}

/** Marketplace grid of the company's open listings (3 → 2 → 1 columns), or an empty state. */
export function OpenProjectsSection({ companyName, projects, total }: OpenProjectsSectionProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={headingId} className={SECTION_TITLE}>
          Open projects
        </h2>
        {total > projects.length && projects.length > 0 && (
          <p className="text-13 text-muted">
            Showing the {projects.length} newest of {total}
          </p>
        )}
      </div>
      {projects.length > 0 ? (
        <ul className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <li key={project.id} className="min-w-0">
              <ProjectCard project={project} />
            </li>
          ))}
        </ul>
      ) : (
        <div className={CARD}>
          <EmptyState
            icon={<FolderOpen className="size-6" aria-hidden />}
            title="No open projects right now"
            description={`${companyName} has no listings open for applications. Find other projects in the marketplace.`}
            action={
              <ButtonLink to="/projects" variant="outline" size="md" className={OUTLINE_STROKE}>
                Browse marketplace
              </ButtonLink>
            }
          />
        </div>
      )}
    </section>
  );
}
