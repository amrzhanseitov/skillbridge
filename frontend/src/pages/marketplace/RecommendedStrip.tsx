import { useQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { projectsApi } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import type { RecommendedProject } from '../../api/types';
import { ProjectCard } from './ProjectCard';

/** The strip shows at most this many cards. */
export const RECOMMENDED_COUNT = 3;
const RECOMMENDED_STALE_MS = 60_000;

/** Recommendations for the signed-in student; only fetched while the strip may show. */
export function useRecommendations(enabled: boolean): readonly RecommendedProject[] {
  const query = useQuery({
    queryKey: qk.recommended(RECOMMENDED_COUNT),
    queryFn: () => projectsApi.recommended(RECOMMENDED_COUNT),
    enabled,
    staleTime: RECOMMENDED_STALE_MS,
  });
  // Non-critical: while loading or on error the strip simply does not show.
  return enabled ? (query.data ?? []) : [];
}

/**
 * "Recommended for you": up to 3 ProjectCards (with the student's match). A horizontal snap row on phones and
 * tablets, the marketplace's 3-column grid from lg. "See all" jumps to the full list (sort stays "Newest").
 */
export function RecommendedStrip({ projects }: { readonly projects: readonly RecommendedProject[] }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-5">
      <div className="flex items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id={headingId} className="text-20 font-extrabold text-navy">
            Recommended for you
          </h2>
          <p className="text-14 leading-[1.5] text-body">Based on your skills and company-verified work</p>
        </div>
        <a
          href="#all-projects"
          aria-label="See all projects"
          className="shrink-0 rounded-md py-1 text-14 font-semibold whitespace-nowrap text-navy underline-offset-4 hover:underline"
        >
          See all
        </a>
      </div>
      <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 sm:-mx-8 sm:scroll-px-8 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-6 lg:overflow-visible lg:px-0 lg:pb-0">
        {projects.map((project) => (
          <li key={project.id} className="grid w-[min(300px,85vw)] shrink-0 snap-start sm:w-[340px] lg:w-auto">
            <ProjectCard project={project} />
          </li>
        ))}
      </ul>
    </section>
  );
}
