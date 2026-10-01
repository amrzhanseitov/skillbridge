import { GraduationCap, Plus } from 'lucide-react';
import { useState } from 'react';
import type { StudentProfile } from '../../api/types';
import { ButtonLink } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { PlainText } from '../../components/ui/PlainText';
import { editProfilePath, type EditAnchor } from './profileLinks';
import { formatGpa, formatStudyYears, hasEducation } from './profileFormat';
import { CardTitle, EmptyPrompt, SkillChipList } from './profileUi';

/** Presentational logos for well-known universities (files in /public/images/logos). */
const UNIVERSITY_LOGOS: Readonly<Record<string, string>> = {
  'kazakh-british technical university': '/images/logos/kbtu.png',
};

interface CardProps {
  readonly profile: StudentProfile;
  readonly isOwner: boolean;
}

function EditPromptAction({ anchor, label }: { readonly anchor: EditAnchor; readonly label: string }) {
  return (
    <ButtonLink
      to={editProfilePath(anchor)}
      variant="outline"
      size="sm"
      icon={<Plus nonScalingStroke className="size-3.5" aria-hidden />}
    >
      {label}
    </ButtonLink>
  );
}

export function AboutCard({ profile, isOwner }: CardProps) {
  const about = profile.about.trim();
  if (!about && !isOwner) return null;
  return (
    <Card className="flex flex-col gap-4 p-6 sm:p-8">
      <CardTitle>About Me</CardTitle>
      {about ? (
        <PlainText as="p" text={about} className="text-15 leading-[1.6] text-body" />
      ) : (
        <EmptyPrompt
          title="Tell companies about yourself"
          description="A short bio about your interests and strengths helps companies pick you for their projects."
          action={<EditPromptAction anchor="about" label="Write your bio" />}
        />
      )}
    </Card>
  );
}

function UniversityLogo({ university }: { readonly university: string }) {
  const [failed, setFailed] = useState(false);
  const src = UNIVERSITY_LOGOS[university.trim().toLowerCase()];
  if (src && !failed) {
    return (
      <img
        src={src}
        alt={`${university} logo`}
        width={48}
        height={48}
        onError={() => setFailed(true)}
        className="size-12 shrink-0 rounded-lg object-cover"
      />
    );
  }
  return (
    <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-navy text-white">
      <GraduationCap nonScalingStroke className="size-6" />
    </span>
  );
}

export function EducationCard({ profile, isOwner }: CardProps) {
  const filled = hasEducation(profile);
  if (!filled && !isOwner) return null;
  const years = formatStudyYears(profile.studyStartYear, profile.studyEndYear);
  const university = profile.university.trim();
  const degree = profile.degree.trim();

  return (
    <Card className="flex flex-col gap-4 p-6 sm:p-8">
      <CardTitle>Education</CardTitle>
      {filled ? (
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <UniversityLogo key={university} university={university} />
            <div className="flex min-w-0 flex-col gap-1">
              {university && <p className="text-16 font-bold text-navy">{university}</p>}
              {degree && <p className="text-14 text-body">{degree}</p>}
              {years && <p className="text-13 text-muted">{years}</p>}
            </div>
          </div>
          {profile.gpa !== null && (
            <span className="shrink-0 rounded-lg bg-page px-3 py-1.5 text-14 font-bold text-navy shadow-[inset_0_0_0_1px_var(--color-line)]">
              {formatGpa(profile.gpa)}
            </span>
          )}
        </div>
      ) : (
        <EmptyPrompt
          title="Add your education"
          description="Share your university, degree and study years."
          action={<EditPromptAction anchor="university" label="Add education" />}
        />
      )}
    </Card>
  );
}

export function SkillsCard({ profile, isOwner }: CardProps) {
  if (profile.skills.length === 0 && !isOwner) return null;
  return (
    <Card className="flex flex-col gap-4 p-6 sm:p-8">
      <CardTitle>Skills</CardTitle>
      {profile.skills.length > 0 ? (
        <SkillChipList skills={profile.skills} />
      ) : (
        <EmptyPrompt
          title="List the skills you want to use"
          description="Companies look for matching skills when they review applications."
          action={<EditPromptAction anchor="skills" label="Add skills" />}
        />
      )}
    </Card>
  );
}
