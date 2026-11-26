import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { errorMessage } from '../../api/client';
import type { LoginInput } from '../../api/types';
import { homePathFor, useAuth } from '../../auth/useAuth';
import { Button } from '../../components/ui/Button';
import { Field, TextInput } from '../../components/ui/FormControls';
import { cn } from '../../lib/cn';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { AuthLayout } from './AuthLayout';
import { AuthHeading, Divider, FormAlert, PasswordInput } from './authUi';
import {
  apiFieldErrors,
  firstInvalid,
  hasFieldErrors,
  toLoginInput,
  validateLogin,
  withoutField,
  type FieldErrors,
  type LoginField,
  type LoginValues,
} from './authValidation';
import { DemoAccounts, SHOW_DEMO_ACCOUNTS } from './DemoAccounts';
import { resolveNextPath } from './nextPath';
import { TYPING_FIELD, useTypeFill } from './typeFill';
import { useAuthRedirect } from './useAuthRedirect';

const FIELDS: readonly LoginField[] = ['email', 'password'];
const SUBMIT_ID = 'login-submit';

function greetingName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] || fullName;
}

export function LoginPage() {
  useDocumentTitle('Sign in');
  const { login } = useAuth();
  const [params] = useSearchParams();
  const next = resolveNextPath(params.get('next'));
  const redirect = useAuthRedirect();
  const [values, setValues] = useState<LoginValues>({ email: '', password: '' });
  const [errors, setErrors] = useState<FieldErrors<LoginField>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (input: LoginInput) => login(input),
    onSuccess: (user) => {
      toast.success(`Welcome back, ${greetingName(user.fullName)}`);
      redirect(next ?? homePathFor(user.role));
    },
    onError: (error) => {
      const fieldErrors = apiFieldErrors(error, FIELDS);
      if (hasFieldErrors(fieldErrors)) setErrors(fieldErrors);
      else setFormError(errorMessage(error));
    },
  });
  const busy = mutation.isPending || mutation.isSuccess;
  const typer = useTypeFill<LoginField>();

  const update = (field: LoginField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => withoutField(current, field));
  };

  /** Types the account in, then signs in with it, so the demo needs one click. */
  const fillDemo = async (account: LoginValues) => {
    setValues({ email: '', password: '' });
    setErrors({});
    setFormError(null);
    const typed = await typer.run(
      FIELDS.map((field) => ({ field, value: account[field] })),
      (field, value) => setValues((current) => ({ ...current, [field]: value })),
    );
    if (!typed) return;
    document.getElementById(SUBMIT_ID)?.focus();
    mutation.mutate(toLoginInput(account));
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found = validateLogin(values);
    setErrors(found);
    setFormError(null);
    const invalid = firstInvalid(found, FIELDS);
    if (invalid) {
      document.getElementById(invalid)?.focus();
      return;
    }
    mutation.mutate(toLoginInput(values));
  };

  const signupTo = next ? `/signup?next=${encodeURIComponent(next)}` : '/signup';

  return (
    <AuthLayout>
      <div className="flex flex-col gap-7">
        <AuthHeading title="Welcome back" subtitle="Sign in to continue building real-world experience." />
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5" aria-label="Sign in">
          {formError && <FormAlert>{formError}</FormAlert>}
          <Field label="Email" htmlFor="email" error={errors.email}>
            <TextInput
              id="email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="you@example.com"
              value={values.email}
              onChange={(event) => update('email', event.target.value)}
              invalid={Boolean(errors.email)}
              className={cn(typer.active === 'email' && TYPING_FIELD)}
            />
          </Field>
          <Field label="Password" htmlFor="password" error={errors.password}>
            <PasswordInput
              id="password"
              autoComplete="current-password"
              placeholder="Your password"
              value={values.password}
              onChange={(event) => update('password', event.target.value)}
              invalid={Boolean(errors.password)}
              className={cn(typer.active === 'password' && TYPING_FIELD)}
            />
          </Field>
          <Button id={SUBMIT_ID} type="submit" size="xl" fullWidth loading={busy} className="mt-1">
            Sign in
          </Button>
        </form>
        <p className="text-center text-14 text-body">
          New to SkillBridge?{' '}
          <Link to={signupTo} className="font-semibold text-navy hover:underline">
            Create an account
          </Link>
        </p>
        {SHOW_DEMO_ACCOUNTS && (
          <>
            <Divider label="or explore a demo" />
            <DemoAccounts onPick={(account) => void fillDemo(account)} disabled={busy || typer.typing} />
          </>
        )}
      </div>
    </AuthLayout>
  );
}
