import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '../../test/render';
import { CompanyLink, companyPath } from './CompanyLink';
import { ProgressBar } from './ProgressBar';

describe('ProgressBar', () => {
  it('exposes a clamped, rounded value', () => {
    const { rerender } = render(<ProgressBar value={74.6} label="Your fit" tone="success" />);
    const bar = screen.getByRole('progressbar', { name: 'Your fit' });
    expect(bar).toHaveAttribute('aria-valuenow', '75');
    expect(bar.firstElementChild).toHaveStyle({ width: '75%' });
    expect(bar.firstElementChild).toHaveClass('bg-success');
    rerender(<ProgressBar value={140} label="Your fit" />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
    rerender(<ProgressBar value={Number.NaN} label="Your fit" size="sm" />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
  });
});

describe('CompanyLink', () => {
  it('links to the public company page', async () => {
    renderWithProviders(<CompanyLink company={{ id: 'c 1', name: 'Stripe' }} />, { route: '/projects' });
    expect(await screen.findByRole('link', { name: 'Stripe' })).toHaveAttribute('href', '/companies/c%201');
    expect(companyPath('c1')).toBe('/companies/c1');
  });
});
