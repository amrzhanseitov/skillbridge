import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import { assistantApi } from '../../api/endpoints';
import { renderWithProviders, studentUser } from '../../test/render';
import { AssistantWidget } from './AssistantWidget';

vi.mock('../../api/endpoints', () => ({ assistantApi: { chat: vi.fn() } }));

const chat = vi.mocked(assistantApi.chat);

// jsdom cannot scroll; the widget scrolls the list to the newest message.
Element.prototype.scrollTo = () => {};

beforeEach(() => {
  vi.clearAllMocks();
});

async function openAndAsk(question: string) {
  const user = userEvent.setup();
  renderWithProviders(<AssistantWidget />, { user: studentUser });
  await user.click(screen.getByRole('button', { name: 'Ask AI' }));
  await user.type(screen.getByRole('textbox', { name: 'Message to AI assistant' }), `${question}{Enter}`);
  return user;
}

describe('AssistantWidget', () => {
  it('sends the whole conversation and shows the model answer', async () => {
    chat.mockResolvedValueOnce('Start with the Recommended strip.').mockResolvedValueOnce('You are welcome!');
    const user = await openAndAsk('Which project should I pick?');
    expect(await screen.findByText('Start with the Recommended strip.')).toBeInTheDocument();

    await user.type(screen.getByRole('textbox', { name: 'Message to AI assistant' }), 'Thanks{Enter}');

    expect(await screen.findByText('You are welcome!')).toBeInTheDocument();
    expect(chat.mock.lastCall?.[0]).toEqual({
      messages: [
        { role: 'user', text: 'Which project should I pick?' },
        { role: 'assistant', text: 'Start with the Recommended strip.' },
        { role: 'user', text: 'Thanks' },
      ],
    });
  });

  it('shows the error and leaves it out of the next request', async () => {
    chat.mockRejectedValueOnce(new ApiError(503, 'SERVICE_UNAVAILABLE', 'The free AI limit is used up for now.'));
    chat.mockResolvedValueOnce('Back online.');
    const user = await openAndAsk('Hello');
    expect(await screen.findByText('The free AI limit is used up for now.')).toBeInTheDocument();

    await user.type(screen.getByRole('textbox', { name: 'Message to AI assistant' }), 'Again{Enter}');

    expect(await screen.findByText('Back online.')).toBeInTheDocument();
    expect(chat.mock.lastCall?.[0]).toEqual({
      messages: [
        { role: 'user', text: 'Hello' },
        { role: 'user', text: 'Again' },
      ],
    });
  });
});
