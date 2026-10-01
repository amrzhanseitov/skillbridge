import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { skillMatch } from '../../test/fixtures';
import { SkillEvidenceList, verifiedTitle } from './SkillEvidenceList';

const skills = [
  skillMatch('React', 'verified', 3, 4.8),
  skillMatch('D3.js', 'self_reported'),
  skillMatch('Data Viz', 'missing'),
];

describe('SkillEvidenceList', () => {
  it('draws verified, self-reported and missing chips with screen-reader text', () => {
    render(<SkillEvidenceList skills={skills} />);
    const list = screen.getByRole('list', { name: 'Required skills' });
    const items = within(list).getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual([
      'React, verified in 3 projects · avg 4.8',
      'D3.js, self-reported',
      'Data Viz, missing',
    ]);
    expect(screen.getByText('React').parentElement).toHaveAttribute('title', 'Verified in 3 projects · avg 4.8');
    expect(screen.getByText('React').parentElement).toHaveClass('bg-success-bg');
    expect(screen.getByText('D3.js').parentElement).toHaveClass('bg-tag');
    expect(screen.getByText('Data Viz').parentElement).toHaveClass('border-dashed', 'text-muted');
  });

  it('shows "Not yet" on missing skills for students', () => {
    render(<SkillEvidenceList skills={skills} audience="student" label="Your fit" />);
    const missing = screen.getByText('Data Viz').parentElement;
    expect(missing).toHaveTextContent("Data Viz· Not yet, you don't have this skill yet");
    expect(screen.getByRole('list', { name: 'Your fit' })).toBeInTheDocument();
  });

  it('limits the chips and counts the rest', () => {
    render(<SkillEvidenceList skills={skills} max={1} />);
    expect(screen.getByText('+2 more')).toBeInTheDocument();
    expect(screen.queryByText('D3.js')).not.toBeInTheDocument();
  });

  it('renders nothing for an empty list and words single projects', () => {
    const { container } = render(<SkillEvidenceList skills={[]} />);
    expect(container).toBeEmptyDOMElement();
    expect(verifiedTitle({ projectCount: 1, averageRating: null })).toBe('Verified in 1 project');
  });
});
