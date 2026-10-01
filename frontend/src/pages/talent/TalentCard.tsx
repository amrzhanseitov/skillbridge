import { Clock, MapPin, Star } from 'lucide-react';
import { Link } from 'react-router';
import type { TalentCard as TalentCardData } from '../../api/types';
import { Avatar } from '../../components/ui/Avatar';
import { Card } from '../../components/ui/Card';
import { MatchPill } from '../../components/ui/MatchPill';
import { Pill } from '../../components/ui/Pill';
import { SkillEvidenceList } from '../../components/ui/SkillEvidenceList';
import { Tag } from '../../components/ui/Badges';
import { InviteToProjectButton } from '../invitations/widgets';
import { NotePopover } from './NotePopover';
import { availabilityText, hasAvailability, projectsText, relationChips, verifiedAsEvidence } from './talentText';
import { ShortlistNotePreview, ShortlistToggle } from './widgets';

/** Cards show at most this many skill chips (then "+N more"). */
const CARD_SKILLS = 5;
const ICON = { size: 14, nonScalingStroke: true, 'aria-hidden': true } as const;

interface TalentCardProps {
  readonly card: TalentCardData;
  readonly today: string;
  /** Pre-selects this project in the InviteModal (the "Match against" project). */
  readonly inviteProjectId?: string;
  /** Shortlist tab: shows "Your note" with the tags. */
  readonly showNote?: boolean;
  /** Search results are always discoverable, so "Available now" is known; elsewhere only stored values are shown. */
  readonly alwaysShowAvailability?: boolean;
}

function Header({ card }: Pick<TalentCardProps, 'card'>) {
  const { student } = card;
  const subtitle = [student.university, student.headline].filter(Boolean);
  return (
    <div className="flex items-start gap-3">
      <Avatar name={student.fullName} src={student.avatarUrl} size={48} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Link
          to={`/students/${student.id}/passport`}
          className="truncate text-16 font-bold text-navy underline-offset-4 hover:underline"
          aria-label={`${student.fullName}: view Skill Passport`}
        >
          {student.fullName}
        </Link>
        {subtitle.length > 0 && <p className="line-clamp-2 text-13 leading-[1.4] text-body">{subtitle.join(' · ')}</p>}
      </div>
      <ShortlistToggle studentId={student.id} studentName={student.fullName} />
    </div>
  );
}

function StatsRow({ card }: Pick<TalentCardProps, 'card'>) {
  const { stats, location } = card.signals;
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-13 text-body">
      <span className="flex items-center gap-1 font-semibold text-ink">
        <Star {...ICON} className="fill-warning text-warning" />
        {stats.averageRating === null ? <span className="font-normal text-muted">No reviews yet</span> : stats.averageRating.toFixed(1)}
      </span>
      {stats.completedProjects > 0 && <span>{projectsText(stats.completedProjects)}</span>}
      {location && (
        <span className="flex min-w-0 items-center gap-1">
          <MapPin {...ICON} className="shrink-0 text-muted" />
          <span className="truncate">{location}</span>
        </span>
      )}
    </div>
  );
}

function Skills({ card }: Pick<TalentCardProps, 'card'>) {
  const { match, topVerifiedSkills } = card.signals;
  if (match) {
    return (
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-3">
          <span className="text-12 font-semibold text-body">Required skills</span>
          <MatchPill match={match} size="sm" />
        </div>
        <SkillEvidenceList skills={match.skills} max={CARD_SKILLS} label="Required skills" />
      </div>
    );
  }
  if (topVerifiedSkills.length > 0) {
    return <SkillEvidenceList skills={verifiedAsEvidence(topVerifiedSkills)} max={CARD_SKILLS} label="Verified skills" />;
  }
  if (card.student.skills.length === 0) return <p className="text-13 text-muted">No skills listed yet</p>;
  return (
    <ul aria-label="Skills" className="flex flex-wrap gap-2">
      {card.student.skills.slice(0, CARD_SKILLS).map((skill) => (
        <li key={skill} className="flex">
          <Tag>{skill}</Tag>
        </li>
      ))}
    </ul>
  );
}

function Details({ card, today, alwaysShowAvailability }: Pick<TalentCardProps, 'card' | 'today' | 'alwaysShowAvailability'>) {
  const { availability } = card.signals;
  const chips = relationChips(card.relation);
  const showAvailability = alwaysShowAvailability || hasAvailability(availability);
  if (!showAvailability && chips.length === 0) return null;
  return (
    <div className="flex flex-col gap-2.5">
      {showAvailability && (
        <p className="flex items-center gap-1.5 text-13 text-body">
          <Clock {...ICON} className="shrink-0 text-success" />
          {availabilityText(availability, today)}
        </p>
      )}
      {chips.length > 0 && (
        <ul aria-label="History with your company" className="flex flex-wrap gap-2">
          {chips.map((chip) => (
            <li key={chip.key} className="flex min-w-0 max-w-full">
              <Pill tone={chip.tone} className="min-w-0 max-w-full gap-1 px-2.5 py-1">
                <span className="min-w-0 truncate" title={chip.title}>
                  {chip.text}
                </span>
                {chip.suffix && <span className="shrink-0">{chip.suffix}</span>}
              </Pill>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Talent card, styled like ProjectCard (white card, 24px padding, 16px gap): avatar, name → passport, university and
 * headline, rating, verified projects, the match pill, skill evidence, availability and the relation chips; then the
 * actions (bookmark in the header, Invite to project and the private note).
 */
export function TalentCard({ card, today, inviteProjectId, showNote = false, alwaysShowAvailability = false }: TalentCardProps) {
  const { student } = card;
  return (
    <Card className="flex h-full min-w-0 flex-col gap-4 p-[23px]">
      <Header card={card} />
      <StatsRow card={card} />
      <Skills card={card} />
      <Details card={card} today={today} alwaysShowAvailability={alwaysShowAvailability} />
      {showNote && <ShortlistNotePreview studentId={student.id} />}
      <div className="mt-auto flex flex-col gap-4">
        <div className="h-px bg-line" aria-hidden />
        <div className="flex items-center gap-2">
          <InviteToProjectButton
            student={{ id: student.id, fullName: student.fullName }}
            defaultProjectId={inviteProjectId}
            variant="outline"
            size="md"
            className="min-w-0 flex-1"
          />
          <NotePopover studentId={student.id} studentName={student.fullName} className="ml-auto" />
        </div>
      </div>
    </Card>
  );
}
