import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders, studentUser } from '../test/render';
import { notificationsApi } from './endpoints';
import { useUnreadMessagesCount } from './useUnreadMessagesCount';

vi.mock('./endpoints', () => ({ notificationsApi: { list: vi.fn() } }));

const list = vi.mocked(notificationsApi.list);

function Probe() {
  return <p data-testid="count">{useUnreadMessagesCount()}</p>;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('useUnreadMessagesCount', () => {
  it('reads unreadMessages from the notifications payload', async () => {
    list.mockResolvedValue({ items: [], unreadCount: 3, unreadMessages: 2 });
    renderWithProviders(<Probe />, { user: studentUser, route: '/projects' });
    await waitFor(() => expect(screen.getByTestId('count')).toHaveTextContent('2'));
    expect(list).toHaveBeenCalledTimes(1);
  });

  it('is 0 and never fetches for visitors', async () => {
    renderWithProviders(<Probe />, { user: null, route: '/projects' });
    expect(await screen.findByTestId('count')).toHaveTextContent('0');
    expect(list).not.toHaveBeenCalled();
  });
});
