import { CircleAlert, Eye, EyeOff } from 'lucide-react';
import { useState, type ChangeEvent, type ReactNode } from 'react';
import { TextInput } from '../../components/ui/FormControls';

export function AuthHeading({ title, subtitle }: { readonly title: string; readonly subtitle: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-28 font-extrabold text-navy">{title}</h1>
      <p className="text-14 leading-[1.5] text-body">{subtitle}</p>
    </div>
  );
}

/** Inline danger alert for request errors (wrong password, rate limit, network…). */
export function FormAlert({ children }: { readonly children: ReactNode }) {
  return (
    <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-danger/25 bg-danger-bg px-3.5 py-3">
      <CircleAlert nonScalingStroke className="mt-px size-4 shrink-0 text-danger-ink" aria-hidden />
      <p className="text-14 leading-[1.45] text-danger-ink">{children}</p>
    </div>
  );
}

interface PasswordInputProps {
  readonly id: string;
  readonly value: string;
  readonly onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  readonly autoComplete: 'current-password' | 'new-password';
  readonly invalid?: boolean;
  readonly placeholder?: string;
  readonly className?: string;
}

/** Password field with a show/hide toggle inside the input. */
export function PasswordInput({ id, value, onChange, autoComplete, invalid, placeholder, className }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  return (
    <TextInput
      id={id}
      name={id}
      type={visible ? 'text' : 'password'}
      value={value}
      onChange={onChange}
      autoComplete={autoComplete}
      placeholder={placeholder}
      invalid={invalid}
      className={className}
      spellCheck={false}
      autoCapitalize="none"
      trailing={
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-controls={id}
          className="-mr-1 flex rounded-md p-1 text-muted transition-colors hover:bg-subtle hover:text-navy"
        >
          {visible ? (
            <EyeOff nonScalingStroke className="size-4" aria-hidden />
          ) : (
            <Eye nonScalingStroke className="size-4" aria-hidden />
          )}
        </button>
      }
    />
  );
}

/** "or" separator between the form and secondary content. */
export function Divider({ label }: { readonly label: string }) {
  return (
    <div className="flex items-center gap-3" role="separator" aria-label={label}>
      <span className="h-px flex-1 bg-line" />
      <span className="text-12 font-medium text-muted">{label}</span>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}
