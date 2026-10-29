import { useMutation } from '@tanstack/react-query';
import { KeyRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { errorMessage } from '../../api/client';
import { authApi } from '../../api/endpoints';
import type { ChangePasswordInput } from '../../api/types';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/FormControls';
import { FormSection, focusField } from '../../components/ui/FormSection';
import { FormAlert, PasswordInput } from '../auth/authUi';
import { apiFieldErrors, firstInvalid, hasFieldErrors, withoutField, type FieldErrors } from '../auth/authValidation';
import {
  EMPTY_PASSWORD_CHANGE,
  PASSWORD_FIELDS,
  signedOutMessage,
  toChangePasswordInput,
  validatePasswordChange,
  type PasswordChangeValues,
  type PasswordField,
} from './passwordChange';

const LABELS: Readonly<Record<PasswordField, string>> = {
  currentPassword: 'Current password',
  newPassword: 'New password',
  confirmPassword: 'Confirm new password',
};

/** "Password" on /account: checks the current password, sets a new one and signs every other device out. */
export function PasswordSection() {
  const [values, setValues] = useState<PasswordChangeValues>(EMPTY_PASSWORD_CHANGE);
  const [errors, setErrors] = useState<FieldErrors<PasswordField>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (input: ChangePasswordInput) => authApi.changePassword(input),
    onSuccess: ({ signedOutSessions }) => {
      toast.success(signedOutMessage('Password changed', signedOutSessions));
      setValues(EMPTY_PASSWORD_CHANGE);
      setErrors({});
    },
    onError: (error) => {
      const fieldErrors = apiFieldErrors(error, PASSWORD_FIELDS);
      if (!hasFieldErrors(fieldErrors)) {
        setFormError(errorMessage(error));
        return;
      }
      setErrors(fieldErrors);
      focusField(firstInvalid(fieldErrors, PASSWORD_FIELDS));
    },
  });

  const update = (field: PasswordField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => withoutField(current, field));
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found = validatePasswordChange(values);
    setErrors(found);
    setFormError(null);
    const invalid = firstInvalid(found, PASSWORD_FIELDS);
    if (invalid) {
      focusField(invalid);
      return;
    }
    mutation.mutate(toChangePasswordInput(values));
  };

  return (
    <FormSection first title="Password" description="Changing it signs you out on every other device.">
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5" aria-label="Change password">
        {formError && <FormAlert>{formError}</FormAlert>}
        {PASSWORD_FIELDS.map((field) => (
          <Field
            key={field}
            label={LABELS[field]}
            htmlFor={field}
            error={errors[field]}
            hint={field === 'newPassword' ? 'At least 8 characters' : undefined}
          >
            <PasswordInput
              id={field}
              autoComplete={field === 'currentPassword' ? 'current-password' : 'new-password'}
              value={values[field]}
              onChange={(event) => update(field, event.target.value)}
              invalid={Boolean(errors[field])}
            />
          </Field>
        ))}
        <div>
          <Button type="submit" size="lg" loading={mutation.isPending} icon={<KeyRound className="size-4" aria-hidden />}>
            Change password
          </Button>
        </div>
      </form>
    </FormSection>
  );
}
