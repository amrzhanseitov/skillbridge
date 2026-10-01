import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { useParams } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { applicationsApi } from '../../../api/endpoints';
import type { RankedApplicant } from '../../../api/types';
import { companyUser, renderWithProviders } from '../../../test/render';
import { applicant } from '../testFixtures';
import { ApplicantGroups } from './ApplicantSections';

vi.mock('../../../api/endpoints', () => ({
  applicationsApi: { accept: vi.fn(), decline: vi.fn(), review: vi.fn(), requestChanges: vi.fn(), end: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('../../talent/widgets', () => ({ ShortlistToggle: () => null, ShortlistNotePreview: () => null }));
vi.mock('../../messages/widgets', () => ({ MessageButton: () => null }));
vi.mock('../../invitations/widgets', () => ({ InviteToProjectButton: () => null, ProjectInvitationsSection: () => null }));
vi.mock('../../timeline/widgets', () => ({
  TimelineButton: ({ applicationId }: { applicationId: string }) => <span data-testid="timeline">{applicationId}</span>,
}));

const accept = vi.mocked(applicationsApi.accept);

function person(id: string, fullName: string, status: RankedApplicant['status'] = 'applied'): RankedApplicant {
  return applicant({
    id,
    status,
    acceptedAt: status === 'applied' ? null : '2026-09-10T10:00:00.000Z',
    student: { ...applicant().student, id: `student-${id}`, fullName },
  });
}

const APPLICANTS: readonly RankedApplicant[] = [
  person('s1', 'Sam Submitted', 'submitted'),
  person('a1', 'Ava Adams'),
  person('a2', 'Ben Brooks'),
  person('a3', 'Cleo Chen'),
  person('a4', 'Dev Desai'),
  person('p1', 'Eve Evans', 'in_progress'),
  person('c1', 'Finn Fox', 'completed'),
];

/** The manage page keeps the applicants of the project in the URL; the selection must reset when it changes. */
function Harness() {
  const { projectId = '' } = useParams();
  return <ApplicantGroups projectId={projectId} applicants={APPLICANTS} projectStatus="open" />;
}

function renderGroups() {
  return renderWithProviders(<Harness />, {
    user: companyUser,
    route: '/company/projects/project-1',
    path: '/company/projects/:projectId',
  });
}

const compareBox = (name: string) => screen.getByRole('checkbox', { name: `Compare ${name}` });
const bar = () => screen.getByRole('region', { name: 'Compare selection' });

describe('Compare applicants', () => {
  beforeEach(() => vi.clearAllMocks());

  it('offers a Compare checkbox on new applications and work in progress only', () => {
    renderGroups();
    const boxes = screen.getAllByRole('checkbox', { name: /^Compare / });
    expect(boxes).toHaveLength(5);
    expect(screen.queryByRole('checkbox', { name: 'Compare Sam Submitted' })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Compare Finn Fox' })).not.toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: /In progress/ })).getByRole('checkbox', { name: 'Compare Eve Evans' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Compare selection' })).not.toBeInTheDocument();
  });

  it('shows a sticky bar with the count; Compare needs at least two applicants; Clear resets the selection', async () => {
    const user = userEvent.setup();
    renderGroups();
    await user.click(compareBox('Ava Adams'));
    expect(within(bar()).getByText('1 selected')).toBeInTheDocument();
    expect(within(bar()).getByText('Select one more to compare')).toBeInTheDocument();
    expect(within(bar()).getByRole('button', { name: 'Compare' })).toBeDisabled();

    await user.click(compareBox('Eve Evans'));
    expect(within(bar()).getByText('2 selected')).toBeInTheDocument();
    expect(within(bar()).getByRole('button', { name: 'Compare' })).toBeEnabled();

    await user.click(within(bar()).getByRole('button', { name: 'Clear' }));
    expect(screen.queryByRole('region', { name: 'Compare selection' })).not.toBeInTheDocument();
    expect(compareBox('Ava Adams')).not.toBeChecked();
    expect(compareBox('Eve Evans')).not.toBeChecked();
  });

  it('caps the selection at 4 with a friendly hint', async () => {
    const user = userEvent.setup();
    renderGroups();
    for (const name of ['Ava Adams', 'Ben Brooks', 'Cleo Chen', 'Dev Desai']) await user.click(compareBox(name));
    await user.click(compareBox('Eve Evans'));
    expect(compareBox('Eve Evans')).not.toBeChecked();
    expect(within(bar()).getByText('4 selected')).toBeInTheDocument();
    expect(within(bar()).getByRole('status')).toHaveTextContent(
      'You can compare up to 4 applicants at a time. Unselect one to add Eve.',
    );

    await user.click(compareBox('Ben Brooks'));
    await user.click(compareBox('Eve Evans'));
    expect(compareBox('Eve Evans')).toBeChecked();
    expect(within(bar()).getByText('4 selected')).toBeInTheDocument();
  });

  it('opens the comparison in selection order and accepts from the modal', async () => {
    accept.mockResolvedValue({ ...APPLICANTS[2]!, status: 'in_progress' });
    const user = userEvent.setup();
    renderGroups();
    await user.click(compareBox('Ben Brooks'));
    await user.click(compareBox('Ava Adams'));
    await user.click(within(bar()).getByRole('button', { name: 'Compare' }));

    const dialog = await screen.findByRole('dialog', { name: 'Compare applicants' });
    const table = within(dialog).getByRole('table');
    const names = within(table)
      .getAllByRole('columnheader')
      .slice(1)
      .map((column) => within(column).getByRole('link').textContent);
    expect(names).toEqual(['Ben Brooks', 'Ava Adams']);

    await user.click(within(dialog).getByRole('button', { name: 'Accept Application from Ben Brooks' }));
    expect(accept).toHaveBeenCalledWith('a2');
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Ben Brooks can start working now'));

    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog', { name: 'Compare applicants' })).not.toBeInTheDocument();
    expect(within(bar()).getByText('2 selected')).toBeInTheDocument();
  });

  it('clears the selection when the project changes', async () => {
    const user = userEvent.setup();
    const { router } = renderGroups();
    await user.click(compareBox('Ava Adams'));
    expect(bar()).toBeInTheDocument();
    await act(() => router.navigate('/company/projects/project-2'));
    expect(screen.queryByRole('region', { name: 'Compare selection' })).not.toBeInTheDocument();
    expect(compareBox('Ava Adams')).not.toBeChecked();
  });

  it('places the activity timeline on every applicant card', () => {
    renderGroups();
    expect(screen.getAllByTestId('timeline').map((node) => node.textContent)).toEqual(
      expect.arrayContaining(APPLICANTS.map((item) => item.id)),
    );
    expect(screen.getAllByTestId('timeline')).toHaveLength(APPLICANTS.length);
  });
});
