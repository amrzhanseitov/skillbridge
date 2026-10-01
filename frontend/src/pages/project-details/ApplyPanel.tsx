import { MailOpen } from 'lucide-react';
import { useState } from 'react';
import type { ApplicationStatus, ProjectDetails } from '../../api/types';
import { useAuth } from '../../auth/useAuth';
import { StatusPill } from '../../components/ui/Badges';
import { Button, ButtonLink } from '../../components/ui/Button';
import { todayIso } from '../../lib/format';
import { OUTLINE_STROKE } from '../marketplace/figma';
import { ApplyModal } from './ApplyModal';
import { applicationHelperText, loginPathFor, resolveApplyState } from './applyState';

function ApplicationStatusBlock({ status }: { readonly status: ApplicationStatus }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="sr-only">Application status:</span>
        <StatusPill status={status} />
        <p className="text-14 leading-[1.5] text-body">{applicationHelperText(status)}</p>
      </div>
      <ButtonLink to="/my-projects" variant="outline" size="xl" fullWidth className={OUTLINE_STROKE}>
        View in My Projects
      </ButtonLink>
    </div>
  );
}

/** A pending invitation replaces Apply: the banner above (T2) or My Projects → Invitations answers it. */
function InvitedNote({ companyName }: { readonly companyName: string }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="flex items-start gap-2.5 text-14 leading-[1.5] text-body">
        <MailOpen nonScalingStroke className="mt-0.5 size-4 shrink-0 text-info-ink" aria-hidden />
        <span>
          <span className="font-semibold text-navy">{companyName} invited you</span> to this project. Accept or decline
          the invitation to continue.
        </span>
      </p>
      <ButtonLink to="/my-projects?tab=invitations" variant="outline" size="xl" fullWidth className={OUTLINE_STROKE}>
        View invitation
      </ButtonLink>
    </div>
  );
}

function ApplyButton({ project }: { readonly project: ProjectDetails }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="xl" fullWidth onClick={() => setOpen(true)} aria-haspopup="dialog">
        Apply Now
      </Button>
      <ApplyModal open={open} onClose={() => setOpen(false)} project={project} />
    </>
  );
}

/** The action area under the stats (Figma apply-btn: 47px, radius 8, navy, 16/600), per viewer and project state. */
export function ApplyPanel({ project }: { readonly project: ProjectDetails }) {
  const { user, isLoading } = useAuth();
  const state = resolveApplyState(isLoading ? undefined : (user ?? null), project, todayIso());

  switch (state.kind) {
    case 'loading':
      return <div aria-hidden className="h-[47px] animate-pulse rounded-lg bg-subtle" />;
    case 'anonymous':
      return (
        <ButtonLink to={loginPathFor(project.id)} size="xl" fullWidth>
          Apply Now
        </ButtonLink>
      );
    case 'apply':
      return <ApplyButton project={project} />;
    case 'applied':
      return <ApplicationStatusBlock status={state.status} />;
    case 'invited':
      return <InvitedNote companyName={project.company.name} />;
    case 'owner':
      return (
        <ButtonLink to={`/company/projects/${encodeURIComponent(project.id)}`} size="xl" fullWidth>
          Manage applicants
        </ButtonLink>
      );
    case 'company':
      return (
        <div className="flex flex-col gap-3">
          <Button size="xl" fullWidth disabled aria-describedby="company-apply-note">
            Apply Now
          </Button>
          <p id="company-apply-note" className="text-center text-13 text-muted">
            Company accounts can't apply to projects
          </p>
        </div>
      );
    case 'closed':
      return (
        <Button size="xl" fullWidth disabled>
          Applications closed
        </Button>
      );
  }
}
