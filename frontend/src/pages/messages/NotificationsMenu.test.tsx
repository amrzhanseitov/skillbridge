/** Tests for components/layout/NotificationsMenu (owned by the messages track, kept in its folder). */
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { notificationsApi } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import type { NotificationList } from '../../api/types';
import { NotificationsMenu } from '../../components/layout/NotificationsMenu';
import { renderWithProviders, studentUser } from '../../test/render';

vi.mock('../../api/endpoints', () => ({ notificationsApi: { list: vi.fn(), readAll: vi.fn(), read: vi.fn() } }));

const api = vi.mocked(notificationsApi);

const LIST: NotificationList = {
  items: [
    {
      id: 'n1',
      message: 'New message from Stripe about UI Redesign',
      link: '/messages?application=a1',
      readAt: null,
      createdAt: new Date().toISOString(),
    },
    { id: 'n2', message: 'Stripe accepted your application', link: '/my-projects', readAt: null, createdAt: new Date().toISOString() },
    { id: 'n3', message: 'Old news', link: '/passport', readAt: new Date().toISOString(), createdAt: new Date().toISOString() },
  ],
  unreadCount: 2,
  unreadMessages: 1,
};

beforeEach(() => {
  vi.resetAllMocks();
  api.list.mockResolvedValue(LIST);
});

/** The first render of a file can be slow on a loaded machine: wait longer for the bell's data. */
function findBell(name: string) {
  return screen.findByRole('button', { name }, { timeout: 5000 });
}

function renderMenu() {
  return renderWithProviders(<NotificationsMenu />, {
    user: studentUser,
    route: '/projects',
    extraRoutes: [{ path: '/messages', element: <p>Inbox page</p> }],
  });
}

describe('NotificationsMenu', () => {
  it('opening and closing the bell marks nothing read', async () => {
    const user = userEvent.setup();
    renderMenu();
    const bell = await findBell('Notifications, 2 unread');
    await user.click(bell);
    expect(await screen.findByText('Old news')).toBeInTheDocument();
    await user.click(bell);
    await user.click(bell);
    await user.keyboard('{Escape}');
    expect(api.readAll).not.toHaveBeenCalled();
    expect(api.read).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Notifications, 2 unread' })).toBeInTheDocument();
  });

  it('clicking an unread item marks only that item read and follows its link', async () => {
    const user = userEvent.setup();
    api.read.mockResolvedValue({ unreadCount: 1 });
    const { queryClient } = renderMenu();
    await user.click(await findBell('Notifications, 2 unread'));
    await user.click(await screen.findByRole('button', { name: /New message from Stripe/ }));
    expect(api.read).toHaveBeenCalledWith('n1');
    expect(api.read).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Inbox page')).toBeInTheDocument();
    await waitFor(() => expect(queryClient.getQueryData<NotificationList>(qk.notifications)?.unreadCount).toBe(1));
    const items = queryClient.getQueryData<NotificationList>(qk.notifications)?.items ?? [];
    expect(items.map((item) => Boolean(item.readAt))).toEqual([true, false, true]);
  });

  it('does not call the API again for an item that is already read', async () => {
    const user = userEvent.setup();
    renderMenu();
    await user.click(await findBell('Notifications, 2 unread'));
    await user.click(await screen.findByRole('button', { name: /Old news/ }));
    expect(api.read).not.toHaveBeenCalled();
  });

  it('"Mark all as read" still marks everything read', async () => {
    const user = userEvent.setup();
    api.readAll.mockResolvedValue({ unreadCount: 0 });
    renderMenu();
    await user.click(await findBell('Notifications, 2 unread'));
    await user.click(await screen.findByRole('button', { name: 'Mark all as read' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Notifications' })).toBeInTheDocument());
    expect(api.readAll).toHaveBeenCalledTimes(1);
  });
});
