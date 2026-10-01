import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import { companyApi } from '../../api/endpoints';
import { companyUser, renderWithProviders } from '../../test/render';
import { CreateProjectPage } from './CreateProjectPage';
import { projectDetails } from './testFixtures';

vi.mock('../../api/endpoints', () => ({
  companyApi: { createProject: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const createProject = vi.mocked(companyApi.createProject);

function renderPage() {
  return renderWithProviders(<CreateProjectPage />, {
    user: companyUser,
    route: '/company/projects/new',
    extraRoutes: [
      { path: '/company/projects/:projectId', element: <div data-testid="manage-page" /> },
      { path: '/company', element: <div data-testid="console-page" /> },
    ],
  });
}

async function fillRequiredFields(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Project Title'), 'Design a pricing page');
  await user.type(screen.getByLabelText('Detailed Task Description'), 'Audit our pricing page and propose a new layout.');
  await user.type(screen.getByLabelText('Required Skills (Tags)'), 'Figma{Enter}');
  await user.type(screen.getByLabelText('Expected Deliverables Checklist'), 'Figma file with the layout{Enter}');
  await user.type(screen.getByLabelText('Stipend amount in USD'), '1200');
}

describe('CreateProjectPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the Figma form with its defaults', () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'Publish a Micro-Project' })).toBeInTheDocument();
    expect(screen.getByLabelText('Estimated Duration')).toHaveValue('4');
    expect(screen.getByRole('radio', { name: 'Remote Only' })).toBeChecked();
    expect(screen.getByRole('switch', { name: 'Paid Project' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.queryByRole('list', { name: 'Selected skills' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Office location')).not.toBeInTheDocument();
  });

  it('adds skills with Enter or comma, rejects duplicates and removes tags', async () => {
    const user = userEvent.setup();
    renderPage();
    const input = screen.getByLabelText('Required Skills (Tags)');

    await user.type(input, 'Figma{Enter}');
    await user.type(input, 'Design Tokens,');
    const tags = screen.getByRole('list', { name: 'Selected skills' });
    expect(within(tags).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Figma', 'Design Tokens']);
    expect(input).toHaveValue('');

    await user.type(input, 'figma{Enter}');
    expect(screen.getAllByText('“Figma” is already on the list').length).toBeGreaterThan(0);
    expect(within(tags).getAllByRole('listitem')).toHaveLength(2);
    expect(input).toHaveValue('');

    await user.click(screen.getByRole('button', { name: 'Remove Figma' }));
    expect(within(tags).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Design Tokens']);
  });

  it('disables the amount when the project is unpaid and shows the location for hybrid work', async () => {
    const user = userEvent.setup();
    renderPage();
    const amount = screen.getByLabelText('Stipend amount in USD');
    expect(amount).toBeEnabled();

    await user.click(screen.getByRole('switch', { name: 'Paid Project' }));
    expect(screen.getByRole('switch', { name: 'Paid Project' })).toHaveAttribute('aria-checked', 'false');
    expect(amount).toBeDisabled();

    await user.click(screen.getByRole('radio', { name: 'Hybrid' }));
    expect(screen.getByLabelText('Office location')).toBeInTheDocument();
  });

  it('shows inline errors and does not publish an incomplete form', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole('button', { name: 'Publish Project Listing' }));

    expect(screen.getByText('Enter a project title')).toBeInTheDocument();
    expect(screen.getByText('Describe the task for students')).toBeInTheDocument();
    expect(screen.getByText('Add at least one required skill')).toBeInTheDocument();
    expect(screen.getByText('Enter the stipend amount')).toBeInTheDocument();
    expect(screen.getByText('Add at least one expected deliverable')).toBeInTheDocument();
    expect(screen.getByLabelText('Project Title')).toHaveFocus();
    expect(createProject).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Project Title'), 'Short');
    expect(screen.queryByText('Enter a project title')).not.toBeInTheDocument();
  });

  it('publishes the listing and opens its manage page', async () => {
    createProject.mockResolvedValue(projectDetails({ id: 'new-project' }));
    const user = userEvent.setup();
    renderPage();
    await fillRequiredFields(user);
    await user.click(screen.getByRole('button', { name: 'Publish Project Listing' }));

    expect(await screen.findByTestId('manage-page')).toBeInTheDocument();
    expect(createProject).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Design a pricing page',
        category: '',
        skills: ['Figma'],
        deliverables: ['Figma file with the layout'],
        durationWeeks: 4,
        workFormat: 'remote',
        location: '',
        isPaid: true,
        stipendUsd: 1200,
      }),
    );
    expect(toast.success).toHaveBeenCalledWith('Project published');
  });

  it('adds text still typed in the skill input when publishing', async () => {
    createProject.mockResolvedValue(projectDetails({ id: 'new-project' }));
    const user = userEvent.setup();
    renderPage();
    await fillRequiredFields(user);
    await user.type(screen.getByLabelText('Required Skills (Tags)'), 'Pricing');
    await user.click(screen.getByRole('button', { name: 'Publish Project Listing' }));
    await screen.findByTestId('manage-page');
    expect(createProject.mock.calls[0]?.[0].skills).toEqual(['Figma', 'Pricing']);
  });

  it('does not publish while typed text cannot be added to the list', async () => {
    const user = userEvent.setup();
    renderPage();
    await fillRequiredFields(user);
    const skills = screen.getByLabelText('Required Skills (Tags)');
    await user.type(skills, 'x'.repeat(41));
    await user.click(screen.getByRole('button', { name: 'Publish Project Listing' }));

    expect(screen.getByText('Each skill can be up to 40 characters')).toBeInTheDocument();
    expect(skills).toHaveFocus();
    expect(skills).toHaveValue('x'.repeat(41));
    expect(createProject).not.toHaveBeenCalled();

    await user.type(skills, '{Backspace}');
    expect(screen.queryByText('Each skill can be up to 40 characters')).not.toBeInTheDocument();
  });

  it('shows server field errors next to the fields', async () => {
    createProject.mockRejectedValue(
      new ApiError(400, 'VALIDATION_ERROR', 'deadline: must be after today', [
        { field: 'deadline', message: 'Deadline must be a future date' },
      ]),
    );
    const user = userEvent.setup();
    renderPage();
    await fillRequiredFields(user);
    await user.click(screen.getByRole('button', { name: 'Publish Project Listing' }));

    expect(await screen.findByText('Deadline must be a future date')).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledWith('Please fix the highlighted fields');
  });

  it('asks before discarding a dirty draft', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.type(screen.getByLabelText('Project Title'), 'Half-written');
    await user.click(screen.getByRole('link', { name: 'Cancel Draft' }));

    const dialog = await screen.findByRole('dialog', { name: 'Discard this draft?' });
    await user.click(within(dialog).getByRole('button', { name: 'Discard draft' }));
    await waitFor(() => expect(screen.getByTestId('console-page')).toBeInTheDocument());
  });

  it('leaves an untouched form without asking', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole('link', { name: 'Cancel Draft' }));
    expect(await screen.findByTestId('console-page')).toBeInTheDocument();
  });
});
