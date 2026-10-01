import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { makeMatch } from '../../test/fixtures';
import { isMatchVisible, MatchPill } from './MatchPill';

describe('MatchPill', () => {
  it('shows the score with the label colour', () => {
    const { rerender } = render(<MatchPill match={makeMatch(92)} />);
    expect(screen.getByText('92% match')).toHaveClass('bg-success-bg', 'text-success-ink');
    expect(screen.getByText('92% match')).toHaveAttribute('title', 'Strong match: 92% of the required skills');

    rerender(<MatchPill match={makeMatch(65)} />);
    expect(screen.getByText('65% match')).toHaveClass('bg-info-bg', 'text-info-ink');

    rerender(<MatchPill match={makeMatch(10)} />);
    expect(screen.getByText('10% match')).toHaveClass('bg-line', 'text-body');
  });

  it('renders nothing without a match', () => {
    const { container } = render(<MatchPill match={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('hides scores below 40 from students but not from companies', () => {
    const { container, rerender } = render(<MatchPill match={makeMatch(39)} audience="student" />);
    expect(container).toBeEmptyDOMElement();
    rerender(<MatchPill match={makeMatch(40)} audience="student" />);
    expect(screen.getByText('40% match')).toBeInTheDocument();
    rerender(<MatchPill match={makeMatch(10)} audience="company" />);
    expect(screen.getByText('10% match')).toBeInTheDocument();
    expect(isMatchVisible(makeMatch(39), 'student')).toBe(false);
    expect(isMatchVisible(undefined)).toBe(false);
  });
});
