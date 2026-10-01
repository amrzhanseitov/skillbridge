import type { ReactNode } from 'react';
import type { RankedApplicant } from '../../../api/types';
import { cn } from '../../../lib/cn';
import { formatDate, todayIso } from '../../../lib/format';
import {
  ApplicantColumnHeader,
  FIRST_COLUMN,
  HEAD_CELL,
  LAST_COLUMN,
  CompareCell,
  CountValue,
  DecisionValue,
  MatchValue,
  MotivationValue,
  Muted,
  RatingValue,
  ROW_HEADER,
  SkillLevelValue,
} from './CompareCells';
import { availabilityLabel, bestFlags, COMPARE_RANKS, skillRows, type CompareRank } from './compareRows';

/** Least width of the criterion column (with the phone gutter) and of an applicant column; the table scrolls below that. */
const CRITERION_MIN_WIDTH = 140;
const COLUMN_MIN_WIDTH = 168;

interface DetailRow {
  readonly label: string;
  /** Rows with a natural order highlight their best value. */
  readonly rank?: CompareRank;
  readonly render: (applicant: RankedApplicant) => ReactNode;
}

function detailRows(today: string): readonly DetailRow[] {
  return [
    { label: 'Match', rank: COMPARE_RANKS.match, render: (applicant) => <MatchValue match={applicant.signals.match} /> },
    {
      label: 'Rating',
      rank: COMPARE_RANKS.rating,
      render: (applicant) => <RatingValue rating={applicant.signals.stats.averageRating} />,
    },
    {
      label: 'Verified projects',
      rank: COMPARE_RANKS.verifiedProjects,
      render: (applicant) => <CountValue count={applicant.signals.stats.completedProjects} />,
    },
    { label: 'University', render: (applicant) => applicant.student.university || <Muted>Not listed</Muted> },
    {
      label: 'Availability',
      rank: COMPARE_RANKS.availability,
      render: (applicant) => availabilityLabel(applicant.signals.availability, today),
    },
    {
      label: 'Applied',
      render: (applicant) => <time dateTime={applicant.createdAt}>{formatDate(applicant.createdAt)}</time>,
    },
    { label: 'Motivation', render: (applicant) => <MotivationValue motivation={applicant.motivation} /> },
  ];
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

function SkillRowsBody({ applicants }: { readonly applicants: readonly RankedApplicant[] }) {
  const rows = skillRows(applicants);
  if (rows.length === 0) return null;
  return (
    <tbody>
      <tr>
        <th scope="rowgroup" colSpan={applicants.length + 1} className={cn('pt-2 pb-2 text-left', FIRST_COLUMN)}>
          <span className="sticky left-6 inline-block text-11 font-bold tracking-[0.06em] text-muted uppercase lg:left-0">Required skills</span>
        </th>
      </tr>
      {rows.map((row) => (
        <tr key={row.skill}>
          <th scope="row" className={ROW_HEADER}>
            {row.skill}
          </th>
          {row.cells.map((cell, index) => (
            <CompareCell key={applicants[index]?.id ?? index} best={row.best[index]}>
              <SkillLevelValue skill={cell} />
            </CompareCell>
          ))}
        </tr>
      ))}
    </tbody>
  );
}

function DetailRowsBody({ applicants }: { readonly applicants: readonly RankedApplicant[] }) {
  return (
    <tbody>
      {detailRows(todayIso()).map((row) => {
        const best = row.rank ? bestFlags(applicants.map(row.rank)) : [];
        return (
          <tr key={row.label}>
            <th scope="row" className={ROW_HEADER}>
              {row.label}
            </th>
            {applicants.map((applicant, index) => (
              <CompareCell key={applicant.id} best={best[index]}>
                {row.render(applicant)}
              </CompareCell>
            ))}
          </tr>
        );
      })}
    </tbody>
  );
}

interface CompareTableProps {
  readonly applicants: readonly RankedApplicant[];
}

/**
 * Applicants side by side: one column per applicant, one row per required skill, then the evidence and the
 * application itself, and Accept / Decline under each column. Below its natural width it scrolls sideways inside
 * the modal, with the criterion column pinned.
 */
export function CompareTable({ applicants }: CompareTableProps) {
  const projectTitle = applicants[0]?.project.title ?? 'this project';
  const minWidth = CRITERION_MIN_WIDTH + applicants.length * COLUMN_MIN_WIDTH;
  return (
    <div className="-mx-6 overflow-x-auto pb-1 lg:mx-0 lg:overflow-visible">
      <table className="w-full table-fixed border-separate border-spacing-0" style={{ minWidth }}>
        <caption className="sr-only">
          {`Comparing ${plural(applicants.length, 'applicant')} for “${projectTitle}”: required skills, match, rating, verified projects, university, availability, applied date and motivation`}
        </caption>
        <colgroup>
          <col className="w-[140px] lg:w-[128px]" />
          {applicants.map((applicant) => (
            <col key={applicant.id} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th scope="col" className={cn(HEAD_CELL, 'sticky left-0 z-[3]', FIRST_COLUMN)}>
              <span className="sr-only">Criterion</span>
            </th>
            {applicants.map((applicant) => (
              <ApplicantColumnHeader key={applicant.id} applicant={applicant} />
            ))}
          </tr>
        </thead>
        <SkillRowsBody applicants={applicants} />
        <DetailRowsBody applicants={applicants} />
        <tfoot>
          <tr>
            <th scope="row" className={ROW_HEADER}>
              <span className="sr-only">Decision</span>
            </th>
            {applicants.map((applicant) => (
              <td key={applicant.id} className={cn('border-t border-line px-3 pt-4 align-top', LAST_COLUMN)}>
                <DecisionValue applicant={applicant} />
              </td>
            ))}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
