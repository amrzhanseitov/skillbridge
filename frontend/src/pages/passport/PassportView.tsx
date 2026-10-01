import type { SkillPassport, StudentVisibility } from '../../api/types';
import { PageContainer } from '../../components/layout/PageContainer';
import { DiscoveryNudge } from './DiscoveryNudge';
import { EvidenceSection } from './EvidenceSection';
import { PassportHeader } from './PassportHeader';
import { VerifiedSkillsCard } from './VerifiedSkillsCard';

interface PassportViewProps {
  readonly passport: SkillPassport;
  /** The signed-in student looking at their own passport (shows sharing and "browse projects" nudges). */
  readonly isOwner: boolean;
  /** The owner's settings (loaded for the owner only): "Visible to" and the discovery nudge. */
  readonly visibility?: StudentVisibility | null;
}

/** Shared presentation of a Skill Passport for the owner (/passport) and the public page (/students/:id/passport). */
export function PassportView({ passport, isOwner, visibility = null }: PassportViewProps) {
  const hasVerifiedSkills = passport.verifiedSkills.length > 0;
  return (
    <>
      <PassportHeader profile={passport.profile} verified={hasVerifiedSkills} isOwner={isOwner} visibility={visibility} />
      {/* Figma passport-content: 48/64/80 padding, 520px skills column + fluid evidence column, 32px gap. */}
      <PageContainer className="flex flex-col gap-8 pt-12 pb-20">
        {isOwner && visibility && (
          <DiscoveryNudge studentId={passport.profile.id} visibility={visibility} hasVerifiedSkills={hasVerifiedSkills} />
        )}
        <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
          <VerifiedSkillsCard
            skills={passport.verifiedSkills}
            isOwner={isOwner}
            className="lg:w-[400px] lg:shrink-0 xl:w-[520px]"
          />
          <EvidenceSection items={passport.completedProjects} isOwner={isOwner} className="min-w-0 flex-1" />
        </div>
      </PageContainer>
    </>
  );
}
