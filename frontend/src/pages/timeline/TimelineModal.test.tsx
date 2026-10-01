import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import { applicationsApi } from '../../api/endpoints';
import type { ApplicationEvent } from '../../api/types';
import { companyUser, renderWithProviders, studentUser } from '../../test/render';
import { TimelineButton } from './widgets';

vi.mock('../../api/endpoints', () => ({ applicationsApi: { events: vi.fn() } }));

const events = vi.mocked(applicationsApi.events);
const APP_ID = 'app-1';
const CHANGE_NOTE = 'Please add the mobile breakpoints: https://example.com/spec';

function event(id: string, type: ApplicationEvent['type'], actorRole: ApplicationEvent['actorRole'], createdAt: string, note = ''): ApplicationEvent {
  return { id, type, actorRole, createdAt, note };
}

const HISTORY: readonly ApplicationEvent[] = [
  event('e1', 'applied', null, '2026-09-01T09:00:00.000Z'),
  event('e2', 'accepted', 'company', '2026-09-02T09:00:00.000Z'),
  event('e3', 'submitted', 'student', '2026-09-10T09:00:00.000Z'),
  event('e4', 'changes_requested', 'company', '2026-09-11T09:00:00.000Z', CHANGE_NOTE),
  event('e5', 'resubmitted', 'student', '2026-09-12T09:00:00.000Z'),
  event('e6', 'reviewed', 'company', '2026-09-13T09:00:00.000Z'),
];

function renderButton(user = studentUser, props: Partial<Parameters<typeof TimelineButton>[0]> = {}) {
  return renderWithProviders(<TimelineButton applicationId={APP_ID} title="UI Redesign for checkout" {...props} />, { user });
}

async function openTimeline() {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: /Activity/ }));
  return { user, dialog: await screen.findByRole('dialog', { name: 'Activity' }) };
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('TimelineButton', () => {
  it('loads nothing until it is opened', () => {
    renderButton();

    expect(screen.getByRole('button', { name: 'Activity: UI Redesign for checkout' })).toBeInTheDocument();
    expect(events).not.toHaveBeenCalled();
  });

  it('takes a custom label and a link style', () => {
    renderButton(studentUser, { label: 'History', variant: 'link' });

    const button = screen.getByRole('button', { name: 'History: UI Redesign for checkout' });
    expect(button.className).toContain('hover:underline');
  });

  it('opens a vertical timeline, oldest first, with actors, times and notes', async () => {
    events.mockResolvedValue([...HISTORY]);
    renderButton();

    const { dialog } = await openTimeline();

    expect(within(dialog).getByText('UI Redesign for checkout')).toBeInTheDocument();
    const items = await within(dialog).findAllByRole('listitem');
    expect(events).toHaveBeenCalledWith(APP_ID);
    expect(items.map((item) => within(item).getByRole('heading').textContent)).toEqual([
      'Applied',
      'Accepted, work started',
      'Work submitted',
      'Changes requested',
      'Work resubmitted',
      'Reviewed, project completed',
    ]);
    expect(within(items[1] as HTMLElement).getByText('Company')).toBeInTheDocument();
    expect(within(items[2] as HTMLElement).getByText('You')).toBeInTheDocument();
    expect(within(items[0] as HTMLElement).queryByText('You')).not.toBeInTheDocument();
    const time = (items[0] as HTMLElement).querySelector('time');
    expect(time).toHaveAttribute('dateTime', '2026-09-01T09:00:00.000Z');
  });

  it('renders notes as plain text with safe links', async () => {
    events.mockResolvedValue([...HISTORY]);
    renderButton();

    const { dialog } = await openTimeline();

    const link = await within(dialog).findByRole('link', { name: 'https://example.com/spec' });
    expect(link).toHaveAttribute('rel', 'noopener noreferrer nofollow ugc');
    expect(within(dialog).getByText(/Please add the mobile breakpoints/)).toBeInTheDocument();
  });

  it('names the student as the other side for the company', async () => {
    events.mockResolvedValue([...HISTORY]);
    renderButton(companyUser);

    const { dialog } = await openTimeline();

    const items = await within(dialog).findAllByRole('listitem');
    expect(within(items[1] as HTMLElement).getByText('You')).toBeInTheDocument();
    expect(within(items[2] as HTMLElement).getByText('Student')).toBeInTheDocument();
  });

  it('shows an empty state when nothing has happened yet', async () => {
    events.mockResolvedValue([]);
    renderButton();

    const { dialog } = await openTimeline();

    expect(await within(dialog).findByText('No activity yet')).toBeInTheDocument();
  });

  it('shows the error with a retry', async () => {
    events.mockRejectedValueOnce(new ApiError(403, 'FORBIDDEN', 'You do not have access to this resource'));
    events.mockResolvedValueOnce([...HISTORY]);
    renderButton();

    const { user, dialog } = await openTimeline();

    expect(await within(dialog).findByText('You do not have access to this resource')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Try again' }));
    expect(await within(dialog).findByText('Reviewed, project completed')).toBeInTheDocument();
  });

  it('shows a placeholder while loading and closes again', async () => {
    events.mockReturnValue(new Promise(() => {}));
    renderButton();

    const { user, dialog } = await openTimeline();

    expect(within(dialog).getByRole('status', { name: 'Loading activity' })).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
