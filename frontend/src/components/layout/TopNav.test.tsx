import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { notificationsApi } from '../../api/endpoints';
import { companyUser, renderWithProviders, studentUser } from '../../test/render';
import { TopNav } from './TopNav';

vi.mock('../../api/endpoints', () => ({ notificationsApi: { list: vi.fn(), readAll: vi.fn() } }));

const list = vi.mocked(notificationsApi.list);

function mockUnread(unreadMessages: number) {
  list.mockResolvedValue({ items: [], unreadCount: 0, unreadMessages });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('TopNav', () => {
  it('shows the company items and an unread dot on Messages', async () => {
    mockUnread(2);
    renderWithProviders(<TopNav onStartTour={() => {}} />, { user: companyUser, route: '/company/talent' });
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(await within(nav).findByRole('link', { name: 'Messages, unread messages' })).toHaveAttribute('href', '/messages');
    expect(within(nav).getByRole('link', { name: 'Find Talent' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: 'Company Console' })).not.toHaveAttribute('aria-current');
    expect(within(nav).getByRole('button', { name: 'Open menu, unread messages' })).toBeInTheDocument();
  });

  it('shows no dot when every thread is read, and no "For Companies" for students', async () => {
    mockUnread(0);
    renderWithProviders(<TopNav onStartTour={() => {}} />, { user: studentUser, route: '/messages' });
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(await within(nav).findByRole('link', { name: 'Messages' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).queryByRole('link', { name: 'For Companies' })).not.toBeInTheDocument();
    expect(within(nav).getByRole('button', { name: 'Open menu' })).toBeInTheDocument();
  });

  it('lists the items with the dot in the mobile menu', async () => {
    const user = userEvent.setup();
    mockUnread(1);
    renderWithProviders(<TopNav onStartTour={() => {}} />, { user: studentUser, route: '/projects' });
    await user.click(await screen.findByRole('button', { name: 'Open menu, unread messages' }));
    const links = screen.getAllByRole('link', { name: /Messages/ });
    expect(links.map((link) => link.textContent)).toEqual(['Messages, unread messages', 'Messages, unread messages']);
  });

  it('keeps "For Companies" for guests and never asks for notifications', () => {
    renderWithProviders(<TopNav onStartTour={() => {}} />, { user: null, route: '/projects' });
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: 'For Companies' })).toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: /Messages/ })).not.toBeInTheDocument();
    expect(list).not.toHaveBeenCalled();
  });
});
