import { Lock, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router';
import type { MessageThread, ThreadCounterpart, UserRole } from '../../api/types';
import { Avatar, CompanyLogo } from '../../components/ui/Avatar';
import { Chip } from '../../components/ui/Badges';
import { cn } from '../../lib/cn';

/** Small building blocks shared by the ConversationDrawer and the /messages conversation pane. */

export const SAFETY_HINT = 'Never share passwords or pay to get a project.';

interface CounterpartAvatarProps {
  readonly counterpart: ThreadCounterpart;
  readonly size?: number;
}

/** Company logo (square) for a company counterpart, round avatar for a student. */
export function CounterpartAvatar({ counterpart, size = 40 }: CounterpartAvatarProps) {
  if (counterpart.company) return <CompanyLogo company={counterpart.company} size={size} />;
  return <Avatar name={counterpart.name} src={counterpart.avatarUrl} size={size} />;
}

/** "Not verified yet": neutral chip for companies that are not verified (never an alarming "Unverified"). */
export function NotVerifiedChip({ counterpart }: { readonly counterpart: ThreadCounterpart }) {
  if (!counterpart.company || counterpart.company.isVerified) return null;
  return <Chip className="bg-subtle text-body">Not verified yet</Chip>;
}

/** Counterpart name (linking to the student's profile for companies) plus the verification chip. */
export function CounterpartTitle({ counterpart }: { readonly counterpart: ThreadCounterpart }) {
  const name = counterpart.studentId ? (
    <Link to={`/students/${counterpart.studentId}`} className="truncate hover:underline hover:underline-offset-2">
      {counterpart.name}
    </Link>
  ) : (
    <span className="truncate">{counterpart.name}</span>
  );
  return (
    <>
      {name}
      <NotVerifiedChip counterpart={counterpart} />
    </>
  );
}

/** "About UI Redesign for checkout", linking to the project page of the viewer's side. */
export function ProjectLine({ thread, viewerRole }: { readonly thread: MessageThread; readonly viewerRole: UserRole }) {
  const to = viewerRole === 'company' ? `/company/projects/${thread.project.id}` : `/projects/${thread.project.id}`;
  return (
    <>
      About{' '}
      <Link to={to} className="font-medium text-navy hover:underline hover:underline-offset-2">
        {thread.project.title}
      </Link>
    </>
  );
}

/** Static safety hint for students (companies are not verified by default). */
export function SafetyHint({ className }: { readonly className?: string }) {
  return (
    <p className={cn('flex items-center gap-1.5 text-12 leading-[1.4] text-muted', className)}>
      <ShieldCheck className="size-3.5 shrink-0" aria-hidden />
      {SAFETY_HINT}
    </p>
  );
}

/** Gray banner in place of the composer when the thread is read-only. */
export function ReadOnlyBanner({ reason }: { readonly reason: string }) {
  return (
    <div role="status" className="flex items-start gap-2.5 rounded-lg bg-subtle px-4 py-3 text-13 leading-[1.5] text-body">
      <Lock className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
      <span>{reason}</span>
    </div>
  );
}
