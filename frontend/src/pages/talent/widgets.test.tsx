import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { ApiError } from '../../api/client';
import { shortlistApi } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import { companyUser, renderWithProviders, studentUser } from '../../test/render';
import { NotePopover } from './NotePopover';
import { ALEX_ID, makeMark } from './testFixtures';
import { ShortlistNotePreview, ShortlistToggle } from './widgets';

vi.mock('../../api/endpoints', () => ({
  shortlistApi: { list: vi.fn(), marks: vi.fn(), save: vi.fn(), remove: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const marks = vi.mocked(shortlistApi.marks);
const save = vi.mocked(shortlistApi.save);
const remove = vi.mocked(shortlistApi.remove);

function deferred<T>() {
  let resolve: (value: T) => void = () => {};
  let reject: (reason: unknown) => void = () => {};
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  vi.clearAllMocks();
  marks.mockResolvedValue([]);
});

describe('ShortlistToggle', () => {
  it('renders nothing for students and anonymous visitors', () => {
    const { container } = renderWithProviders(<ShortlistToggle studentId={ALEX_ID} studentName="Alex Mercer" />, { user: studentUser });
    expect(container).toBeEmptyDOMElement();
    expect(marks).not.toHaveBeenCalled();
  });

  it('adds optimistically and keeps the mark once the API confirms', async () => {
    const pending = deferred<ReturnType<typeof makeMark>>();
    save.mockReturnValue(pending.promise);
    const user = userEvent.setup();
    const { queryClient } = renderWithProviders(<ShortlistToggle studentId={ALEX_ID} studentName="Alex Mercer" />, { user: companyUser });

    const button = await screen.findByRole('button', { name: 'Add Alex Mercer to shortlist' });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);

    expect(screen.getByRole('button', { name: 'Remove Alex Mercer from shortlist' })).toHaveAttribute('aria-pressed', 'true');
    expect(save).toHaveBeenCalledWith(ALEX_ID);
    marks.mockResolvedValue([makeMark()]);
    pending.resolve(makeMark());
    await waitFor(() => expect(queryClient.getQueryData(qk.shortlistMarks)).toEqual([makeMark()]));
    expect(screen.getByRole('button', { name: 'Remove Alex Mercer from shortlist' })).toBeInTheDocument();
  });

  it('rolls back and shows the error when the API refuses', async () => {
    save.mockRejectedValue(new ApiError(409, 'CONFLICT', 'Your shortlist is full (200)'));
    const user = userEvent.setup();
    renderWithProviders(<ShortlistToggle studentId={ALEX_ID} studentName="Alex Mercer" />, { user: companyUser });

    const button = await screen.findByRole('button', { name: 'Add Alex Mercer to shortlist' });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Your shortlist is full (200)'));
    expect(screen.getByRole('button', { name: 'Add Alex Mercer to shortlist' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('removes a shortlisted student (button variant)', async () => {
    marks.mockResolvedValue([makeMark()]);
    remove.mockResolvedValue({ ok: true });
    const user = userEvent.setup();
    renderWithProviders(<ShortlistToggle studentId={ALEX_ID} studentName="Alex Mercer" variant="button" />, { user: companyUser });

    const button = await screen.findByRole('button', { name: 'Remove Alex Mercer from shortlist' });
    expect(button).toHaveTextContent('Shortlisted');
    marks.mockResolvedValue([]);
    await user.click(button);

    expect(remove).toHaveBeenCalledWith(ALEX_ID);
    expect(await screen.findByRole('button', { name: 'Add Alex Mercer to shortlist' })).toHaveTextContent('Shortlist');
  });
});

describe('ShortlistNotePreview', () => {
  it('shows the private note and tags as plain text for the company only', async () => {
    marks.mockResolvedValue([makeMark({ note: 'Great <b>dataviz</b> https://example.com/work', tags: ['frontend'] })]);
    renderWithProviders(<ShortlistNotePreview studentId={ALEX_ID} />, { user: companyUser });

    const preview = await screen.findByRole('region', { name: 'Your note' });
    expect(preview).toHaveTextContent('Great <b>dataviz</b>');
    expect(screen.getByRole('link', { name: 'https://example.com/work' })).toHaveAttribute('rel', 'noopener noreferrer nofollow ugc');
    expect(screen.getByText('#frontend')).toBeInTheDocument();
  });

  it('renders nothing without a note', async () => {
    marks.mockResolvedValue([makeMark()]);
    const { container } = renderWithProviders(<ShortlistNotePreview studentId={ALEX_ID} />, { user: companyUser });
    await waitFor(() => expect(marks).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});

describe('NotePopover', () => {
  it('saves the trimmed note and the tags, then closes', async () => {
    marks.mockResolvedValue([makeMark({ tags: ['alumni'] })]);
    save.mockResolvedValue(makeMark({ note: 'dataviz lead', tags: ['alumni', 'frontend'] }));
    const user = userEvent.setup();
    renderWithProviders(<NotePopover studentId={ALEX_ID} studentName="Alex Mercer" />, { user: companyUser });

    await user.click(await screen.findByRole('button', { name: 'Edit note about Alex Mercer' }));
    await user.type(screen.getByLabelText('Private note'), '  dataviz lead  ');
    await user.type(screen.getByLabelText('Tags'), 'frontend{Enter}');
    await user.click(screen.getByRole('button', { name: 'Save note' }));

    expect(save).toHaveBeenCalledWith(ALEX_ID, { note: 'dataviz lead', tags: ['alumni', 'frontend'] });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(toast.success).toHaveBeenCalledWith('Note saved');
  });

  it('keeps the popover open and shows the server error', async () => {
    save.mockRejectedValue(new ApiError(404, 'NOT_FOUND', 'Student not found'));
    const user = userEvent.setup();
    renderWithProviders(<NotePopover studentId={ALEX_ID} studentName="Alex Mercer" />, { user: companyUser });

    await user.click(await screen.findByRole('button', { name: 'Add note about Alex Mercer' }));
    await user.type(screen.getByLabelText('Private note'), 'hello');
    await user.click(screen.getByRole('button', { name: 'Save note' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Student not found');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
