/**
 * Cross-track widget owned by T7 (company brand, Wave 2), placed in the Edit company profile modal. Built on
 * `components/ui/ImageUploadField` with `companyApi.uploadLogo` / `removeLogo` and `INVALIDATE.companyBrand`.
 */
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { companyApi } from '../../api/endpoints';
import { invalidateGroup, qk } from '../../api/queryKeys';
import type { CompanyDashboard, CompanyDetails } from '../../api/types';
import { CompanyLogo } from '../../components/ui/Avatar';
import { ImageUploadField, type ImageUploadCopy } from '../../components/ui/ImageUploadField';
import { cn } from '../../lib/cn';

export interface CompanyLogoUploaderProps {
  readonly company: CompanyDetails;
}

const COPY: ImageUploadCopy = {
  title: 'Company logo',
  fileLabel: 'Company logo file',
  uploadLabel: 'Upload logo',
  changeLabel: 'Change logo',
  uploaded: 'Company logo updated',
  removed: 'Company logo removed',
  failed: 'We could not update your logo. Please try again.',
};

/**
 * Square logo preview (rounded-lg) with upload / change / remove. Uploads right after a file is chosen, independent
 * of the modal's Save. The preview switches at once; the console cache is patched and every brand view refetches.
 */
export function CompanyLogoUploader({ company }: CompanyLogoUploaderProps) {
  const queryClient = useQueryClient();
  // The latest upload/removal wins over the prop until the parent re-renders with fresh data.
  const [changed, setChanged] = useState<{ readonly logoUrl: string | null } | null>(null);
  const logoUrl = changed ? changed.logoUrl : company.logoUrl;

  const applyLogo = (url: string | null) => {
    setChanged({ logoUrl: url });
    queryClient.setQueryData<CompanyDashboard>(qk.companyDashboard, (current) =>
      current ? { ...current, company: { ...current.company, logoUrl: url } } : current,
    );
    void invalidateGroup(queryClient, 'companyBrand');
  };

  return (
    <ImageUploadField
      preview={
        <CompanyLogo
          company={{ name: company.name, logoUrl }}
          size={88}
          className={cn('rounded-lg!', logoUrl && 'border border-line')}
        />
      }
      hasImage={Boolean(logoUrl)}
      copy={COPY}
      upload={(file) => companyApi.uploadLogo(file)}
      remove={() => companyApi.removeLogo()}
      onChange={applyLogo}
      buttonId="company-logo"
    />
  );
}
