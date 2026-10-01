import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { CircleCheck, ListChecks } from 'lucide-react';
import { projectsApi } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import type { ProjectDetails } from '../../api/types';
import { Spinner } from '../../components/ui/PageState';

/** Reminder of what the company expects, fetched from the project details (shown above the submission form). */
export function DeliverablesChecklist({ projectId }: { readonly projectId: string }) {
  const query = useQuery({ queryKey: qk.project(projectId), queryFn: () => projectsApi.get(projectId) });

  return (
    <section aria-label="Expected deliverables" className="flex flex-col gap-3 rounded-lg border border-line bg-page p-4">
      <h3 className="flex items-center gap-2 text-12 font-semibold tracking-[0.5px] text-muted uppercase">
        <ListChecks className="size-4" aria-hidden />
        Expected deliverables
      </h3>
      <ChecklistBody query={query} />
    </section>
  );
}

function ChecklistBody({ query }: { readonly query: UseQueryResult<ProjectDetails> }) {
  if (query.isPending) {
    return (
      <div className="flex items-center gap-2 text-13 text-body">
        <Spinner className="size-4" label="Loading deliverables" />
        Loading the project brief…
      </div>
    );
  }
  if (query.isError) {
    return (
      <p className="text-13 leading-[1.5] text-body">
        We couldn't load the expected deliverables. You can still submit your work.
      </p>
    );
  }
  const { deliverables } = query.data;
  if (deliverables.length === 0) {
    return <p className="text-13 leading-[1.5] text-body">The company did not list specific deliverables for this project.</p>;
  }
  return (
    <ul className="flex flex-col gap-2.5">
      {deliverables.map((item) => (
        <li key={item} className="flex items-start gap-2.5 text-14 leading-[1.45] text-ink">
          <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
          {item}
        </li>
      ))}
    </ul>
  );
}
