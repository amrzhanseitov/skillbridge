import { FolderGit2, Globe, MapPin, Pen, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router';
import type { StudentProfile, StudentVisibility } from '../../api/types';
import { PageContainer } from '../../components/layout/PageContainer';
import { Avatar } from '../../components/ui/Avatar';
import { ButtonLink } from '../../components/ui/Button';
import { isHttpUrl } from '../../lib/url';
import { CompanyViewerActions, OpenToProjectsPill, VisibleToLink } from './HeaderBadges';
import { displayUrl } from './profileFormat';
import { editProfilePath } from './profileLinks';

interface HeaderMetaProps {
  readonly profile: StudentProfile;
  readonly isOwner: boolean;
}

interface ProfileHeaderProps extends HeaderMetaProps {
  /** The owner's settings (own profile only): shows "Visible to: …" next to Edit Profile. */
  readonly visibility?: StudentVisibility | null;
}

function HeaderMeta({ profile, isOwner }: HeaderMetaProps) {
  const headline = profile.headline.trim();
  const location = profile.location.trim();

  if (!headline && !location) {
    if (!isOwner) return null;
    return (
      <Link
        to={editProfilePath('headline')}
        className="text-14 font-medium text-muted underline-offset-4 hover:text-white hover:underline"
      >
        Add a headline and location
      </Link>
    );
  }

  return (
    <div className="flex flex-col items-start gap-1.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4">
      {headline && <p className="text-16 font-medium text-muted">{headline}</p>}
      {headline && location && <span aria-hidden className="hidden size-1 rounded-full bg-muted sm:block" />}
      {location && (
        <p className="flex items-center gap-1 text-14 text-muted">
          <MapPin nonScalingStroke className="size-3.5 shrink-0" aria-hidden />
          <span className="sr-only">Location: </span>
          {location}
        </p>
      )}
    </div>
  );
}

interface ExternalProfileLink {
  readonly label: string;
  readonly url: string;
  readonly icon: LucideIcon;
}

/** Portfolio / GitHub links (not in Figma — shown only when the student added them). */
function HeaderLinks({ profile }: { readonly profile: StudentProfile }) {
  const links: readonly ExternalProfileLink[] = [
    { label: 'Portfolio', url: profile.portfolioUrl.trim(), icon: Globe },
    { label: 'GitHub', url: profile.githubUrl.trim(), icon: FolderGit2 },
  ].filter((link) => isHttpUrl(link.url));
  if (links.length === 0) return null;
  return (
    <ul className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-0.5" aria-label="Links">
      {links.map(({ label, url, icon: Icon }) => (
        <li key={label} className="flex min-w-0">
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${label}: ${displayUrl(url)} (opens in a new tab)`}
            className="flex min-w-0 items-center gap-1.5 text-13 font-medium text-white/80 underline-offset-4 hover:text-white hover:underline"
          >
            <Icon nonScalingStroke className="size-3.5 shrink-0" aria-hidden />
            <span className="truncate">{displayUrl(url)}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function OwnerActions({ visibility }: { readonly visibility: StudentVisibility | null | undefined }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3 self-start sm:self-auto">
      {visibility && <VisibleToLink visibility={visibility.profileVisibility} />}
      <ButtonLink
        to={editProfilePath()}
        variant="inverse"
        size="md"
        icon={<Pen nonScalingStroke className="size-3.5" aria-hidden />}
      >
        Edit Profile
      </ButtonLink>
    </div>
  );
}

/**
 * Full-bleed navy band: 96px avatar, 28/800 name (+ "Open to projects" pill), headline • location; "Edit Profile"
 * and "Visible to" for the owner, Shortlist / Invite for company viewers.
 */
export function ProfileHeader({ profile, isOwner, visibility }: ProfileHeaderProps) {
  return (
    <section className="bg-navy" aria-label="Profile summary">
      <PageContainer className="flex flex-col gap-6 py-10 sm:flex-row sm:items-center sm:justify-between sm:py-12">
        <div className="flex min-w-0 flex-col items-start gap-5 sm:flex-row sm:items-center sm:gap-6">
          <Avatar name={profile.fullName} src={profile.avatarUrl} size={96} />
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h1 className="text-28 font-extrabold break-words text-white">{profile.fullName}</h1>
              {profile.discoverable && <OpenToProjectsPill availability={profile.availability} />}
            </div>
            <HeaderMeta profile={profile} isOwner={isOwner} />
            <HeaderLinks profile={profile} />
          </div>
        </div>
        {isOwner ? <OwnerActions visibility={visibility} /> : <CompanyViewerActions student={profile} />}
      </PageContainer>
    </section>
  );
}
