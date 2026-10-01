import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Composer } from './Composer';

function Harness({ onSend, initial = '' }: { readonly onSend: (body: string) => void; readonly initial?: string }) {
  const [value, setValue] = useState(initial);
  return <Composer counterpartName="Stripe" value={value} onChange={setValue} onSend={onSend} sending={false} />;
}

describe('Composer', () => {
  it('cannot send blank text; the Send button sends the trimmed body', async () => {
    const user = userEvent.setup();
    const onSend = vi.fn();
    render(<Harness onSend={onSend} />);
    const send = screen.getByRole('button', { name: 'Send' });
    expect(send).toBeDisabled();
    await user.type(screen.getByRole('textbox', { name: 'Message to Stripe' }), '   ');
    expect(send).toBeDisabled();
    await user.keyboard('{Enter}');
    expect(onSend).not.toHaveBeenCalled();
    await user.type(screen.getByRole('textbox'), 'Hello ');
    await user.click(send);
    expect(onSend).toHaveBeenCalledWith('Hello');
  });

  it('shows the counter from 1800 characters and caps the length at 2000', () => {
    const { rerender } = render(<Harness onSend={vi.fn()} initial={'x'.repeat(1799)} />);
    expect(screen.queryByText(/\/ 2000/)).not.toBeInTheDocument();
    rerender(<Harness key="long" onSend={vi.fn()} initial={'x'.repeat(1800)} />);
    expect(screen.getByText('1800 / 2000')).toBeInTheDocument();
    expect(screen.getByRole('textbox')).toHaveAttribute('maxLength', '2000');
    expect(screen.getByRole('textbox')).toHaveAccessibleDescription('1800 / 2000');
  });

  it('does not send while an IME composition is running', () => {
    const onSend = vi.fn();
    render(<Harness onSend={onSend} initial="こんにちは" />);
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter', isComposing: true });
    expect(onSend).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' });
    expect(onSend).toHaveBeenCalledWith('こんにちは');
  });
});
