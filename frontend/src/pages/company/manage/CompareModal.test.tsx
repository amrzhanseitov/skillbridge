import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { applicationsApi } from '../../../api/endpoints';
import type { RankedApplicant } from '../../../api/types';
import { USER_LINK_REL } from '../../../components/ui/PlainText';
import { emptySignals, makeMatch, skillMatch } from '../../../test/fixtures';
import { companyUser, renderWithProviders } from '../../../test/render';
import { applicant, daysFromToday } from '../testFixtures';
import { CompareModal } from './CompareModal';

vi.mock('../../../api/endpoints', () => ({
  applicationsApi: { accept: vi.fn(), decline: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const accept = vi.mocked(applicationsApi.accept);
const decline = vi.mocked(applicationsApi.decline);

function person(id: string, fullName: string, university: string): RankedApplicant['student'] {
  return { ...applicant().student, id: `student-${id}`, fullName, university };
}

const alex = applicant({
  id: 'a1',
  student: person('a1', 'Alex Kim', 'MIT'),
  createdAt: '2026-09-20T10:00:00.000Z',
  motivation: 'Portfolio: https://alex.design — I shipped two checkout redesigns.',
  signals: emptySignals({
    match: makeMatch(92, [skillMatch('Figma', 'verified', 3, 4.8), skillMatch('Mobile UI', 'self_reported'), skillMatch('User Testing', 'missing')]),
    stats: { completedProjects: 3, verifiedSkills: 2, averageRating: 4.8 },
    availability: { weeklyHours: 10, availableFrom: null },
  }),
});

const bea = applicant({
  id: 'a2',
  student: person('a2', 'Bea Lopez', 'Stanford University'),
  createdAt: '2026-09-21T10:00:00.000Z',
  motivation: '',
  signals: emptySignals({
    match: makeMatch(40, [skillMatch('Figma', 'self_reported'), skillMatch('Mobile UI', 'missing'), skillMatch('User Testing', 'self_reported')]),
    stats: { completedProjects: 1, verifiedSkills: 0, averageRating: 4.1 },
    availability: { weeklyHours: 20, availableFrom: null },
  }),
});

const carl = applicant({
  id: 'a3',
  status: 'in_progress',
  acceptedAt: '2026-09-10T10:00:00.000Z',
  dueDate: daysFromToday(9),
  student: person('a3', 'Carl Diaz', 'UC Berkeley'),
  signals: emptySignals({ match: makeMatch(0, []), stats: { completedProjects: 0, verifiedSkills: 0, averageRating: null } }),
});

function renderModal(applicants: readonly RankedApplicant[] = [alex, bea, carl], onClose = vi.fn()) {
  renderWithProviders(<CompareModal open applicants={applicants} onClose={onClose} />, {
    user: companyUser,
    route: '/company/projects/project-1',
  });
  return { onClose, dialog: screen.getByRole('dialog', { name: 'Compare applicants' }) };
}

function rowOf(header: string): HTMLElement {
  const row = screen.getByRole('rowheader', { name: header }).closest('tr');
  if (!row) throw new Error(`No row for ${header}`);
  return row;
}

function cellsOf(header: string): HTMLElement[] {
  return within(rowOf(header)).getAllByRole('cell');
}

describe('CompareModal', () => {
  beforeEach(() => vi.clearAllMocks());

  it('is a real table: a caption, one column header per applicant and one row header per criterion', () => {
    const { dialog } = renderModal();
    const table = within(dialog).getByRole('table', { name: /Comparing 3 applicants for “UI Redesign/ });
    const columns = within(table).getAllByRole('columnheader');
    expect(columns.map((column) => column.getAttribute('scope'))).toEqual(['col', 'col', 'col', 'col']);
    expect(columns.slice(1).map((column) => within(column).getByRole('link').textContent)).toEqual([
      'Alex Kim',
      'Bea Lopez',
      'Carl Diaz',
    ]);
    const rowHeaders = within(table).getAllByRole('rowheader');
    expect(rowHeaders.map((header) => header.getAttribute('scope'))).toEqual(['rowgroup', ...Array<string>(11).fill('row')]);
    expect(rowHeaders.map((header) => header.textContent)).toEqual([
      'Required skills',
      'Figma',
      'Mobile UI',
      'User Testing',
      'Match',
      'Rating',
      'Verified projects',
      'University',
      'Availability',
      'Applied',
      'Motivation',
      'Decision',
    ]);
  });

  it('labels each skill level for screen readers (verified, self-reported, missing)', () => {
    renderModal();
    expect(cellsOf('Figma').map((cell) => cell.textContent)).toEqual([
      'Verified in 3 projects · avg 4.8Best in this row',
      'Self-reported',
      // Carl has no breakdown entry for Figma: his profile skills say he claims it.
      'Self-reported',
    ]);
    expect(cellsOf('User Testing').map((cell) => cell.textContent)).toEqual(['Missing', 'Self-reportedBest in this row', 'Missing']);
  });

  it('highlights the best value of each ranked row, and nothing in rows without an order', () => {
    renderModal();
    const best = (header: string) => cellsOf(header).map((cell) => cell.classList.contains('bg-success-bg'));
    expect(best('Figma')).toEqual([true, false, false]);
    expect(best('Mobile UI')).toEqual([true, false, false]);
    expect(best('Match')).toEqual([true, false, false]);
    expect(best('Rating')).toEqual([true, false, false]);
    expect(best('Verified projects')).toEqual([true, false, false]);
    expect(best('Availability')).toEqual([false, true, false]);
    expect(best('University')).toEqual([false, false, false]);
    expect(best('Applied')).toEqual([false, false, false]);
    expect(within(cellsOf('Match')[0]!).getByText('Best in this row')).toHaveClass('sr-only');
  });

  it('shows the evidence values and renders the motivation as plain text with safe links', () => {
    renderModal();
    expect(cellsOf('Match').map((cell) => cell.textContent)).toEqual(['92% matchBest in this row', '40% match', '0% match']);
    expect(cellsOf('Rating')[2]).toHaveTextContent('No reviews yet');
    expect(cellsOf('University').map((cell) => cell.textContent)).toEqual(['MIT', 'Stanford University', 'UC Berkeley']);
    expect(cellsOf('Availability')[2]).toHaveTextContent('Not shared');
    expect(cellsOf('Applied')[0]).toHaveTextContent('Sep 20, 2026');
    expect(cellsOf('Motivation')[1]).toHaveTextContent('No motivation written');
    const link = within(cellsOf('Motivation')[0]!).getByRole('link', { name: 'https://alex.design' });
    expect(link).toHaveAttribute('rel', USER_LINK_REL);
  });

  it('accepts an applicant from their column with the same mutation as the card', async () => {
    accept.mockResolvedValue({ ...alex, status: 'in_progress' });
    const user = userEvent.setup();
    const { dialog } = renderModal();
    await user.click(within(dialog).getByRole('button', { name: 'Accept Application from Bea Lopez' }));
    expect(accept).toHaveBeenCalledWith('a2');
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Bea Lopez can start working now'));
  });

  it('declines through the same confirmation as the card', async () => {
    decline.mockResolvedValue({ ...alex, status: 'declined' });
    const user = userEvent.setup();
    const { dialog } = renderModal();
    await user.click(within(dialog).getByRole('button', { name: 'Decline application from Alex Kim' }));
    const confirm = await screen.findByRole('dialog', { name: 'Decline Alex Kim?' });
    await user.click(within(confirm).getByRole('button', { name: 'Decline application' }));
    expect(decline).toHaveBeenCalledWith('a1', {});
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Alex Kim's application was declined"));
  });

  it('shows the work state instead of Accept / Decline for applicants already in progress', () => {
    renderModal();
    const decision = cellsOf('Decision');
    expect(within(decision[2]!).queryByRole('button')).not.toBeInTheDocument();
    expect(decision[2]).toHaveTextContent('Accepted');
    expect(decision[2]).toHaveTextContent(/9 days left/);
  });

  it('closes from the footer', async () => {
    const user = userEvent.setup();
    const { dialog, onClose } = renderModal();
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalled();
  });
});
