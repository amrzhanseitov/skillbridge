import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { applicationsApi } from '../../../api/endpoints';
import type { RankedApplicant } from '../../../api/types';
import { USER_LINK_REL } from '../../../components/ui/PlainText';
import { emptySignals, makeMatch, skillMatch, TEST_CERTIFICATE_CODE } from '../../../test/fixtures';
import { companyUser, renderWithProviders } from '../../../test/render';
import { applicant, daysFromToday } from '../testFixtures';
import { ApplicantCard } from './ApplicantCard';

vi.mock('../../../api/endpoints', () => ({
  applicationsApi: { accept: vi.fn(), decline: vi.fn(), review: vi.fn(), requestChanges: vi.fn(), end: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('../../talent/widgets', () => ({
  ShortlistToggle: ({ studentName }: { studentName: string }) => <span data-testid="shortlist">{studentName}</span>,
  ShortlistNotePreview: ({ studentId }: { studentId: string }) => <span data-testid="note">{studentId}</span>,
}));
vi.mock('../../messages/widgets', () => ({
  MessageButton: ({ counterpartName }: { counterpartName: string }) => <span data-testid="message">{counterpartName}</span>,
}));
vi.mock('../../timeline/widgets', () => ({
  TimelineButton: ({ applicationId, title, variant }: { applicationId: string; title: string; variant?: string }) => (
    <span data-testid="timeline">{`${applicationId} · ${title} · ${variant ?? 'button'}`}</span>
  ),
}));
vi.mock('../../invitations/widgets', () => ({
  InviteToProjectButton: ({ label, student }: { label: string; student: { fullName: string } }) => (
    <span data-testid="invite">{`${label}: ${student.fullName}`}</span>
  ),
}));

const decline = vi.mocked(applicationsApi.decline);
const review = vi.mocked(applicationsApi.review);
const requestChanges = vi.mocked(applicationsApi.requestChanges);
const end = vi.mocked(applicationsApi.end);
const STARTED = '2026-09-01T10:00:00.000Z';

const signals = emptySignals({
  stats: { completedProjects: 3, verifiedSkills: 4, averageRating: 4.8 },
  availability: { weeklyHours: 10, availableFrom: null },
  match: makeMatch(92, [skillMatch('Figma', 'verified', 3, 4.8), skillMatch('Mobile UI', 'self_reported'), skillMatch('User Testing', 'missing')]),
});

const submitted = applicant({
  id: 'application-3',
  status: 'submitted',
  acceptedAt: STARTED,
  submission: { linkUrl: 'https://github.com/alex/checkout', notes: 'Prototype and report.', submittedAt: STARTED },
});

function renderCard(item: RankedApplicant) {
  return renderWithProviders(<ApplicantCard applicant={item} />, { user: companyUser, route: '/company/projects/project-1' });
}

async function openReview(item: RankedApplicant = submitted) {
  const user = userEvent.setup();
  renderCard(item);
  await user.click(screen.getByRole('button', { name: 'Review & Verify' }));
  return { user, dialog: await screen.findByRole('dialog', { name: 'Review & verify skills' }) };
}

describe('ApplicantCard', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows the match pill, the evidence line, required skills and the company widgets for a new application', () => {
    renderCard(applicant({ signals, source: 'invitation' }));
    expect(screen.getByText('92% match')).toBeInTheDocument();
    expect(screen.getByText('Reviewing')).toBeInTheDocument();
    expect(screen.getByText('Invited')).toBeInTheDocument();
    expect(screen.getByText('4.8')).toBeInTheDocument();
    expect(screen.getByText('3 verified projects')).toBeInTheDocument();
    expect(screen.getByText('10 h/week')).toBeInTheDocument();
    const skills = screen.getByRole('list', { name: 'Required skills: Johnathan Higgins' });
    expect(within(skills).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Figma, verified in 3 projects · avg 4.8',
      'Mobile UI, self-reported',
      'User Testing, missing',
    ]);
    expect(screen.getByTestId('shortlist')).toHaveTextContent('Johnathan Higgins');
    expect(screen.getByTestId('note')).toHaveTextContent('student-1');
    expect(screen.getByTestId('message')).toHaveTextContent('Johnathan Higgins');
    expect(screen.queryByTestId('invite')).not.toBeInTheDocument();
  });

  it('shows signals but no match pill once the work started, with the due date and End engagement', async () => {
    end.mockResolvedValue({ ...applicant(), status: 'declined' });
    const user = userEvent.setup();
    renderCard(applicant({ status: 'in_progress', signals, acceptedAt: STARTED, dueDate: daysFromToday(9) }));
    expect(screen.queryByText('92% match')).not.toBeInTheDocument();
    expect(screen.getByText('3 verified projects')).toBeInTheDocument();
    expect(screen.getByText(/· 9 days left$/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'End engagement with Johnathan Higgins' }));
    const dialog = await screen.findByRole('dialog', { name: 'End the engagement with Johnathan Higgins?' });
    await user.click(within(dialog).getByRole('button', { name: 'End engagement' }));
    expect(within(dialog).getByText(/at least 10 characters/)).toBeInTheDocument();
    expect(end).not.toHaveBeenCalled();

    await user.type(within(dialog).getByLabelText('Reason'), '  Our priorities changed this quarter.  ');
    await user.click(within(dialog).getByRole('button', { name: 'End engagement' }));
    expect(end).toHaveBeenCalledWith('application-1', { reason: 'Our priorities changed this quarter.' });
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Engagement with Johnathan Higgins ended'));
  });

  it('links the student-supplied submission as user content, in a new tab', () => {
    renderCard(submitted);
    const link = screen.getByRole('link', { name: /Open submission/ });
    expect(link).toHaveAttribute('href', 'https://github.com/alex/checkout');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', USER_LINK_REL);
  });

  it('does not link a submission whose URL is not http(s)', () => {
    renderCard({ ...submitted, submission: { linkUrl: 'javascript:alert(1)', notes: '', submittedAt: STARTED } });
    expect(screen.queryByRole('link', { name: /Open submission/ })).not.toBeInTheDocument();
  });

  it('reads "Ended" with the reason and offers another project', () => {
    renderCard(applicant({ status: 'declined', acceptedAt: STARTED, decisionReason: 'Budget was cut.' }));
    expect(screen.getAllByText('Ended').length).toBeGreaterThan(0);
    expect(screen.getByText('Budget was cut.')).toBeInTheDocument();
    expect(screen.getByTestId('invite')).toHaveTextContent('Invite to another project: Johnathan Higgins');
  });

  it('reads "Left" for a student who left, without an invite', () => {
    renderCard(applicant({ status: 'withdrawn', acceptedAt: STARTED }));
    expect(screen.getAllByText('Left').length).toBeGreaterThan(0);
    expect(screen.queryByTestId('invite')).not.toBeInTheDocument();
  });

  it('offers another project on completed work', () => {
    const reviewed = { rating: 4.8, feedback: 'Great.', verifiedSkills: ['Figma'], createdAt: STARTED, certificateCode: TEST_CERTIFICATE_CODE };
    renderCard(applicant({ status: 'completed', review: reviewed, signals }));
    expect(screen.getByText('4.8 / 5.0')).toBeInTheDocument();
    expect(screen.getByTestId('invite')).toBeInTheDocument();
    expect(screen.queryByText('92% match')).not.toBeInTheDocument();
  });

  it('declines with a quick reason and a note', async () => {
    decline.mockResolvedValue({ ...applicant(), status: 'declined' });
    const user = userEvent.setup();
    renderCard(applicant());
    await user.click(screen.getByRole('button', { name: 'Decline application from Johnathan Higgins' }));
    const dialog = await screen.findByRole('dialog', { name: 'Decline Johnathan Higgins?' });
    const chip = within(dialog).getByRole('button', { name: 'Position filled' });
    await user.click(chip);
    expect(chip).toHaveAttribute('aria-pressed', 'true');
    await user.type(within(dialog).getByLabelText('Note for the student (optional)'), 'Thanks for applying!');
    await user.click(within(dialog).getByRole('button', { name: 'Decline application' }));
    expect(decline).toHaveBeenCalledWith('application-1', { reason: 'Position filled. Thanks for applying!' });
  });

  it.each(['applied', 'in_progress', 'submitted', 'completed', 'declined', 'withdrawn'] as const)(
    'places the activity timeline in the footer of a %s card',
    (status) => {
      renderCard(applicant({ status, acceptedAt: status === 'applied' ? null : STARTED }));
      expect(screen.getByTestId('timeline')).toHaveTextContent('application-1 · Johnathan Higgins · link');
    },
  );

  it('shows a Compare checkbox only when the list offers one, and reports the change', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    const { unmount } = renderCard(applicant());
    expect(screen.queryByRole('checkbox', { name: 'Compare Johnathan Higgins' })).not.toBeInTheDocument();
    unmount();

    renderWithProviders(<ApplicantCard applicant={applicant()} compare={{ selected: false, active: false, onChange }} />, {
      user: companyUser,
    });
    const box = screen.getByRole('checkbox', { name: 'Compare Johnathan Higgins' });
    expect(box).not.toBeChecked();
    await user.click(box);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('declines without a reason', async () => {
    decline.mockResolvedValue({ ...applicant(), status: 'declined' });
    const user = userEvent.setup();
    renderCard(applicant());
    await user.click(screen.getByRole('button', { name: 'Decline application from Johnathan Higgins' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Decline application' }));
    expect(decline).toHaveBeenCalledWith('application-1', {});
  });
});

describe('ReviewModal', () => {
  beforeEach(() => vi.clearAllMocks());

  it('validates the review and sends rating, feedback and the checked skills', async () => {
    review.mockResolvedValue({ ...submitted, status: 'completed' });
    const { user, dialog } = await openReview();
    const submissionLink = within(dialog).getByRole('link', { name: /github\.com\/alex\/checkout/ });
    expect(submissionLink).toHaveAttribute('target', '_blank');
    expect(submissionLink).toHaveAttribute('rel', USER_LINK_REL);
    ['Figma', 'Mobile UI', 'User Testing'].forEach((skill) =>
      expect(within(dialog).getByRole('checkbox', { name: skill })).toBeChecked(),
    );
    await user.click(within(dialog).getByRole('button', { name: 'Verify skills' }));
    expect(within(dialog).getByText('Choose a rating from 1 to 5 stars')).toBeInTheDocument();
    expect(review).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole('button', { name: 'Rate 4 out of 5' }));
    await user.type(within(dialog).getByLabelText('Feedback'), '  Great work on the prototype  ');
    await user.click(within(dialog).getByRole('checkbox', { name: 'Figma' }));
    await user.click(within(dialog).getByRole('button', { name: 'Verify skills' }));
    expect(review).toHaveBeenCalledWith('application-3', {
      rating: 4,
      feedback: 'Great work on the prototype',
      verifiedSkills: ['Mobile UI', 'User Testing'],
    });
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Skills verified for Johnathan Higgins'));
  });

  it('unchecks the skills with a hint when the rating drops below 3', async () => {
    const { user, dialog } = await openReview();
    await user.click(within(dialog).getByRole('button', { name: 'Rate 2 out of 5' }));
    ['Figma', 'Mobile UI', 'User Testing'].forEach((skill) =>
      expect(within(dialog).getByRole('checkbox', { name: skill })).not.toBeChecked(),
    );
    expect(within(dialog).getByText(/Ratings under 3 stars don’t verify skills/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Rate 5 out of 5' }));
    expect(within(dialog).getByRole('checkbox', { name: 'Figma' })).toBeChecked();
  });

  it('supports the keyboard for the star rating', async () => {
    const { user, dialog } = await openReview();
    within(dialog).getByRole('button', { name: 'Rate 3 out of 5' }).focus();
    await user.keyboard('{Enter}');
    await user.keyboard('{ArrowRight}');
    expect(within(dialog).getByRole('button', { name: 'Rate 4 out of 5' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(dialog).getByRole('button', { name: 'Rate 4 out of 5' })).toHaveFocus();
  });

  it('requests changes with a note and shows the rounds left', async () => {
    requestChanges.mockResolvedValue({ ...submitted, status: 'in_progress', revisionCount: 2 });
    const { user } = await openReview({ ...submitted, revisionCount: 1 });
    await user.click(screen.getByRole('button', { name: 'Request changes' }));
    const dialog = await screen.findByRole('dialog', { name: 'Request changes' });
    expect(within(dialog).getByText('1 of 2 revisions left')).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText('What should be improved?'), 'Fix it');
    await user.click(within(dialog).getByRole('button', { name: 'Send request' }));
    expect(within(dialog).getByText(/at least 10 characters/)).toBeInTheDocument();
    expect(requestChanges).not.toHaveBeenCalled();

    await user.type(within(dialog).getByLabelText('What should be improved?'), ' please: add the usability notes.');
    await user.click(within(dialog).getByRole('button', { name: 'Send request' }));
    expect(requestChanges).toHaveBeenCalledWith('application-3', { note: 'Fix it please: add the usability notes.' });
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Change request sent to Johnathan Higgins'));
  });

  it('goes back to the review from the change request', async () => {
    const { user } = await openReview();
    await user.click(screen.getByRole('button', { name: 'Request changes' }));
    await user.click(await screen.findByRole('button', { name: 'Back to review' }));
    expect(await screen.findByRole('dialog', { name: 'Review & verify skills' })).toBeInTheDocument();
  });

  it('disables "Request changes" after two rounds', async () => {
    const { dialog } = await openReview({ ...submitted, revisionCount: 2 });
    expect(within(dialog).getByRole('button', { name: 'Request changes' })).toBeDisabled();
    expect(within(dialog).getByText(/No revisions left/)).toBeInTheDocument();
  });
});
