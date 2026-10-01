import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DueDateLabel } from './DueDateLabel';

describe('DueDateLabel', () => {
  it('reads "Due Oct 12 · 9 days left" in the neutral colour', () => {
    render(<DueDateLabel dueDate="2026-10-12" today="2026-10-03" />);
    const label = screen.getByText('Due Oct 12 · 9 days left');
    expect(label).toHaveAttribute('dateTime', '2026-10-12');
    expect(label.parentElement).toHaveClass('text-body');
  });

  it('turns warning within 3 days and danger once overdue', () => {
    const { rerender } = render(<DueDateLabel dueDate="2026-10-05" today="2026-10-03" />);
    expect(screen.getByText('Due Oct 05 · 2 days left').parentElement).toHaveClass('text-warning-ink');
    rerender(<DueDateLabel dueDate="2026-10-03" today="2026-10-03" />);
    expect(screen.getByText('Due Oct 03 · due today').parentElement).toHaveClass('text-warning-ink');
    rerender(<DueDateLabel dueDate="2026-10-01" today="2026-10-03" />);
    expect(screen.getByText('Due Oct 01 · 2 days overdue').parentElement).toHaveClass('text-danger-ink');
  });

  it('drops the prefix in compact mode (DUE column)', () => {
    render(<DueDateLabel dueDate="2026-10-12" today="2026-10-03" compact showIcon={false} />);
    expect(screen.getByText('Oct 12 · 9 days left')).toBeInTheDocument();
  });
});
