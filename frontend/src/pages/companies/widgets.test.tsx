import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import { companyApi } from '../../api/endpoints';
import { INVALIDATE, qk } from '../../api/queryKeys';
import type { CompanyDashboard, CompanyDetails } from '../../api/types';
import { companyUser, renderWithProviders } from '../../test/render';
import { dashboard } from '../company/testFixtures';
import { stripeDetails } from './testFixtures';
import { CompanyLogoUploader } from './widgets';

vi.mock('../../api/endpoints', () => ({
  companyApi: { uploadLogo: vi.fn(), removeLogo: vi.fn() },
  MAX_AVATAR_BYTES: 2 * 1024 * 1024,
  AVATAR_TYPES: ['image/png', 'image/jpeg', 'image/webp'],
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const company = vi.mocked(companyApi);
const NEW_LOGO = '/uploads/logos/11111111-2222-4333-8444-555555555555.png';
const noLogo: CompanyDetails = { ...stripeDetails, logoUrl: null };

function image(name: string, type: string, size = 1024): File {
  const file = new File(['x'], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

function renderUploader(details: CompanyDetails = noLogo) {
  const result = renderWithProviders(<CompanyLogoUploader company={details} />, { user: companyUser, route: '/company' });
  result.queryClient.setQueryData<CompanyDashboard>(qk.companyDashboard, dashboard({ company: details }));
  return result;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('CompanyLogoUploader', () => {
  it('shows a square preview with the company initial and the upload rules', () => {
    renderUploader();

    const preview = screen.getByRole('img', { name: 'Stripe logo' });
    expect(preview).toHaveTextContent('S');
    expect(preview).toHaveClass('rounded-lg!');
    expect(screen.getByText('Company logo')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Upload logo' })).toHaveAccessibleDescription('PNG, JPG or WebP, up to 2 MB');
    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument();
  });

  it('checks the type and size before uploading (never SVG)', async () => {
    const user = userEvent.setup({ applyAccept: false });
    renderUploader();
    const input = screen.getByLabelText('Company logo file');

    await user.upload(input, image('logo.svg', 'image/svg+xml'));
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a PNG, JPG or WebP image.');
    await user.upload(input, image('huge.png', 'image/png', 3 * 1024 * 1024));
    expect(screen.getByRole('alert')).toHaveTextContent('This image is larger than 2 MB. Choose a smaller one.');
    expect(company.uploadLogo).not.toHaveBeenCalled();
  });

  it('uploads right away, shows the new logo and refreshes every view of the brand', async () => {
    const user = userEvent.setup();
    company.uploadLogo.mockResolvedValue(NEW_LOGO);
    const { queryClient } = renderUploader();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const file = image('logo.png', 'image/png');

    await user.upload(screen.getByLabelText('Company logo file'), file);

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Company logo updated'));
    expect(company.uploadLogo).toHaveBeenCalledWith(file);
    expect(screen.getByRole('img', { name: 'Stripe logo' })).toHaveAttribute('src', NEW_LOGO);
    expect(screen.getByRole('button', { name: 'Change logo' })).toBeInTheDocument();
    expect(queryClient.getQueryData<CompanyDashboard>(qk.companyDashboard)?.company.logoUrl).toBe(NEW_LOGO);
    for (const queryKey of INVALIDATE.companyBrand) expect(invalidate).toHaveBeenCalledWith({ queryKey });
  });

  it('shows the server message when the upload is rejected', async () => {
    const user = userEvent.setup();
    company.uploadLogo.mockRejectedValue(new ApiError(400, 'VALIDATION_ERROR', 'This file is not a PNG, JPEG or WebP image'));
    renderUploader();

    await user.upload(screen.getByLabelText('Company logo file'), image('fake.png', 'image/png'));

    expect(await screen.findByRole('alert')).toHaveTextContent('This file is not a PNG, JPEG or WebP image');
    expect(toast.error).toHaveBeenCalledWith('This file is not a PNG, JPEG or WebP image');
    expect(screen.getByRole('img', { name: 'Stripe logo' })).toHaveTextContent('S');
  });

  it('removes the current logo', async () => {
    const user = userEvent.setup();
    company.removeLogo.mockResolvedValue({ logoUrl: null });
    const { queryClient } = renderUploader(stripeDetails);
    expect(screen.getByRole('img', { name: 'Stripe logo' })).toHaveAttribute('src', '/images/logos/stripe.png');

    await user.click(screen.getByRole('button', { name: 'Remove' }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Company logo removed'));
    expect(screen.getByRole('img', { name: 'Stripe logo' })).toHaveTextContent('S');
    expect(queryClient.getQueryData<CompanyDashboard>(qk.companyDashboard)?.company.logoUrl).toBeNull();
  });
});
