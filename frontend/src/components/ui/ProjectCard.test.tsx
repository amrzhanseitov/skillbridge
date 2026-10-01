import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ProjectSummary } from '../../api/types';
import { makeMatch, skillMatch } from '../../test/fixtures';
import { renderWithProviders } from '../../test/render';
import { makeSummary } from '../../pages/marketplace/testFixtures';
import { ProjectCard } from './ProjectCard';

function renderCard(project: ProjectSummary) {
  return renderWithProviders(<ProjectCard project={project} />, { route: '/projects' });
}

describe('ProjectCard (v0.0.2 student fit)', () => {
  it('shows the match chip and marks the skills the student has', async () => {
    const match = makeMatch(60, [
      skillMatch('Figma', 'verified', 2, 4.8),
      skillMatch('Mobile UI', 'self_reported'),
      skillMatch('User Testing', 'missing'),
      skillMatch('Interactive Prototyping', 'missing'),
    ]);
    renderCard(makeSummary({ match }));
    expect(await screen.findByText('60% match')).toBeInTheDocument();
    const skills = within(screen.getByRole('list', { name: 'Skills' })).getAllByRole('listitem');
    expect(skills.map((item) => item.textContent)).toEqual([
      'Figma, you have this skill',
      'Mobile UI, you have this skill',
      'User Testing',
    ]);
  });

  it('hides a match below 40 and shows nothing without one', async () => {
    renderCard(makeSummary({ match: makeMatch(30, [skillMatch('Figma', 'self_reported')]) }));
    expect(await screen.findByText('Stripe')).toBeInTheDocument();
    expect(screen.queryByText('30% match')).not.toBeInTheDocument();
    expect(screen.getByText('Figma').parentElement).toHaveTextContent('Figma, you have this skill');
  });
});
