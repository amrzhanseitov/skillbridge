import { useMutation } from '@tanstack/react-query';
import { WandSparkles } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { errorMessage, isApiError } from '../../api/client';
import type { RegisterInput, UserRole } from '../../api/types';
import { useAuth } from '../../auth/useAuth';
import { Button } from '../../components/ui/Button';
import { Field, TextInput } from '../../components/ui/FormControls';
import { cn } from '../../lib/cn';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { AuthLayout, COMPANY_BENEFITS, STUDENT_BENEFITS } from './AuthLayout';
import { AuthHeading, Divider, FormAlert, PasswordInput } from './authUi';
import {
  AUTH_LIMITS,
  apiFieldErrors,
  firstInvalid,
  toRegisterInput,
  validateSignup,
  withoutField,
  type FieldErrors,
  type SignupField,
  type SignupValues,
} from './authValidation';
import { SHOW_DEMO_ACCOUNTS, signupTestData } from './DemoAccounts';
import { RoleSelector } from './RoleSelector';
import { resolveNextPath } from './nextPath';
import { TYPING_FIELD, useTypeFill } from './typeFill';
import { useAuthRedirect } from './useAuthRedirect';

const FIELDS: readonly SignupField[] = ['fullName', 'companyName', 'email', 'password'];
const SUBMIT_ID = 'signup-submit';
const DUPLICATE_EMAIL = 'An account with this email already exists';

/** Where a brand-new account goes when there is no `?next`. */
function landingPathFor(role: UserRole): string {
  return role === 'company' ? '/company' : '/profile/edit?welcome=1';
}

function signupErrors(error: unknown): FieldErrors<SignupField> {
  if (isApiError(error) && error.status === 409) return { email: DUPLICATE_EMAIL };
  return apiFieldErrors(error, FIELDS);
}

export function SignupPage() {
  useDocumentTitle('Create account');
  const { register } = useAuth();
  const [params] = useSearchParams();
  const next = resolveNextPath(params.get('next'));
  const redirect = useAuthRedirect();
  const [values, setValues] = useState<SignupValues>(() => ({
    role: params.get('role') === 'company' ? 'company' : 'student',
    fullName: '',
    companyName: '',
    email: '',
    password: '',
  }));
  const [errors, setErrors] = useState<FieldErrors<SignupField>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const isCompany = values.role === 'company';

  const mutation = useMutation({
    mutationFn: (input: RegisterInput) => register(input),
    onSuccess: (user) => {
      toast.success('Account created');
      redirect(next ?? landingPathFor(user.role));
    },
    onError: (error) => {
      const fieldErrors = signupErrors(error);
      const invalid = firstInvalid(fieldErrors, FIELDS);
      if (invalid) {
        setErrors(fieldErrors);
        document.getElementById(invalid)?.focus();
      } else {
        setFormError(errorMessage(error));
      }
    },
  });
  const busy = mutation.isPending || mutation.isSuccess;
  const typer = useTypeFill<SignupField>();
  const typingClass = (field: SignupField) => cn(typer.active === field && TYPING_FIELD);

  const update = (field: SignupField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => withoutField(current, field));
  };

  const changeRole = (role: UserRole) => {
    setValues((current) => ({ ...current, role }));
    setErrors((current) => withoutField(current, 'companyName'));
  };

  /** Types sample data for the chosen role; the user still presses "Create account" (it creates a real row). */
  const fillTestData = async () => {
    const sample = signupTestData(values.role);
    const fields = FIELDS.filter((field) => field !== 'companyName' || isCompany);
    setValues((current) => ({ ...current, fullName: '', companyName: '', email: '', password: '' }));
    setErrors({});
    setFormError(null);
    const typed = await typer.run(
      fields.map((field) => ({ field, value: sample[field] })),
      (field, value) => setValues((current) => ({ ...current, [field]: value })),
    );
    if (typed) document.getElementById(SUBMIT_ID)?.focus();
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found = validateSignup(values);
    setErrors(found);
    setFormError(null);
    const invalid = firstInvalid(found, FIELDS);
    if (invalid) {
      document.getElementById(invalid)?.focus();
      return;
    }
    mutation.mutate(toRegisterInput(values));
  };

  const loginTo = next ? `/login?next=${encodeURIComponent(next)}` : '/login';

  return (
    <AuthLayout benefits={isCompany ? COMPANY_BENEFITS : STUDENT_BENEFITS}>
      <div className="flex flex-col gap-7">
        <AuthHeading title="Create your account" subtitle="Join SkillBridge in less than a minute." />
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5" aria-label="Create account">
          {formError && <FormAlert>{formError}</FormAlert>}
          <RoleSelector value={values.role} onChange={typer.typing ? () => undefined : changeRole} />
          <Field label="Full name" htmlFor="fullName" error={errors.fullName}>
            <TextInput
              id="fullName"
              name="fullName"
              autoComplete="name"
              placeholder={isCompany ? 'e.g. Sarah Chen' : 'e.g. Amir Zhanseitov'}
              value={values.fullName}
              onChange={(event) => update('fullName', event.target.value)}
              invalid={Boolean(errors.fullName)}
              className={typingClass('fullName')}
            />
          </Field>
          {isCompany && (
            <Field label="Company name" htmlFor="companyName" error={errors.companyName}>
              <TextInput
                id="companyName"
                name="companyName"
                autoComplete="organization"
                placeholder="e.g. Stripe"
                value={values.companyName}
                onChange={(event) => update('companyName', event.target.value)}
                invalid={Boolean(errors.companyName)}
                className={typingClass('companyName')}
              />
            </Field>
          )}
          <Field label={isCompany ? 'Work email' : 'Email'} htmlFor="email" error={errors.email}>
            <TextInput
              id="email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={isCompany ? 'you@company.com' : 'you@university.edu'}
              value={values.email}
              onChange={(event) => update('email', event.target.value)}
              invalid={Boolean(errors.email)}
              className={typingClass('email')}
            />
          </Field>
          <Field
            label="Password"
            htmlFor="password"
            error={errors.password}
            hint={`At least ${AUTH_LIMITS.passwordMin} characters`}
          >
            <PasswordInput
              id="password"
              autoComplete="new-password"
              placeholder="Create a password"
              value={values.password}
              onChange={(event) => update('password', event.target.value)}
              invalid={Boolean(errors.password)}
              className={typingClass('password')}
            />
          </Field>
          <Button id={SUBMIT_ID} type="submit" size="xl" fullWidth loading={busy} className="mt-1">
            Create account
          </Button>
        </form>
        <p className="text-center text-14 text-body">
          Already have an account?{' '}
          <Link to={loginTo} className="font-semibold text-navy hover:underline">
            Sign in
          </Link>
        </p>
        {SHOW_DEMO_ACCOUNTS && (
          <>
            <Divider label="or try it with test data" />
            <Button
              variant="secondary"
              size="lg"
              fullWidth
              icon={<WandSparkles nonScalingStroke className="size-4 shrink-0 text-warning" aria-hidden />}
              onClick={() => void fillTestData()}
              disabled={busy || typer.typing}
            >
              {typer.typing ? 'Typing test data…' : 'Fill test data'}
            </Button>
          </>
        )}
      </div>
    </AuthLayout>
  );
}
