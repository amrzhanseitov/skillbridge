import { FolderPlus, Plus } from 'lucide-react';
import type { CompanyProjectRow } from '../../../api/types';
import { ButtonLink } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { EmptyState } from '../../../components/ui/PageState';
import { PostingRow } from './PostingRow';

interface PostingsCardProps {
  readonly title: string;
  readonly projects: readonly CompanyProjectRow[];
}

/** Figma active-projects-table: 24px padding (23px + stroke), 16px gap, 18/700 title. */
function PostingsCard({ title, projects }: PostingsCardProps) {
  return (
    <Card className="flex flex-col gap-4 p-[23px]">
      <h2 className="text-18 font-bold text-navy">{title}</h2>
      <ul className="@container flex flex-col">
        {projects.map((project, index) => (
          <PostingRow key={project.id} project={project} isLast={index === projects.length - 1} />
        ))}
      </ul>
    </Card>
  );
}

export function ActivePostingsCard({ projects }: { readonly projects: readonly CompanyProjectRow[] }) {
  if (projects.length > 0) return <PostingsCard title="Active Project Postings" projects={projects} />;
  return (
    <Card className="flex flex-col gap-4 p-[23px]">
      <h2 className="text-18 font-bold text-navy">Active Project Postings</h2>
      <EmptyState
        icon={<FolderPlus strokeWidth={2} nonScalingStroke className="size-6" aria-hidden />}
        title="Publish your first micro-project"
        description="Open listings appear here with their applicants, so you can review them in one place."
        action={
          <ButtonLink to="/company/projects/new" size="sm" icon={<Plus strokeWidth={2} nonScalingStroke className="size-4" aria-hidden />}>
            Create New Project
          </ButtonLink>
        }
      />
    </Card>
  );
}

/** Closed listings stay reachable (to review late submissions or reopen them). Hidden when there are none. */
export function ClosedPostingsCard({ projects }: { readonly projects: readonly CompanyProjectRow[] }) {
  const closed = projects.filter((project) => project.status === 'closed');
  if (closed.length === 0) return null;
  return <PostingsCard title="Closed Listings" projects={closed} />;
}
