import { BadgeCheck } from 'lucide-react';
import { useId } from 'react';
import type { MatchBreakdown } from '../../api/types';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { SkillEvidenceList } from '../../components/ui/SkillEvidenceList';
import { cn } from '../../lib/cn';
import { fitSentence, fitSummary, fitTone } from './fit';
import { DETAILS_CARD } from './layout';

/**
 * Students only: "Your fit" under the summary card: score bar, "You have 3 of 4 skills · 2 verified", the skill
 * evidence chips (student wording) and the hint that completing the project verifies the rest.
 */
export function YourFitCard({ match }: { readonly match: MatchBreakdown }) {
  const headingId = useId();
  const summary = fitSummary(match);
  return (
    <section aria-labelledby={headingId} className={cn(DETAILS_CARD, 'flex flex-col gap-4 p-[23px] sm:p-[27px]')}>
      <div className="flex items-center justify-between gap-4">
        <h2 id={headingId} className="text-16 font-bold text-navy">
          Your fit
        </h2>
        <span className="text-14 font-bold text-navy">{match.score}%</span>
      </div>
      <ProgressBar value={match.score} label="Your fit" tone={fitTone(match.label)} />
      <p className="text-14 text-body">{fitSentence(summary)}</p>
      <SkillEvidenceList skills={match.skills} audience="student" label="Your skills for this project" />
      {summary.unverified > 0 && (
        <p className="flex items-start gap-2 text-13 leading-[1.5] text-muted">
          <BadgeCheck nonScalingStroke className="mt-px size-4 shrink-0 text-success" aria-hidden />
          Complete this project to get them verified
        </p>
      )}
    </section>
  );
}
