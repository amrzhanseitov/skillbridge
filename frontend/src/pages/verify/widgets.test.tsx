import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { TEST_CERTIFICATE_CODE } from '../../test/fixtures';
import { renderWithProviders } from '../../test/render';
import { CertificateLink } from './widgets';

function renderLink(ui: ReactElement) {
  return renderWithProviders(ui, {
    route: '/',
    path: '/',
    extraRoutes: [{ path: '/verify/:code', element: <p>Certificate page</p> }],
  });
}

describe('CertificateLink', () => {
  it('links to the public certificate with the default label', async () => {
    const user = userEvent.setup();
    renderLink(<CertificateLink code={TEST_CERTIFICATE_CODE} />);

    const link = screen.getByRole('link', { name: 'View certificate' });
    expect(link).toHaveAttribute('href', `/verify/${TEST_CERTIFICATE_CODE}`);

    await user.click(link);
    expect(await screen.findByText('Certificate page')).toBeInTheDocument();
  });

  it('upper-cases the code and takes a custom label', () => {
    renderLink(<CertificateLink code="a1b2c3d4e5f6" label="Certificate" />);

    expect(screen.getByRole('link', { name: 'Certificate' })).toHaveAttribute('href', '/verify/A1B2C3D4E5F6');
  });

  it('renders as a secondary button when asked', () => {
    renderLink(<CertificateLink code={TEST_CERTIFICATE_CODE} variant="button" className="extra" />);

    const link = screen.getByRole('link', { name: 'View certificate' });
    expect(link.className).toContain('border-line');
    expect(link.className).toContain('extra');
  });

  it('renders nothing without a code', () => {
    const { container } = renderLink(<CertificateLink code="" />);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(container.querySelector('a')).toBeNull();
  });
});
