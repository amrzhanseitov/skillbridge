import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '../../test/render';
import { ProjectCard } from './ProjectCard';
import { makeSummary } from './testFixtures';

function renderCard(overrides: Parameters<typeof makeSummary>[0] = {}) {
  return renderWithProviders(<ProjectCard project={makeSummary(overrides)} />, { route: '/projects' });
}

describe('ProjectCard', () => {
  it('shows company, verified tag, title and only the first three skills', async () => {
    renderCard();
    expect(await screen.findByRole('heading', { name: 'UI Redesign for Mobile E-Commerce checkout flow' })).toBeInTheDocument();
    expect(screen.getByText('Stripe')).toBeInTheDocument();
    expect(screen.getByText('Verified')).toBeInTheDocument();
    const skills = within(screen.getByRole('list', { name: 'Skills' })).getAllByRole('listitem');
    expect(skills.map((item) => item.textContent)).toEqual(['Figma', 'Mobile UI', 'User Testing']);
    expect(screen.queryByText('Interactive Prototyping')).not.toBeInTheDocument();
  });

  it('shows duration, format, stipend and deadline in Figma format', async () => {
    renderCard({ workFormat: 'hybrid', location: 'SF', durationWeeks: 3 });
    expect(await screen.findByText('3 Weeks')).toBeInTheDocument();
    expect(screen.getByText('Hybrid (SF)')).toBeInTheDocument();
    expect(screen.getByText('$1,200 Stipend')).toHaveClass('text-success', 'font-semibold');
    expect(screen.getByText('Deadline: Oct 15, 2026')).toBeInTheDocument();
  });

  it('shows "Unpaid" in slate for unpaid projects', async () => {
    renderCard({ isPaid: false, stipendUsd: null });
    const unpaid = await screen.findByText('Unpaid');
    expect(unpaid).toHaveClass('text-body');
    expect(unpaid).not.toHaveClass('text-success');
  });

  it('hides the verified tag for unverified companies', async () => {
    renderCard({ company: { id: 'c1', name: 'Acme', logoUrl: null, isVerified: false, industry: 'Tools' } });
    expect(await screen.findByText('Acme')).toBeInTheDocument();
    expect(screen.queryByText('Verified')).not.toBeInTheDocument();
  });

  it('links to the project details page', async () => {
    renderCard();
    const link = await screen.findByRole('link', { name: /^View Project/ });
    expect(link).toHaveAttribute('href', '/projects/p-stripe-ui');
    expect(link).toHaveTextContent('View Project');
  });
});
