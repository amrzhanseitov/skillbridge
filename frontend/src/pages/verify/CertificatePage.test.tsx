import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import { certificatesApi } from '../../api/endpoints';
import { TEST_CERTIFICATE_CODE } from '../../test/fixtures';
import { companyUser, renderWithProviders } from '../../test/render';
import { CertificatePage } from './CertificatePage';
import { AMIR_ID, privateCertificate, testCertificate } from './testData';

vi.mock('../../api/endpoints', () => ({ certificatesApi: { get: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const getCertificate = vi.mocked(certificatesApi.get);
const CERT_URL = `${window.location.origin}/verify/${TEST_CERTIFICATE_CODE}`;

function renderPage(code: string = TEST_CERTIFICATE_CODE, user: typeof companyUser | null = null) {
  return renderWithProviders(<CertificatePage />, { user, route: `/verify/${code}`, path: '/verify/:code' });
}

/** Call after userEvent.setup(), which installs its own clipboard stub. */
function mockClipboard(writeText: (text: string) => Promise<void>) {
  Object.defineProperty(window.navigator, 'clipboard', { value: { writeText }, configurable: true });
}

async function findCertificate(): Promise<HTMLElement> {
  return screen.findByRole('article', { name: /Verified project certificate/ });
}

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('CertificatePage', () => {
  it('renders the certificate for an anonymous visitor', async () => {
    getCertificate.mockResolvedValue(testCertificate);
    renderPage();

    const card = await findCertificate();
    expect(getCertificate).toHaveBeenCalledWith(TEST_CERTIFICATE_CODE);
    expect(within(card).getByRole('heading', { level: 1, name: 'Amir Zhanseitov' })).toBeInTheDocument();
    expect(within(card).getByText('UI Redesign for checkout')).toBeInTheDocument();
    expect(within(card).getByText('Stripe')).toBeInTheDocument();
    expect(within(card).getByText('Verified')).toBeInTheDocument();
    expect(within(card).getByRole('img', { name: 'Stripe logo' })).toBeInTheDocument();
    expect(within(card).getByText('4.8 / 5.0')).toBeInTheDocument();
    expect(within(card).getByText('Sep 15, 2026')).toBeInTheDocument();
    expect(within(card).getByText('4 weeks')).toBeInTheDocument();
    expect(within(card).getByText(TEST_CERTIFICATE_CODE)).toBeInTheDocument();
    expect(within(card).getByText('Verified by SkillBridge')).toBeInTheDocument();
    expect(within(card).getByText(CERT_URL)).toBeInTheDocument();
    expect(document.title).toBe('Certificate · Amir Zhanseitov · SkillBridge');
  });

  it('lists the verified skills as chips', async () => {
    getCertificate.mockResolvedValue(testCertificate);
    renderPage();

    const skills = within(await findCertificate()).getByRole('list', { name: 'Verified skills' });
    expect(within(skills).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Figma', 'User Testing']);
  });

  it('quotes the company feedback as plain text with safe links', async () => {
    getCertificate.mockResolvedValue(testCertificate);
    renderPage();

    const card = await findCertificate();
    expect(within(card).getByText(/Excellent research and a polished prototype/)).toBeInTheDocument();
    const link = within(card).getByRole('link', { name: 'https://example.com/case-study' });
    expect(link).toHaveAttribute('rel', 'noopener noreferrer nofollow ugc');
    expect(within(card).getByText('Feedback from Stripe')).toBeInTheDocument();
  });

  it('links the company page and, while the profile is public, the student passport', async () => {
    getCertificate.mockResolvedValue(testCertificate);
    renderPage();

    await findCertificate();
    expect(screen.getByRole('link', { name: /View Amir's Skill Passport/ })).toHaveAttribute(
      'href',
      `/students/${AMIR_ID}/passport`,
    );
    expect(screen.getByRole('link', { name: 'Stripe' })).toHaveAttribute('href', `/companies/${testCertificate.company.id}`);
  });

  it('shows no passport link and no verified tag when the profile is private and the company unverified', async () => {
    getCertificate.mockResolvedValue(privateCertificate);
    renderPage();

    const card = await findCertificate();
    expect(within(card).getByRole('heading', { level: 1, name: 'Amir Zhanseitov' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Skill Passport/ })).not.toBeInTheDocument();
    expect(within(card).queryByText('Verified')).not.toBeInTheDocument();
  });

  it('builds the "Add to LinkedIn" link with the certificate fields', async () => {
    getCertificate.mockResolvedValue(testCertificate);
    renderPage();

    await findCertificate();
    const link = screen.getByRole('link', { name: /Add to LinkedIn/ });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    const url = new URL(link.getAttribute('href') ?? '');
    expect(url.searchParams.get('startTask')).toBe('CERTIFICATION_NAME');
    expect(url.searchParams.get('organizationName')).toBe('SkillBridge');
    expect(url.searchParams.get('certUrl')).toBe(CERT_URL);
    expect(url.searchParams.get('certId')).toBe(TEST_CERTIFICATE_CODE);
  });

  it('copies the verification link', async () => {
    getCertificate.mockResolvedValue(testCertificate);
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    mockClipboard(writeText);
    renderPage();

    await findCertificate();
    await user.click(screen.getByRole('button', { name: 'Copy link' }));

    expect(writeText).toHaveBeenCalledWith(CERT_URL);
    expect(toast.success).toHaveBeenCalledWith('Certificate link copied');
  });

  it('shows the link for manual copying when the clipboard is unavailable', async () => {
    getCertificate.mockResolvedValue(testCertificate);
    const user = userEvent.setup();
    mockClipboard(() => Promise.reject(new Error('denied')));
    renderPage();

    await findCertificate();
    await user.click(screen.getByRole('button', { name: 'Copy link' }));

    expect(toast.error).toHaveBeenCalledWith('Could not copy the link', { description: CERT_URL });
  });

  it('prints the page', async () => {
    getCertificate.mockResolvedValue(testCertificate);
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    renderPage();

    await findCertificate();
    await user.click(screen.getByRole('button', { name: 'Print' }));

    expect(print).toHaveBeenCalledTimes(1);
  });

  it('shows "Certificate not found" for an unknown code', async () => {
    getCertificate.mockRejectedValue(new ApiError(404, 'NOT_FOUND', 'Certificate not found'));
    renderPage('0123456789AB', companyUser);

    expect(await screen.findByRole('heading', { name: 'Certificate not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse projects' })).toHaveAttribute('href', '/projects');
  });

  it('does not even ask the server about a malformed code', async () => {
    renderPage('not-a-code');

    expect(await screen.findByRole('heading', { name: 'Certificate not found' })).toBeInTheDocument();
    expect(getCertificate).not.toHaveBeenCalled();
    expect(document.title).toBe('Certificate not found · SkillBridge');
  });

  it('offers a retry when the certificate cannot be loaded', async () => {
    getCertificate.mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the server.'));
    getCertificate.mockResolvedValueOnce(testCertificate);
    const user = userEvent.setup();
    renderPage();

    expect(await screen.findByText('Cannot reach the server.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await findCertificate()).toBeInTheDocument();
  });

  it('shows a placeholder shaped like the certificate while it loads', () => {
    getCertificate.mockReturnValue(new Promise(() => {}));
    renderPage();

    expect(screen.getByRole('status', { name: 'Loading certificate' })).toBeInTheDocument();
  });
});
