import { useQueryClient } from '@tanstack/react-query';
import { accountApi } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import type { AuthUser, StudentProfilePayload } from '../../api/types';
import { Avatar } from './Avatar';
import { ImageUploadField, type ImageUploadCopy } from './ImageUploadField';

interface AvatarFieldProps {
  /** Used for the initials fallback and the image alt text. */
  readonly name: string;
  readonly avatarUrl: string | null;
}

const COPY: ImageUploadCopy = {
  title: 'Profile photo',
  fileLabel: 'Profile photo file',
  uploadLabel: 'Upload photo',
  changeLabel: 'Change photo',
  uploaded: 'Profile photo updated',
  removed: 'Profile photo removed',
  failed: 'We could not update your photo. Please try again.',
};

/**
 * Profile photo picker. Uploads right after a file is chosen (independent of "Save changes") and
 * updates every cached copy of the photo: own profile, public profile/passport and the nav avatar.
 */
export function AvatarField({ name, avatarUrl }: AvatarFieldProps) {
  const queryClient = useQueryClient();

  const applyAvatar = (url: string | null) => {
    queryClient.setQueryData<StudentProfilePayload>(qk.myProfile, (current) =>
      current ? { ...current, profile: { ...current.profile, avatarUrl: url } } : current,
    );
    queryClient.setQueryData<AuthUser | null>(qk.me, (current) => (current ? { ...current, avatarUrl: url } : current));
    // Refetch for the new completion percent and every other view of this student.
    void queryClient.invalidateQueries({ queryKey: qk.myProfile });
    void queryClient.invalidateQueries({ queryKey: qk.students });
    void queryClient.invalidateQueries({ queryKey: qk.me });
  };

  return (
    <ImageUploadField
      preview={<Avatar name={name} src={avatarUrl} size={88} />}
      hasImage={Boolean(avatarUrl)}
      copy={COPY}
      upload={(file) => accountApi.uploadAvatar(file)}
      remove={() => accountApi.removeAvatar()}
      onChange={applyAvatar}
      buttonId="avatar"
    />
  );
}
