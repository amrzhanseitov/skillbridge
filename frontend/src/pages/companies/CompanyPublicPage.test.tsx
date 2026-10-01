import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import { companyPublicApi } from '../../api/endpoints';
import type { CompanyPublicProfile } from '../../api/types';
import { renderWithProviders, studentUser } from '../../test/render';
import { CompanyPublicPage } from './CompanyPublicPage';
import { COMPANY_ID, openProject, publicProfile, reviewExcerpt, stripeDetails } from './testFixtures';

vi.mock('../../api/endpoints', () => ({ companyPublicApi: { get: vi.fn() } }));

const getCompany = vi.mocked(companyPublicApi.get);

function renderPage(profile: CompanyPublicProfile | Error = publicProfile()) {
  if (profile instanceof Error) getCompany.mockRejectedValue(profile);
  else getCompany.mockResolvedValue(profile);
  return renderWithProviders(<CompanyPublicPage />, {
    user: studentUser,
    route: `/companies/${COMPANY_ID}`,
    path: '/companies/:companyId',
  });
}

async function header() {
  return within(await screen.findByRole('region', { name: 'About Stripe' }));
}

beforeEach(() => {
  getCompany.mockReset();
});

describe('CompanyPublicPage header', () => {
  it('shows the logo, name, verified badge, tagline and meta row', async () => {
    renderPage();

    const card = await header();
    expect(getCompany).toHaveBeenCalledWith(COMPANY_ID);
    expect(card.getByRole('heading', { level: 1, name: 'Stripe' })).toBeInTheDocument();
    expect(card.getByRole('img', { name: 'Stripe logo' })).toHaveAttribute('src', '/images/logos/stripe.png');
    expect(card.getByText('Verified')).toBeInTheDocument();
    expect(card.getByText('Payments infrastructure for the internet')).toBeInTheDocument();
    expect(card.getByText('Financial Technology')).toBeInTheDocument();
    const website = card.getByRole('link', { name: /stripe\.com/ });
    expect(website).toHaveAttribute('href', 'https://www.stripe.com/jobs');
    expect(website).toHaveAttribute('target', '_blank');
    expect(website).toHaveAttribute('rel', 'noopener noreferrer');
    expect(card.getByText('San Francisco, CA')).toBeInTheDocument();
    expect(card.getByText('1,000+ employees')).toBeInTheDocument();
    expect(card.getByText('On SkillBridge since Mar 2025')).toBeInTheDocument();
    expect(card.getByText(/financial infrastructure platform/)).toBeInTheDocument();
    expect(document.title).toBe('Stripe · SkillBridge');
  });

  it('shows no pill for an unverified company and skips empty brand fields', async () => {
    renderPage(
      publicProfile({
        company: {
          ...stripeDetails,
          isVerified: false,
          logoUrl: null,
          tagline: '',
          headquarters: '',
          teamSize: '',
          website: '',
          industry: '',
          description: '',
        },
      }),
    );

    const card = await header();
    expect(card.getByRole('img', { name: 'Stripe logo' })).toHaveTextContent('S');
    expect(card.queryByText('Verified')).not.toBeInTheDocument();
    expect(card.queryByText(/unverified|not verified/i)).not.toBeInTheDocument();
    expect(card.queryByRole('link')).not.toBeInTheDocument();
    expect(card.queryByText(/employees/)).not.toBeInTheDocument();
    expect(card.getByText('On SkillBridge since Mar 2025')).toBeInTheDocument();
  });

  it('renders the description as plain text, never as HTML', async () => {
    renderPage(publicProfile({ company: { ...stripeDetails, description: '<b>Bold</b> see https://stripe.com/about' } }));

    const card = await header();
    expect(card.getByText(/<b>Bold<\/b>/)).toBeInTheDocument();
    expect(card.getByRole('link', { name: 'https://stripe.com/about' })).toHaveAttribute('rel', 'noopener noreferrer nofollow ugc');
  });
});

describe('CompanyPublicPage stats', () => {
  it('shows open projects, projects completed with the average rating given, and students verified', async () => {
    renderPage();

    const stats = within(await screen.findByRole('list', { name: 'Company stats' }));
    expect(stats.getAllByRole('listitem')).toHaveLength(3);
    expect(stats.getByText('Open projects').nextSibling).toHaveTextContent('2');
    expect(stats.getByText('Projects completed').nextSibling).toHaveTextContent('14');
    expect(stats.getByText('★ 4.8 average rating given')).toBeInTheDocument();
    expect(stats.getByText('Students verified').nextSibling).toHaveTextContent('9');
  });

  it('leaves out the rating caption before the first review', async () => {
    renderPage(publicProfile({ stats: { ...publicProfile().stats, projectsCompleted: 0, averageRatingGiven: null } }));

    await screen.findByRole('list', { name: 'Company stats' });
    expect(screen.queryByText(/average rating given/)).not.toBeInTheDocument();
  });
});

describe('CompanyPublicPage open projects', () => {
  it('lists the open projects as project cards', async () => {
    renderPage();

    const section = within(await screen.findByRole('region', { name: 'Open projects' }));
    expect(section.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual([
      'UI Redesign for Mobile E-Commerce checkout flow',
      'Customer Success Automation Workflow Map',
    ]);
    expect(section.getByRole('link', { name: 'View Project: UI Redesign for Mobile E-Commerce checkout flow' })).toHaveAttribute(
      'href',
      '/projects/project-ui',
    );
    expect(section.queryByText(/Showing/)).not.toBeInTheDocument();
  });

  it('says how many are shown when the company has more than 12', async () => {
    const twelve = Array.from({ length: 12 }, (_, i) => openProject({ id: `p-${i}`, title: `Listing number ${i + 1}` }));
    renderPage(publicProfile({ openProjects: twelve, stats: { ...publicProfile().stats, openProjects: 20 } }));

    const section = within(await screen.findByRole('region', { name: 'Open projects' }));
    expect(section.getAllByRole('heading', { level: 3 })).toHaveLength(12);
    expect(section.getByText('Showing the 12 newest of 20')).toBeInTheDocument();
  });

  it('shows an empty state with a link to the marketplace', async () => {
    renderPage(publicProfile({ openProjects: [], stats: { ...publicProfile().stats, openProjects: 0 } }));

    const section = within(await screen.findByRole('region', { name: 'Open projects' }));
    expect(section.getByText('No open projects right now')).toBeInTheDocument();
    expect(section.getByRole('link', { name: 'Browse marketplace' })).toHaveAttribute('href', '/projects');
  });
});

describe('CompanyPublicPage "How we review"', () => {
  it('quotes review excerpts with the first name, project and rating, as plain text', async () => {
    renderPage(
      publicProfile({
        recentReviews: [
          reviewExcerpt(),
          reviewExcerpt({
            studentFirstName: 'Bea',
            rating: 4,
            projectTitle: 'Onboarding research',
            excerpt: 'Shared <i>notes</i> at https://notes.example.com/bea',
          }),
        ],
      }),
    );

    const section = within(await screen.findByRole('region', { name: 'How we review' }));
    const quotes = section.getAllByRole('listitem');
    expect(quotes).toHaveLength(2);
    const first = within(quotes[0] as HTMLElement);
    expect(first.getByText(/Excellent research and a polished prototype\./)).toBeInTheDocument();
    expect(first.getByText('Amir')).toBeInTheDocument();
    expect(first.getByText('Checkout usability audit')).toBeInTheDocument();
    expect(first.getByLabelText('Rated 4.8 out of 5')).toBeInTheDocument();
    const second = within(quotes[1] as HTMLElement);
    expect(second.getByText(/<i>notes<\/i>/)).toBeInTheDocument();
    expect(second.getByRole('link', { name: 'https://notes.example.com/bea' })).toHaveAttribute(
      'rel',
      'noopener noreferrer nofollow ugc',
    );
  });

  it('explains when there are no reviews to show yet', async () => {
    renderPage(publicProfile({ recentReviews: [] }));

    const section = within(await screen.findByRole('region', { name: 'How we review' }));
    expect(section.getByText('No public reviews yet')).toBeInTheDocument();
  });
});

describe('CompanyPublicPage states', () => {
  it('shows "Company not found" for a 404', async () => {
    renderPage(new ApiError(404, 'NOT_FOUND', 'Company not found'));

    expect(await screen.findByRole('heading', { name: 'Company not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse projects' })).toHaveAttribute('href', '/projects');
    expect(document.title).toBe('Company not found · SkillBridge');
  });

  it('offers a retry when loading fails', async () => {
    const user = userEvent.setup();
    getCompany.mockRejectedValueOnce(new ApiError(500, 'INTERNAL_ERROR', 'Server exploded'));
    getCompany.mockResolvedValue(publicProfile());
    renderWithProviders(<CompanyPublicPage />, { route: `/companies/${COMPANY_ID}`, path: '/companies/:companyId' });

    expect(await screen.findByText('Server exploded')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Stripe' })).toBeInTheDocument();
  });

  it('shows a skeleton while loading', () => {
    getCompany.mockReturnValue(new Promise(() => {}));
    renderWithProviders(<CompanyPublicPage />, { route: `/companies/${COMPANY_ID}`, path: '/companies/:companyId' });

    expect(screen.getByRole('status', { name: 'Loading company' })).toBeInTheDocument();
  });
});
