import type { StudentProfilePayload } from '../../api/types';
import { PageContainer } from '../../components/layout/PageContainer';
import { CompletedProjects } from './CompletedProjects';
import { ProfileHeader } from './ProfileHeader';
import { AboutCard, EducationCard, SkillsCard } from './ProfileInfoCards';
import { passportPath } from './profileLinks';
import { ProfileCompletionCard, ProfileStatsCard } from './ProfileSidebar';
import { VerifiedSkillsCard } from './VerifiedSkillsCard';

interface ProfileViewProps {
  readonly data: StudentProfilePayload;
  /** Own profile: edit button, completion meter and prompts for empty sections. */
  readonly isOwner: boolean;
}

/**
 * Figma "student-profile": navy header band, then a fluid left column and a 400px right column
 * (32px gap, 48px top / 80px bottom padding). Columns stack under `lg`, with the summary first.
 */
export function ProfileView({ data, isOwner }: ProfileViewProps) {
  const { profile, stats, completion, visibility, verifiedSkills, completedProjects } = data;
  return (
    <div className="flex flex-col">
      <ProfileHeader profile={profile} isOwner={isOwner} visibility={visibility} />
      <PageContainer className="flex flex-col gap-6 pt-8 pb-16 sm:pt-12 sm:pb-20 lg:flex-row lg:items-start lg:gap-8">
        <div className="flex min-w-0 flex-1 flex-col gap-6">
          <AboutCard profile={profile} isOwner={isOwner} />
          <EducationCard profile={profile} isOwner={isOwner} />
          <SkillsCard profile={profile} isOwner={isOwner} />
          <VerifiedSkillsCard skills={verifiedSkills} isOwner={isOwner} />
          <CompletedProjects projects={completedProjects} isOwner={isOwner} />
        </div>
        <aside
          aria-label="Profile overview"
          className="order-first flex flex-col gap-6 lg:order-none lg:w-[340px] lg:shrink-0 xl:w-[400px]"
        >
          <ProfileStatsCard stats={stats} passportTo={passportPath(profile.id, isOwner)} />
          {isOwner && completion && <ProfileCompletionCard completion={completion} />}
        </aside>
      </PageContainer>
    </div>
  );
}
