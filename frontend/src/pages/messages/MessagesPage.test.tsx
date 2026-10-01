import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { messagesApi, studentsApi } from '../../api/endpoints';
import type { StudentVisibility } from '../../api/types';
import { companyUser, renderWithProviders, studentUser } from '../../test/render';
import { MessagesPage } from './MessagesPage';
import {
  APPLICATION_ID,
  buildThread,
  buildThreadList,
  buildThreadMessage,
  buildThreadSummary,
  OTHER_APPLICATION_ID,
  studentCounterpart,
} from './testData';

vi.mock('../../api/endpoints', () => ({
  messagesApi: { threads: vi.fn(), thread: vi.fn(), send: vi.fn(), markRead: vi.fn(), report: vi.fn() },
  notificationsApi: { list: vi.fn() },
  studentsApi: { blockCompany: vi.fn() },
}));

const api = vi.mocked(messagesApi);

beforeEach(() => {
  vi.resetAllMocks();
  api.markRead.mockResolvedValue({ ok: true });
});

function renderPage(route = '/messages', user = studentUser) {
  return renderWithProviders(<MessagesPage />, { user, route, path: '/messages' });
}

const twoThreads = buildThreadList([
  buildThreadSummary({
    applicationId: APPLICATION_ID,
    unreadCount: 2,
    lastMessage: { preview: 'Can you start Monday?', createdAt: new Date().toISOString(), mine: false },
  }),
  buildThreadSummary({
    applicationId: OTHER_APPLICATION_ID,
    project: { id: 'p2', title: 'API docs audit' },
    lastMessage: { preview: 'Thanks!', createdAt: new Date().toISOString(), mine: true },
  }),
]);

describe('MessagesPage', () => {
  it('lists threads newest first with previews and unread dots, and prompts to pick one', async () => {
    api.threads.mockResolvedValue(twoThreads);
    renderPage();
    const nav = await screen.findByRole('navigation', { name: 'Conversations' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      `/messages?application=${APPLICATION_ID}`,
      `/messages?application=${OTHER_APPLICATION_ID}`,
    ]);
    expect(links[0]).toHaveTextContent('Can you start Monday?');
    expect(links[0]).toHaveTextContent('2 unread');
    expect(links[1]).toHaveTextContent('You: Thanks!');
    expect(links[1]).not.toHaveTextContent('unread');
    expect(screen.getByRole('heading', { name: 'Select a conversation' })).toBeInTheDocument();
    expect(api.thread).not.toHaveBeenCalled();
  });

  it('opens ?application= in the conversation pane and marks it read', async () => {
    api.threads.mockResolvedValue(twoThreads);
    api.thread.mockResolvedValue(buildThread({ items: [buildThreadMessage({ body: 'Can you start Monday?' })] }));
    renderPage(`/messages?application=${APPLICATION_ID}`);
    const pane = await screen.findByRole('region', { name: 'Conversation with Stripe' });
    expect(within(pane).getByText('Can you start Monday?', { selector: 'div' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { current: 'page' })[0]).toHaveAttribute('href', `/messages?application=${APPLICATION_ID}`);
    expect(within(pane).getByRole('link', { name: 'All conversations' })).toHaveAttribute('href', '/messages');
    await waitFor(() => expect(api.markRead).toHaveBeenCalledWith(APPLICATION_ID));
  });

  it('shows an empty inbox with the next step for each role', async () => {
    api.threads.mockResolvedValue(buildThreadList([]));
    renderPage();
    expect(await screen.findByRole('heading', { name: 'No messages yet' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to My Projects' })).toHaveAttribute('href', '/my-projects');
  });

  it('shows an error with retry when the thread list fails', async () => {
    api.threads.mockRejectedValue(new Error('offline'));
    renderPage('/messages', companyUser);
    expect(await screen.findByRole('heading', { name: 'We could not load your messages' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('reports a message with an optional reason', async () => {
    const user = userEvent.setup();
    api.threads.mockResolvedValue(buildThreadList([buildThreadSummary({ counterpart: studentCounterpart() })]));
    api.thread.mockResolvedValue(
      buildThread({ counterpart: studentCounterpart(), items: [buildThreadMessage({ id: 'm1', body: 'Pay a fee first' })] }),
    );
    api.report.mockResolvedValue({ ok: true });
    renderPage(`/messages?application=${APPLICATION_ID}`, companyUser);

    await user.click(await screen.findByRole('button', { name: 'Message options' }));
    await user.click(screen.getByRole('button', { name: 'Report message' }));
    const dialog = await screen.findByRole('dialog', { name: 'Report this message?' });
    await user.type(within(dialog).getByRole('textbox'), '  Asks for money ');
    await user.click(within(dialog).getByRole('button', { name: 'Report message' }));
    await waitFor(() => expect(api.report).toHaveBeenCalledWith('m1', { reason: 'Asks for money' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Report this message?' })).not.toBeInTheDocument());
  });

  it('lets a student block the company from the message menu', async () => {
    const user = userEvent.setup();
    api.threads.mockResolvedValue(buildThreadList([buildThreadSummary()]));
    api.thread.mockResolvedValue(buildThread({ items: [buildThreadMessage({ body: 'Send us your password' })] }));
    vi.mocked(studentsApi.blockCompany).mockResolvedValue({} as StudentVisibility);
    renderPage(`/messages?application=${APPLICATION_ID}`);

    await user.click(await screen.findByRole('button', { name: 'Message options' }));
    await user.click(screen.getByRole('button', { name: 'Block Stripe' }));
    const dialog = await screen.findByRole('dialog', { name: 'Block Stripe?' });
    await user.click(within(dialog).getByRole('button', { name: 'Block Stripe' }));
    await waitFor(() => expect(studentsApi.blockCompany).toHaveBeenCalledWith('00000000-0000-4000-8000-0000000000c1'));
  });
});
