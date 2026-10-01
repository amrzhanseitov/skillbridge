import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../../api/client';
import { companyApi } from '../../../api/endpoints';
import { INVALIDATE } from '../../../api/queryKeys';
import type { CompanyDetails } from '../../../api/types';
import { companyUser, renderWithProviders } from '../../../test/render';
import { stripe } from '../testFixtures';
import { EditCompanyProfileModal } from './EditCompanyProfileModal';

vi.mock('../../../api/endpoints', () => ({
  companyApi: { updateProfile: vi.fn(), uploadLogo: vi.fn(), removeLogo: vi.fn() },
  MAX_AVATAR_BYTES: 2 * 1024 * 1024,
  AVATAR_TYPES: ['image/png', 'image/jpeg', 'image/webp'],
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const updateProfile = vi.mocked(companyApi.updateProfile);
const branded: CompanyDetails = { ...stripe, tagline: 'Payments infrastructure', headquarters: 'San Francisco, CA', teamSize: '1000+' };

function renderModal(company: CompanyDetails = branded) {
  const onClose = vi.fn();
  const result = renderWithProviders(<EditCompanyProfileModal company={company} onClose={onClose} />, {
    user: companyUser,
    route: '/company',
  });
  return { ...result, onClose, dialog: within(screen.getByRole('dialog', { name: 'Edit company profile' })) };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('EditCompanyProfileModal brand fields', () => {
  it('shows the logo uploader, the brand fields and a link to the public page', () => {
    const { dialog } = renderModal();

    expect(dialog.getByRole('button', { name: 'Upload logo' })).toBeInTheDocument();
    expect(dialog.getByLabelText('Tagline')).toHaveValue('Payments infrastructure');
    expect(dialog.getByLabelText('Tagline')).toHaveAttribute('maxLength', '140');
    expect(dialog.getByText('23 / 140')).toBeInTheDocument();
    expect(dialog.getByLabelText('Headquarters')).toHaveValue('San Francisco, CA');
    expect(dialog.getByLabelText('Headquarters')).toHaveAttribute('maxLength', '80');
    expect(dialog.getByLabelText('Team size')).toHaveValue('1000+');
    const link = dialog.getByRole('link', { name: /View public page/ });
    expect(link).toHaveAttribute('href', `/companies/${stripe.id}`);
    expect(link).toHaveAttribute('target', '_blank');
  });

  it('saves the edited brand fields and refreshes every view of the brand', async () => {
    const user = userEvent.setup();
    updateProfile.mockResolvedValue({ ...branded, tagline: 'Financial infrastructure', teamSize: '201-1000' });
    const { dialog, onClose, queryClient } = renderModal();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');

    await user.clear(dialog.getByLabelText('Tagline'));
    await user.type(dialog.getByLabelText('Tagline'), '  Financial infrastructure ');
    await user.selectOptions(dialog.getByLabelText('Team size'), '201–1,000 employees');
    await user.click(dialog.getByRole('button', { name: 'Save profile' }));

    expect(updateProfile).toHaveBeenCalledWith({
      name: 'Stripe',
      industry: 'Financial Technology',
      website: 'https://stripe.com',
      description: 'Stripe is a financial infrastructure platform for the internet.',
      tagline: 'Financial infrastructure',
      teamSize: '201-1000',
    });
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(toast.success).toHaveBeenCalledWith('Company profile updated');
    for (const queryKey of INVALIDATE.companyBrand) expect(invalidate).toHaveBeenCalledWith({ queryKey });
  });

  it('lets the company clear the team size', async () => {
    const user = userEvent.setup();
    updateProfile.mockResolvedValue({ ...branded, teamSize: '' });
    const { dialog } = renderModal();

    await user.selectOptions(dialog.getByLabelText('Team size'), 'Not specified');
    await user.click(dialog.getByRole('button', { name: 'Save profile' }));

    expect(updateProfile).toHaveBeenCalledWith(expect.objectContaining({ teamSize: '' }));
  });

  it('shows server field errors under the brand fields', async () => {
    const user = userEvent.setup();
    updateProfile.mockRejectedValue(
      new ApiError(400, 'VALIDATION_ERROR', 'headquarters: Headquarters must be at most 80 characters', [
        { field: 'headquarters', message: 'Headquarters must be at most 80 characters' },
      ]),
    );
    const { dialog } = renderModal();

    await user.type(dialog.getByLabelText('Headquarters'), ' HQ');
    await user.click(dialog.getByRole('button', { name: 'Save profile' }));

    expect(await dialog.findByText('Headquarters must be at most 80 characters')).toBeInTheDocument();
    expect(dialog.getByLabelText('Headquarters')).toHaveAttribute('aria-invalid', 'true');
    expect(toast.error).not.toHaveBeenCalled();
  });
});
