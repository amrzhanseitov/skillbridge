import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { DURATION_OPTIONS, type FilterOption } from './filters';
import { FilterDropdown } from './FilterDropdown';
import type { OptionsStatus } from './menu';

interface HarnessProps {
  readonly initial?: string | null;
  readonly options?: readonly FilterOption<string>[];
  readonly status?: OptionsStatus;
  readonly searchable?: boolean;
}

function Harness({ initial = null, options = DURATION_OPTIONS, status = 'ready', searchable = false }: HarnessProps) {
  const [value, setValue] = useState<string | null>(initial);
  return (
    <>
      <FilterDropdown
        label="Duration"
        options={options}
        value={value}
        onChange={setValue}
        status={status}
        searchable={searchable}
      />
      <button type="button">Next control</button>
    </>
  );
}

const option = (name: string) => screen.getByRole('menuitemradio', { name });

describe('FilterDropdown focus management', () => {
  it('moves focus to the first option on open, or to the selected one', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Harness />);
    await user.click(screen.getByRole('button', { name: 'Duration' }));
    expect(option('1–3 weeks')).toHaveFocus();
    unmount();

    render(<Harness initial="long" />);
    await user.click(screen.getByRole('button', { name: 'Duration: 7+ weeks' }));
    expect(option('7+ weeks')).toHaveFocus();
    expect(option('7+ weeks')).toHaveAttribute('aria-checked', 'true');
  });

  it('supports arrow keys, Home and End between options', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: 'Duration' }));

    await user.keyboard('{ArrowDown}');
    expect(option('4–6 weeks')).toHaveFocus();
    await user.keyboard('{End}');
    expect(option('7+ weeks')).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(option('1–3 weeks')).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(option('7+ weeks')).toHaveFocus();
    await user.keyboard('{Home}');
    expect(option('1–3 weeks')).toHaveFocus();
  });

  it('returns focus to the chip after choosing an option', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: 'Duration' }));
    await user.keyboard('{ArrowDown}{Enter}');

    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Duration: 4–6 weeks' })).toHaveFocus();
  });

  it('closes on Escape and returns focus to the chip', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: 'Duration' }));
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Duration' })).toHaveFocus();
  });

  it('closes when focus leaves with Tab', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: 'Duration' }));
    await user.tab();

    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next control' })).toHaveFocus();
  });

  it('returns focus to the chip after clearing with ×', async () => {
    const user = userEvent.setup();
    render(<Harness initial="short" />);
    await user.click(screen.getByRole('button', { name: 'Clear Duration filter' }));

    expect(screen.getByRole('button', { name: 'Duration' })).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Clear Duration filter' })).not.toBeInTheDocument();
  });

  it('focuses the filter input of searchable menus; ArrowDown jumps to the first match', async () => {
    const user = userEvent.setup();
    render(<Harness searchable />);
    await user.click(screen.getByRole('button', { name: 'Duration' }));

    const input = screen.getByRole('textbox', { name: 'Filter duration' });
    expect(input).toHaveFocus();
    await user.type(input, '7');
    await user.keyboard('{ArrowDown}');
    expect(option('7+ weeks')).toHaveFocus();
  });

  it('moves focus into the menu once options that were loading arrive', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Harness options={[]} status="loading" />);
    const chip = screen.getByRole('button', { name: 'Duration' });
    await user.click(chip);
    expect(screen.getByRole('status', { name: 'Loading options' })).toBeInTheDocument();
    expect(chip).toHaveFocus();

    rerender(<Harness options={DURATION_OPTIONS} status="ready" />);

    expect(option('1–3 weeks')).toHaveFocus();
  });
});
