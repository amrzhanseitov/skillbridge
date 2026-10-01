import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { errorMessage, isApiError } from '../../../api/client';
import { companyApi } from '../../../api/endpoints';
import { invalidateGroup } from '../../../api/queryKeys';
import type { CompanyDetails, UpdateCompanyInput } from '../../../api/types';
import { Button } from '../../../components/ui/Button';
import { companyPath } from '../../../components/ui/CompanyLink';
import { Field, Select, TextArea, TextInput } from '../../../components/ui/FormControls';
import { Modal } from '../../../components/ui/Modal';
import { isTeamSize, TEAM_SIZE_OPTIONS } from '../../companies/companyText';
import { CompanyLogoUploader } from '../../companies/widgets';
import { focusFieldById } from '../shared/focusField';
import { useServerFieldErrors } from '../shared/useServerFieldErrors';
import {
  COMPANY_PROFILE_FIELD_ORDER,
  COMPANY_PROFILE_LIMITS as L,
  companyProfileValues,
  serverCompanyErrors,
  toUpdateCompanyInput,
  validateCompanyProfile,
  type CompanyProfileErrors,
  type CompanyProfileField,
  type CompanyProfileValues,
} from './companyProfileForm';

interface FieldGroupProps {
  readonly values: CompanyProfileValues;
  readonly errors: CompanyProfileErrors;
  readonly update: (field: CompanyProfileField, value: string) => void;
}

function Counter({ length, max }: { readonly length: number; readonly max: number }) {
  return (
    <span className="text-12 text-muted tabular-nums">
      {length.toLocaleString('en-US')} / {max.toLocaleString('en-US')}
    </span>
  );
}

function BasicFields({ values, errors, update }: FieldGroupProps) {
  return (
    <>
      <Field label="Company name" htmlFor="company-name" error={errors.name} className="gap-2!">
        <TextInput
          id="company-name"
          value={values.name}
          onChange={(event) => update('name', event.target.value)}
          maxLength={L.nameMax}
          autoComplete="organization"
          invalid={Boolean(errors.name)}
        />
      </Field>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label="Industry" htmlFor="company-industry" error={errors.industry} className="gap-2!">
          <TextInput
            id="company-industry"
            value={values.industry}
            onChange={(event) => update('industry', event.target.value)}
            placeholder="e.g. Financial Technology"
            maxLength={L.industryMax}
            invalid={Boolean(errors.industry)}
          />
        </Field>
        <Field label="Website" htmlFor="company-website" error={errors.website} className="gap-2!">
          <TextInput
            id="company-website"
            type="url"
            inputMode="url"
            value={values.website}
            onChange={(event) => update('website', event.target.value)}
            placeholder="https://example.com"
            maxLength={L.websiteMax}
            autoComplete="url"
            invalid={Boolean(errors.website)}
          />
        </Field>
      </div>
    </>
  );
}

/** Tagline (0–140), headquarters (0–80) and team size, shown on the public company page. */
function BrandFields({ values, errors, update }: FieldGroupProps) {
  return (
    <>
      <Field
        label="Tagline"
        htmlFor="company-tagline"
        error={errors.tagline}
        className="gap-2!"
        aside={<Counter length={values.tagline.length} max={L.taglineMax} />}
      >
        <TextInput
          id="company-tagline"
          value={values.tagline}
          onChange={(event) => update('tagline', event.target.value)}
          placeholder="One line about what you do"
          maxLength={L.taglineMax}
          invalid={Boolean(errors.tagline)}
        />
      </Field>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label="Headquarters" htmlFor="company-headquarters" error={errors.headquarters} className="gap-2!">
          <TextInput
            id="company-headquarters"
            value={values.headquarters}
            onChange={(event) => update('headquarters', event.target.value)}
            placeholder="e.g. San Francisco, CA"
            maxLength={L.headquartersMax}
            invalid={Boolean(errors.headquarters)}
          />
        </Field>
        <Field label="Team size" htmlFor="company-teamSize" error={errors.teamSize} className="gap-2!">
          <Select
            id="company-teamSize"
            value={values.teamSize}
            onChange={(event) => update('teamSize', event.target.value)}
            invalid={Boolean(errors.teamSize)}
          >
            {TEAM_SIZE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>
    </>
  );
}

function AboutField({ values, errors, update }: FieldGroupProps) {
  return (
    <Field
      label="About the company"
      htmlFor="company-description"
      error={errors.description}
      className="gap-2!"
      aside={<Counter length={values.description.length} max={L.descriptionMax} />}
    >
      <TextArea
        id="company-description"
        value={values.description}
        onChange={(event) => update('description', event.target.value)}
        placeholder="What does your company do, and what will students learn working with you?"
        maxLength={L.descriptionMax}
        invalid={Boolean(errors.description)}
      />
    </Field>
  );
}

interface ProfileFormProps {
  readonly id: string;
  readonly company: CompanyDetails;
  readonly serverError: unknown;
  readonly onSubmit: (input: UpdateCompanyInput) => void;
}

function ProfileForm({ id, company, serverError, onSubmit }: ProfileFormProps) {
  const [initial] = useState<CompanyProfileValues>(() => companyProfileValues(company));
  const [values, setValues] = useState<CompanyProfileValues>(initial);
  const [submitted, setSubmitted] = useState(false);
  const server = useServerFieldErrors(serverError, serverCompanyErrors);
  const errors: CompanyProfileErrors = { ...server.errors, ...(submitted ? validateCompanyProfile(values) : {}) };

  const update = (field: CompanyProfileField, value: string) => {
    if (field === 'teamSize' && !isTeamSize(value)) return;
    setValues((current) => ({ ...current, [field]: value }));
    server.markEdited(field);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    const validation = validateCompanyProfile(values);
    const invalid = COMPANY_PROFILE_FIELD_ORDER.find((field) => validation[field]);
    if (invalid) {
      focusFieldById(`company-${invalid}`);
      return;
    }
    onSubmit(toUpdateCompanyInput(values, initial));
  };

  const groupProps = { values, errors, update };
  return (
    <form id={id} noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
      <BasicFields {...groupProps} />
      <BrandFields {...groupProps} />
      <AboutField {...groupProps} />
    </form>
  );
}

/** The logo uploads on its own (outside the form's Save); the link opens the public page in a new tab. */
function LogoRow({ company }: { readonly company: CompanyDetails }) {
  return (
    <div className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-start sm:justify-between">
      <CompanyLogoUploader company={company} />
      <a
        href={companyPath(company.id)}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex shrink-0 items-center gap-1.5 self-start rounded text-13 font-semibold text-navy hover:underline"
      >
        View public page
        <ExternalLink size={14} nonScalingStroke aria-hidden />
        <span className="sr-only">(opens in a new tab)</span>
      </a>
    </div>
  );
}

interface EditCompanyProfileModalProps {
  readonly company: CompanyDetails;
  readonly onClose: () => void;
}

/** Edit the logo, name / industry / website, the brand fields and the description. Render only while open. */
export function EditCompanyProfileModal({ company, onClose }: EditCompanyProfileModalProps) {
  const formId = useId();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (input: UpdateCompanyInput) => companyApi.updateProfile(input),
    onSuccess: async () => {
      toast.success('Company profile updated');
      await invalidateGroup(queryClient, 'companyBrand');
      onClose();
    },
    onError: (error) => {
      const hasFieldErrors = isApiError(error) && Object.keys(serverCompanyErrors(error.details)).length > 0;
      if (!hasFieldErrors) toast.error(errorMessage(error));
    },
  });

  return (
    <Modal
      open
      onClose={onClose}
      title="Edit company profile"
      description="Students see this on every listing you publish and on your public company page."
      busy={mutation.isPending}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={mutation.isPending}>
            Save profile
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <LogoRow company={company} />
        <ProfileForm id={formId} company={company} serverError={mutation.error} onSubmit={(input) => mutation.mutate(input)} />
      </div>
    </Modal>
  );
}
