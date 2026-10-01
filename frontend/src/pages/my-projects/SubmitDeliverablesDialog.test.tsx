import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import { applicationsApi, projectsApi } from '../../api/endpoints';
import { renderWithProviders, studentUser } from '../../test/render';
import { MyProjectsPage } from './MyProjectsPage';
import { inProgressApp, makeProjectDetails, stripeProject } from './testData';

vi.mock('../../api/endpoints', () => ({
  applicationsApi: { mine: vi.fn(), withdraw: vi.fn(), submit: vi.fn() },
  projectsApi: { get: vi.fn() },
  messagesApi: { threads: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('../messages/widgets', () => import('./widgetMocks').then((m) => m.messageWidgets));
vi.mock('../invitations/widgets', () => import('./widgetMocks').then((m) => m.invitationWidgets));

const mine = vi.mocked(applicationsApi.mine);
const submit = vi.mocked(applicationsApi.submit);
const getProject = vi.mocked(projectsApi.get);

const DELIVERABLES = [
  'Competitor benchmark and audit of current checkout bottlenecks',
  'Interactive Figma high-fidelity prototype including error state handlings',
];

async function openSubmitDialog() {
  const user = userEvent.setup();
  renderWithProviders(<MyProjectsPage />, { user: studentUser, route: '/my-projects?tab=active', path: '/my-projects' });
  await user.click(await screen.findByRole('button', { name: 'Submit Deliverables' }));
  const dialog = await screen.findByRole('dialog', { name: 'Submit deliverables' });
  return { user, dialog: within(dialog) };
}

beforeEach(() => {
  vi.resetAllMocks();
  mine.mockResolvedValue([inProgressApp]);
  getProject.mockResolvedValue(makeProjectDetails(stripeProject, DELIVERABLES));
});

describe('Submit deliverables dialog', () => {
  it('reminds the student of the expected deliverables', async () => {
    const { dialog } = await openSubmitDialog();

    expect(await dialog.findByText(DELIVERABLES[0] ?? '')).toBeInTheDocument();
    expect(dialog.getByText(DELIVERABLES[1] ?? '')).toBeInTheDocument();
    expect(getProject).toHaveBeenCalledWith('project-stripe');
    expect(dialog.getByLabelText('Link to your work')).toBeInTheDocument();
    expect(dialog.getByLabelText('Notes for Stripe')).toBeInTheDocument();
  });

  const INVALID_URL = 'Enter a full link starting with https://, e.g. https://github.com/you/project.';
  it.each([
    { label: 'an empty link', link: '', message: 'Add a link to your work.' },
    { label: 'text that is not a URL', link: 'not a url', message: INVALID_URL },
    { label: 'a non-http(s) URL', link: 'ftp://files.example.com/work.zip', message: INVALID_URL },
    { label: 'a link over 500 characters', link: `https://example.com/${'a'.repeat(490)}`, message: 'Keep the link under 500 characters.' },
  ])('rejects $label', async ({ link, message }) => {
    const { user, dialog } = await openSubmitDialog();

    await user.click(dialog.getByLabelText('Link to your work'));
    if (link) await user.paste(link);
    await user.click(dialog.getByRole('button', { name: 'Submit deliverables' }));

    expect(await dialog.findByText(message)).toBeInTheDocument();
    expect(dialog.getByLabelText('Link to your work')).toHaveAttribute('aria-invalid', 'true');
    expect(submit).not.toHaveBeenCalled();
  });

  it('limits notes to 2000 characters and shows a counter', async () => {
    const { user, dialog } = await openSubmitDialog();
    const notes = dialog.getByLabelText('Notes for Stripe');

    expect(dialog.getByText('0 / 2000')).toBeInTheDocument();
    await user.type(dialog.getByLabelText('Link to your work'), 'https://github.com/amir/checkout');
    await user.click(notes);
    await user.paste('n'.repeat(2001));
    expect(dialog.getByText('2001 / 2000')).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Submit deliverables' }));

    expect(await dialog.findByText('Notes can be up to 2000 characters.')).toBeInTheDocument();
    expect(submit).not.toHaveBeenCalled();
  });

  it('submits trimmed values, confirms and refreshes the list', async () => {
    submit.mockResolvedValue({ ...inProgressApp, status: 'submitted' });
    const { user, dialog } = await openSubmitDialog();

    await user.type(dialog.getByLabelText('Link to your work'), '  https://github.com/amir/checkout  ');
    await user.type(dialog.getByLabelText('Notes for Stripe'), ' Figma file and usability report. ');
    mine.mockResolvedValue([]);
    await user.click(dialog.getByRole('button', { name: 'Submit deliverables' }));

    await waitFor(() =>
      expect(submit).toHaveBeenCalledWith('app-in-progress', {
        linkUrl: 'https://github.com/amir/checkout',
        notes: 'Figma file and usability report.',
      }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(toast.success).toHaveBeenCalledWith('Deliverables submitted to Stripe');
    expect(await screen.findByText('No active projects right now')).toBeInTheDocument();
  });

  it('shows server-side field errors on the matching field', async () => {
    submit.mockRejectedValue(
      new ApiError(400, 'VALIDATION_ERROR', 'Invalid submission', [{ field: 'linkUrl', message: 'Link must be publicly accessible' }]),
    );
    const { user, dialog } = await openSubmitDialog();

    await user.type(dialog.getByLabelText('Link to your work'), 'https://github.com/amir/private');
    await user.click(dialog.getByRole('button', { name: 'Submit deliverables' }));

    expect(await dialog.findByText('Link must be publicly accessible')).toBeInTheDocument();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('still allows submitting when the deliverables cannot be loaded', async () => {
    getProject.mockRejectedValue(new ApiError(500, 'INTERNAL_ERROR', 'Boom'));
    const { dialog } = await openSubmitDialog();

    expect(await dialog.findByText(/couldn't load the expected deliverables/i)).toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Submit deliverables' })).toBeEnabled();
  });
});
