import { ChevronDown } from 'lucide-react';
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

interface FieldProps {
  readonly label: string;
  readonly htmlFor: string;
  readonly error?: string;
  readonly hint?: ReactNode;
  readonly children: ReactNode;
  readonly className?: string;
  /** Right side of the label row (e.g. "Forgot password?"). */
  readonly aside?: ReactNode;
}

/** Label (14px/600 navy) + control + hint/error, 8px gap as in the Create Project form. */
export function Field({ label, htmlFor, error, hint, children, className, aside }: FieldProps) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={htmlFor} className="text-14 font-semibold text-navy">
          {label}
        </label>
        {aside}
      </div>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="text-12 font-medium text-danger-ink">
          {error}
        </p>
      ) : (
        hint && <p className="text-12 text-muted">{hint}</p>
      )}
    </div>
  );
}

const CONTROL =
  'w-full rounded-lg border bg-white text-14 text-ink placeholder:text-muted transition-colors outline-none focus:ring-[3px] disabled:cursor-not-allowed disabled:bg-subtle';

/** Border + focus colours live together so an invalid field stays red while focused. */
function controlBorder(invalid: boolean | undefined): string {
  return invalid
    ? 'border-danger focus:border-danger focus:ring-danger/15'
    : 'border-line focus:border-navy focus:ring-navy/10';
}

export interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  readonly invalid?: boolean;
  /** Element rendered inside the input on the right (icon, unit). */
  readonly trailing?: ReactNode;
  /** Element rendered inside the input on the left (currency sign, icon). */
  readonly leading?: ReactNode;
}

/** 45px input: 1px #E2E8F0 border, radius 8, 14px padding. */
export function TextInput({ invalid, trailing, leading, className, id, ...rest }: TextInputProps) {
  const describedBy = invalid && id ? `${id}-error` : undefined;
  return (
    <div className="relative flex items-center">
      {leading && <span className="pointer-events-none absolute left-3.5 text-14 text-body">{leading}</span>}
      <input
        id={id}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={cn(CONTROL, controlBorder(invalid), 'h-[45px] px-3.5', leading ? 'pl-8' : undefined, trailing ? 'pr-11' : undefined, className)}
        {...rest}
      />
      {trailing && <span className="absolute right-3.5 flex items-center text-body">{trailing}</span>}
    </div>
  );
}

export interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  readonly invalid?: boolean;
}

export function TextArea({ invalid, className, id, rows = 5, ...rest }: TextAreaProps) {
  return (
    <textarea
      id={id}
      rows={rows}
      aria-invalid={invalid || undefined}
      aria-describedby={invalid && id ? `${id}-error` : undefined}
      className={cn(CONTROL, controlBorder(invalid), 'min-h-[120px] resize-y p-3.5', className)}
      {...rest}
    />
  );
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  readonly invalid?: boolean;
}

/** Native select styled like the Figma dropdown (chevron on the right). */
export function Select({ invalid, className, children, id, ...rest }: SelectProps) {
  return (
    <div className="relative flex items-center">
      <select
        id={id}
        aria-invalid={invalid || undefined}
        className={cn(CONTROL, controlBorder(invalid), 'h-[45px] cursor-pointer appearance-none px-3.5 pr-10', className)}
        {...rest}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3.5 size-4 text-body" aria-hidden />
    </div>
  );
}
