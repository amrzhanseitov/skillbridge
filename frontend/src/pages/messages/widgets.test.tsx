import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { messagesApi, notificationsApi } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import { companyUser, renderWithProviders, studentUser } from '../../test/render';
import {
  APPLICATION_ID,
  buildThread,
  buildThreadList,
  buildThreadMessage,
  buildThreadSummary,
  companyCounterpart,
  OTHER_APPLICATION_ID,
  STRIPE,
  studentCounterpart,
} from './testData';
import { MessageButton } from './widgets';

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

function renderButton(user = studentUser, props: Partial<Parameters<typeof MessageButton>[0]> = {}) {
  return renderWithProviders(<MessageButton applicationId={APPLICATION_ID} counterpartName="Stripe" {...props} />, {
    user,
    route: '/my-projects',
  });
}

async function openDrawer(name = 'Message Stripe') {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name }));
  return { user, dialog: await screen.findByRole('dialog') };
}

describe('MessageButton', () => {
  it('renders nothing for visitors and fetches nothing until it is opened', () => {
    renderWithProviders(<MessageButton applicationId={APPLICATION_ID} counterpartName="Stripe" />, { user: null });
    expect(screen.queryByRole('button')).not.toBeInTheDocument();

    renderButton(studentUser, { label: 'Say hi to Stripe' });
    expect(screen.getByRole('button', { name: 'Say hi to Stripe' })).toHaveTextContent('Say hi to Stripe');
    expect(api.thread).not.toHaveBeenCalled();
    expect(api.threads).not.toHaveBeenCalled();
    expect(notificationsApi.list).not.toHaveBeenCalled();
  });

  it('shows the unread dot from the thread list once the bell reports unread threads', async () => {
    api.threads.mockResolvedValue(
      buildThreadList([
        buildThreadSummary({ applicationId: APPLICATION_ID, unreadCount: 2 }),
        buildThreadSummary({ applicationId: OTHER_APPLICATION_ID, unreadCount: 0 }),
      ]),
    );
    const { queryClient } = renderButton(studentUser, { variant: 'icon' });
    expect(screen.getByRole('button', { name: 'Message Stripe' })).toBeInTheDocument();
    queryClient.setQueryData(qk.notifications, { items: [], unreadCount: 1, unreadMessages: 1 });
    expect(await screen.findByRole('button', { name: 'Message Stripe, unread messages' })).toBeInTheDocument();
    expect(api.threads).toHaveBeenCalledTimes(1);
  });
});

describe('ConversationDrawer', () => {
  it('shows the company, the "Not verified yet" chip, the safety hint and marks the thread read', async () => {
    const unverified = { ...STRIPE, isVerified: false };
    api.thread.mockResolvedValue(
      buildThread({
        counterpart: companyCounterpart(unverified),
        items: [buildThreadMessage({ body: 'Welcome aboard, see https://stripe.com/brief', mine: false })],
      }),
    );
    renderButton();
    const { dialog } = await openDrawer();

    expect(await within(dialog).findByText('Not verified yet')).toBeInTheDocument();
    expect(within(dialog).getByRole('heading', { name: /Stripe/ })).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'UI Redesign for checkout' })).toHaveAttribute(
      'href',
      '/projects/00000000-0000-4000-8000-0000000000b1',
    );
    expect(within(dialog).getByText('Never share passwords or pay to get a project.')).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'https://stripe.com/brief' })).toHaveAttribute(
      'rel',
      'noopener noreferrer nofollow ugc',
    );
    expect(within(dialog).getByText('Today')).toBeInTheDocument();
    await waitFor(() => expect(api.markRead).toHaveBeenCalledWith(APPLICATION_ID));
    expect(api.thread).toHaveBeenCalledWith(APPLICATION_ID);
  });

  it('sends on Enter (trimmed), keeps Shift+Enter as a new line and appends the sent message', async () => {
    api.thread.mockResolvedValue(buildThread({ applicationStatus: 'in_progress', items: [buildThreadMessage({ body: 'Hi Amir' })] }));
    api.send.mockResolvedValue(buildThreadMessage({ id: 'sent', body: 'First line\nSecond line', mine: true, senderRole: 'student' }));
    renderButton();
    const { user, dialog } = await openDrawer();
    const box = await within(dialog).findByRole('textbox', { name: 'Message to Stripe' });

    await user.type(box, '  First line{Shift>}{Enter}{/Shift}Second line  ');
    expect(api.send).not.toHaveBeenCalled();
    await user.keyboard('{Enter}');

    await waitFor(() => expect(api.send).toHaveBeenCalledWith(APPLICATION_ID, { body: 'First line\nSecond line' }));
    expect(await within(dialog).findByText(/First line/)).toBeInTheDocument();
    await waitFor(() => expect(box).toHaveValue(''));
  });

  it('replaces the composer with the read-only reason', async () => {
    api.thread.mockResolvedValue(
      buildThread({
        applicationStatus: 'declined',
        canSend: false,
        readOnlyReason: 'This conversation is closed',
        items: [buildThreadMessage()],
      }),
    );
    renderButton();
    const { dialog } = await openDrawer();
    expect(await within(dialog).findByRole('status')).toHaveTextContent('This conversation is closed');
    expect(within(dialog).queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('starts empty with "Ask {Company} about the brief" and suggestion chips that fill the composer', async () => {
    api.thread.mockResolvedValue(buildThread());
    renderButton();
    const { user, dialog } = await openDrawer();
    expect(await within(dialog).findByRole('heading', { name: 'Ask Stripe about the brief' })).toBeInTheDocument();
    expect(within(dialog).getByText(/You can send one message until Stripe replies/)).toBeInTheDocument();
    const chips = within(within(dialog).getByRole('list', { name: 'Suggestions' })).getAllByRole('button');
    expect(chips).toHaveLength(3);
    await user.click(chips[1] as HTMLElement);
    expect(within(dialog).getByRole('textbox', { name: 'Message to Stripe' })).toHaveValue('Which tools or files should I use?');
    expect(api.send).not.toHaveBeenCalled();
  });

  it('for companies shows the student, links the profile, and has no safety hint or block option', async () => {
    api.thread.mockResolvedValue(
      buildThread({ counterpart: studentCounterpart(), items: [buildThreadMessage({ senderRole: 'student' })] }),
    );
    renderButton(companyUser, { counterpartName: 'Amir Zhanseitov' });
    const { user, dialog } = await openDrawer('Message Amir Zhanseitov');
    expect(await within(dialog).findByRole('link', { name: 'Amir Zhanseitov' })).toHaveAttribute(
      'href',
      '/students/00000000-0000-4000-8000-000000000001',
    );
    expect(within(dialog).queryByText('Never share passwords or pay to get a project.')).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Message options' }));
    expect(screen.getByRole('button', { name: 'Report message' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Block/ })).not.toBeInTheDocument();
  });

  it('polls with `after` and merges only the newer messages', async () => {
    const first = buildThreadMessage({ id: 'first', body: 'First', createdAt: '2026-09-26T10:00:00.000Z' });
    api.thread.mockResolvedValue(buildThread({ items: [] }));
    api.thread.mockResolvedValueOnce(buildThread({ items: [first] }));
    api.thread.mockResolvedValueOnce(
      buildThread({ items: [buildThreadMessage({ id: 'second', body: 'Second', createdAt: '2026-09-26T10:01:00.000Z' })] }),
    );
    const { queryClient } = renderButton();
    const { dialog } = await openDrawer();
    expect(await within(dialog).findByText('First')).toBeInTheDocument();

    await queryClient.refetchQueries({ queryKey: qk.thread(APPLICATION_ID) });
    expect(await within(dialog).findByText('Second')).toBeInTheDocument();
    expect(within(dialog).getByText('First')).toBeInTheDocument();
    expect(api.thread).toHaveBeenNthCalledWith(1, APPLICATION_ID);
    expect(api.thread).toHaveBeenNthCalledWith(2, APPLICATION_ID, '2026-09-26T10:00:00.000Z');
    expect(api.thread).toHaveBeenLastCalledWith(APPLICATION_ID, '2026-09-26T10:01:00.000Z');
  });
});

describe('ConversationDrawer read-only and empty', () => {
  it('shows neutral copy and no suggestions when an empty thread is read-only', async () => {
    api.markRead.mockResolvedValue({ ok: true });
    api.thread.mockResolvedValue(
      buildThread({ canSend: false, readOnlyReason: "Vercel doesn't have an active SkillBridge account yet" }),
    );
    renderButton();
    const { dialog } = await openDrawer();
    expect(await within(dialog).findByRole('heading', { name: 'No messages yet' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('list', { name: 'Suggestions' })).not.toBeInTheDocument();
    expect(within(dialog).getByRole('status')).toHaveTextContent("Vercel doesn't have an active SkillBridge account yet");
  });
});
