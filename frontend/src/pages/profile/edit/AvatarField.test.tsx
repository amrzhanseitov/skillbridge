import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../../api/client';
import { accountApi } from '../../../api/endpoints';
import { qk } from '../../../api/queryKeys';
import type { StudentProfilePayload } from '../../../api/types';
import { renderWithProviders, studentUser } from '../../../test/render';
import { amirPayload } from '../profileFixtures';
import { AvatarField } from './AvatarField';
import { avatarFileError } from './avatarFile';

vi.mock('../../../api/endpoints', () => ({
  accountApi: { uploadAvatar: vi.fn(), removeAvatar: vi.fn() },
  MAX_AVATAR_BYTES: 2 * 1024 * 1024,
  AVATAR_TYPES: ['image/png', 'image/jpeg', 'image/webp'],
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const account = vi.mocked(accountApi);
const NEW_URL = '/uploads/avatars/new-photo.png';

function image(name: string, type: string, size = 1024): File {
  const file = new File(['x'], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

function renderField(avatarUrl: string | null = null) {
  const result = renderWithProviders(<AvatarField name="Amir Zhanseitov" avatarUrl={avatarUrl} />, {
    user: studentUser,
    route: '/profile/edit',
  });
  result.queryClient.setQueryData(qk.myProfile, amirPayload);
  result.queryClient.setQueryData(qk.me, studentUser);
  return result;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('avatarFileError', () => {
  it('accepts PNG, JPEG and WebP up to 2 MB', () => {
    expect(avatarFileError(image('a.png', 'image/png'))).toBeUndefined();
    expect(avatarFileError(image('a.jpg', 'image/jpeg', 2 * 1024 * 1024))).toBeUndefined();
    expect(avatarFileError(image('a.webp', 'image/webp'))).toBeUndefined();
  });

  it('rejects other types, empty and oversized files', () => {
    expect(avatarFileError(image('a.svg', 'image/svg+xml'))).toBe('Choose a PNG, JPG or WebP image.');
    expect(avatarFileError(image('a.pdf', 'application/pdf'))).toBe('Choose a PNG, JPG or WebP image.');
    expect(avatarFileError(image('a.png', 'image/png', 0))).toBe('This file is empty. Choose another image.');
    expect(avatarFileError(image('a.png', 'image/png', 2 * 1024 * 1024 + 1))).toBe(
      'This image is larger than 2 MB. Choose a smaller one.',
    );
  });
});

describe('AvatarField', () => {
  it('validates the file type and size before uploading', async () => {
    const user = userEvent.setup({ applyAccept: false });
    renderField();
    const input = screen.getByLabelText('Profile photo file');

    await user.upload(input, image('resume.pdf', 'application/pdf'));
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a PNG, JPG or WebP image.');

    await user.upload(input, image('huge.png', 'image/png', 3 * 1024 * 1024));
    expect(screen.getByRole('alert')).toHaveTextContent('This image is larger than 2 MB. Choose a smaller one.');
    expect(account.uploadAvatar).not.toHaveBeenCalled();
  });

  it('uploads immediately and refreshes every cached copy of the photo', async () => {
    const user = userEvent.setup();
    account.uploadAvatar.mockResolvedValue(NEW_URL);
    const { queryClient } = renderField();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const file = image('me.png', 'image/png');

    expect(screen.getByRole('button', { name: 'Upload photo' })).toHaveAccessibleDescription('PNG, JPG or WebP, up to 2 MB');
    await user.upload(screen.getByLabelText('Profile photo file'), file);

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Profile photo updated'));
    expect(account.uploadAvatar).toHaveBeenCalledWith(file);
    expect(queryClient.getQueryData<StudentProfilePayload>(qk.myProfile)?.profile.avatarUrl).toBe(NEW_URL);
    expect(queryClient.getQueryData<typeof studentUser>(qk.me)?.avatarUrl).toBe(NEW_URL);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: qk.myProfile });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: qk.students });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: qk.me });
  });

  it('shows the server message when the upload is rejected', async () => {
    const user = userEvent.setup();
    account.uploadAvatar.mockRejectedValue(new ApiError(400, 'VALIDATION_ERROR', 'This file is not a PNG, JPEG or WebP image'));
    renderField();

    await user.upload(screen.getByLabelText('Profile photo file'), image('fake.png', 'image/png'));
    expect(await screen.findByRole('alert')).toHaveTextContent('This file is not a PNG, JPEG or WebP image');
    expect(toast.error).toHaveBeenCalledWith('This file is not a PNG, JPEG or WebP image');
  });

  it('removes an existing photo', async () => {
    const user = userEvent.setup();
    account.removeAvatar.mockResolvedValue({ avatarUrl: null });
    const { queryClient } = renderField('/images/avatars/amir.png');

    expect(screen.getByRole('button', { name: 'Change photo' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Remove' }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Profile photo removed'));
    expect(queryClient.getQueryData<StudentProfilePayload>(qk.myProfile)?.profile.avatarUrl).toBeNull();
  });
});
