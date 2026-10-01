import { useMutation } from '@tanstack/react-query';
import { Upload } from 'lucide-react';
import { useId, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { toast } from 'sonner';
import { errorMessage } from '../../api/client';
import { imageAccept, imageFileError } from '../../lib/imageFile';
import { Button } from './Button';

export interface ImageUploadCopy {
  /** Heading next to the preview, e.g. "Profile photo" / "Company logo". */
  readonly title: string;
  /** Accessible name of the hidden file input. */
  readonly fileLabel: string;
  readonly uploadLabel: string;
  readonly changeLabel: string;
  readonly uploaded: string;
  readonly removed: string;
  readonly failed: string;
}

interface ImageUploadFieldProps {
  /** The current image (Avatar, CompanyLogo…), 88px in the Figma forms. */
  readonly preview: ReactNode;
  readonly hasImage: boolean;
  readonly copy: ImageUploadCopy;
  readonly upload: (file: File) => Promise<string>;
  readonly remove: () => Promise<unknown>;
  /** Called with the new URL (or null after removal) so the caller can update its caches. */
  readonly onChange: (url: string | null) => void;
  /** Id of the upload button (focus target from completion tips, e.g. "avatar"). */
  readonly buttonId?: string;
}

interface ImageUploadState {
  readonly error: string | undefined;
  readonly uploading: boolean;
  readonly removing: boolean;
  readonly onFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
  readonly removeImage: () => void;
}

/** Validation, upload and removal with toasts; the new URL (or null) goes to `onChange`. */
function useImageUpload({ copy, upload, remove, onChange }: Pick<ImageUploadFieldProps, 'copy' | 'upload' | 'remove' | 'onChange'>): ImageUploadState {
  const [error, setError] = useState<string>();
  const fail = (err: unknown) => {
    const message = errorMessage(err, copy.failed);
    setError(message);
    toast.error(message);
  };
  const succeed = (url: string | null, message: string) => {
    setError(undefined);
    onChange(url);
    toast.success(message);
  };
  const uploadMutation = useMutation({
    mutationFn: (file: File) => upload(file),
    onSuccess: (url) => succeed(url, copy.uploaded),
    onError: fail,
  });
  const removeMutation = useMutation({
    mutationFn: () => remove(),
    onSuccess: () => succeed(null, copy.removed),
    onError: fail,
  });

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset the native input so choosing the same file again still fires `change`.
    event.target.value = '';
    if (!file) return;
    const problem = imageFileError(file);
    if (problem) setError(problem);
    else uploadMutation.mutate(file);
  };

  return {
    error,
    uploading: uploadMutation.isPending,
    removing: removeMutation.isPending,
    onFileChange,
    removeImage: () => removeMutation.mutate(),
  };
}

/**
 * Image picker that uploads right after a file is chosen (independent of the surrounding form's Save) and
 * validates type and size first: PNG/JPEG/WebP up to 2 MB, never SVG. Used by the profile photo and company logo.
 */
export function ImageUploadField({ preview, hasImage, copy, upload, remove, onChange, buttonId }: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const hintId = useId();
  const { error, uploading, removing, onFileChange, removeImage } = useImageUpload({ copy, upload, remove, onChange });
  const busy = uploading || removing;

  return (
    <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-5">
      {preview}
      <div className="flex flex-col gap-2">
        <p className="text-14 font-semibold text-navy">{copy.title}</p>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            id={buttonId}
            variant="secondary"
            size="sm"
            loading={uploading}
            disabled={removing}
            icon={<Upload nonScalingStroke className="size-3.5 shrink-0" aria-hidden />}
            onClick={() => inputRef.current?.click()}
            aria-describedby={hintId}
          >
            {hasImage ? copy.changeLabel : copy.uploadLabel}
          </Button>
          {hasImage && (
            <button
              type="button"
              onClick={removeImage}
              disabled={busy}
              className="rounded text-13 font-semibold text-danger-ink hover:underline disabled:opacity-50"
            >
              {removing ? 'Removing…' : 'Remove'}
            </button>
          )}
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept={imageAccept()}
            onChange={onFileChange}
            disabled={busy}
            tabIndex={-1}
            aria-label={copy.fileLabel}
            className="sr-only"
          />
        </div>
        <p id={hintId} className="text-12 text-muted">
          PNG, JPG or WebP, up to 2 MB
        </p>
        {error && (
          <p role="alert" className="text-12 font-medium text-danger-ink">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
