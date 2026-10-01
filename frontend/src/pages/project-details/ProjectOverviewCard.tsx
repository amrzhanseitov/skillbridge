import type { ProjectDetails } from '../../api/types';
import { Tag } from '../../components/ui/Badges';
import { PlainText } from '../../components/ui/PlainText';
import { cn } from '../../lib/cn';
import { DETAILS_CARD } from './layout';

type OverviewProject = Pick<ProjectDetails, 'title' | 'category' | 'description' | 'skills'>;

/** Figma main-info-card: padding 32, gap 24 — category, 32/800 title, divider, overview, required skills. */
export function ProjectOverviewCard({ project }: { readonly project: OverviewProject }) {
  return (
    <section aria-labelledby="project-title" className={cn(DETAILS_CARD, 'flex flex-col gap-6 p-[23px] sm:p-[31px]')}>
      <header className="flex flex-col gap-3">
        {/* Spec says "Letter spacing=100%", but the Figma layer (152px wide) and PNG match 0 tracking, not 1px. */}
        {project.category && (
          <p className="text-13 font-semibold text-muted uppercase">{project.category}</p>
        )}
        <h1 id="project-title" className="text-24 leading-[1.25] font-extrabold text-navy wrap-anywhere sm:text-32">
          {project.title}
        </h1>
      </header>
      <div className="h-px bg-line" aria-hidden />
      <div className="flex flex-col gap-3">
        <h2 className="text-18 font-bold text-navy">Project Overview</h2>
        <PlainText as="p" text={project.description} className="text-15 leading-[1.6] text-body wrap-anywhere" />
      </div>
      {project.skills.length > 0 && (
        <div className="flex flex-col gap-3">
          <h2 className="text-16 font-bold text-navy">Required Skills</h2>
          <ul className="flex flex-wrap gap-2" aria-label="Required skills">
            {project.skills.map((skill) => (
              <li key={skill} className="flex">
                <Tag>{skill}</Tag>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
