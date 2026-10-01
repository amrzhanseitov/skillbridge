import { Link2, Shield, ShieldCheck } from 'lucide-react';
import type { StudentProfile, StudentVisibility } from '../../api/types';
import { PageContainer } from '../../components/layout/PageContainer';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { PlainText } from '../../components/ui/PlainText';
import { cn } from '../../lib/cn';
import { CompanyViewerActions, OpenToProjectsPill, VisibleToLink } from '../profile/HeaderBadges';
import { copyPassportLink } from './copyPassportLink';

interface PassportHeaderProps {
  readonly profile: StudentProfile;
  /** True once at least one skill has been verified by a company. */
  readonly verified: boolean;
  readonly isOwner: boolean;
  /** The owner's settings: "Visible to: Everyone" next to Copy public link. */
  readonly visibility?: StudentVisibility | null;
}

/** "University • Degree"; falls back to the headline when no education is filled in. */
function educationLine(profile: StudentProfile): string {
  const parts = [profile.university, profile.degree].map((part) => part.trim()).filter(Boolean);
  return parts.length > 0 ? parts.join(' • ') : profile.headline.trim();
}

/**
 * Full-bleed navy band (Figma profile-header-card): 96px avatar, 32px gap, name 28/800 white + status pill (and
 * "Open to projects" while discoverable), education 16px muted, bio 14px/1.5 muted (max 800px). Owners also get
 * "Visible to" and "Copy public link"; company viewers get Shortlist and Invite.
 */
export function PassportHeader({ profile, verified, isOwner, visibility = null }: PassportHeaderProps) {
  const education = educationLine(profile);
  const bio = profile.about.trim();
  return (
    <header className="bg-navy">
      <PageContainer className="flex flex-col items-start gap-6 py-12 sm:flex-row sm:items-center sm:gap-8">
        <Avatar name={profile.fullName} src={profile.avatarUrl} size={96} />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h1 className="text-28 leading-[34px] font-extrabold break-words text-white">{profile.fullName}</h1>
            <PassportStatusPill verified={verified} />
            {profile.discoverable && <OpenToProjectsPill availability={profile.availability} />}
          </div>
          {education && <p className="text-16 leading-[19px] text-muted">{education}</p>}
          {bio && (
            <PlainText
              as="p"
              text={bio}
              className="max-w-[800px] text-14 leading-[1.5] text-muted"
              linkClassName="text-white/90 hover:text-white"
            />
          )}
        </div>
        {isOwner ? (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            {visibility && <VisibleToLink visibility={visibility.profileVisibility} />}
            <Button
              variant="inverse"
              size="md"
              icon={<Link2 className="size-4" aria-hidden />}
              onClick={() => void copyPassportLink(profile.id)}
            >
              Copy public link
            </Button>
          </div>
        ) : (
          <CompanyViewerActions student={profile} />
        )}
      </PageContainer>
    </header>
  );
}

/** Green "VERIFIED STUDENT PASSPORT" pill (12/700, 14px shield-check), or a neutral translucent one before any verification. */
function PassportStatusPill({ verified }: { readonly verified: boolean }) {
  const Icon = verified ? ShieldCheck : Shield;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-12 leading-[15px] font-bold whitespace-nowrap uppercase',
        verified ? 'bg-success-bg text-success-ink' : 'bg-white/10 text-white',
      )}
    >
      <Icon size={14} nonScalingStroke aria-hidden />
      {verified ? 'Verified Student Passport' : 'Passport in progress'}
    </span>
  );
}
