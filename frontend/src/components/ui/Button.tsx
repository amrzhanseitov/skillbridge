import { LoaderCircle } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';
import { cn } from '../../lib/cn';

export type ButtonVariant = 'primary' | 'outline' | 'secondary' | 'ghost' | 'danger' | 'inverse';
/**
 * Heights from Figma: xs 31px (Accept/Decline), sm 32px (row actions), md 41px (Create New Project, Search),
 * lg 45px (Publish, Cancel Draft, View Skill Passport), xl 47px (Apply Now, 16px label).
 */
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const BASE =
  'inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap font-semibold transition-[color,background-color,border-color,box-shadow,transform] duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-navy text-white hover:bg-navy-hover active:bg-navy-active',
  // Inset shadow instead of a 1.5px border: Chrome snaps fractional borders to 1px.
  outline: 'bg-white text-navy shadow-[inset_0_0_0_1.5px_var(--color-navy)] hover:bg-subtle active:bg-line',
  secondary: 'border border-line bg-white text-body hover:bg-subtle hover:text-navy active:bg-line',
  ghost: 'text-body hover:bg-subtle hover:text-navy',
  danger: 'border border-danger/40 bg-white text-danger-ink hover:bg-danger-bg',
  inverse: 'bg-transparent text-white shadow-[inset_0_0_0_1.5px_var(--color-muted)] hover:bg-white/10',
};

const SIZES: Record<ButtonSize, string> = {
  xs: 'h-[31px] gap-1.5 rounded-md px-3.5 text-12',
  sm: 'h-8 gap-1.5 rounded-md px-4 text-13',
  md: 'h-[41px] gap-2 rounded-lg px-5 text-14',
  lg: 'h-[45px] gap-2 rounded-lg px-6 text-14',
  xl: 'h-[47px] gap-2 rounded-lg px-6 text-16',
};

export interface ButtonStyleOptions {
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  readonly fullWidth?: boolean;
}

export function buttonClasses({
  variant = 'primary',
  size = 'md',
  fullWidth,
  className,
}: ButtonStyleOptions & { readonly className?: string } = {}): string {
  return cn(BASE, VARIANTS[variant], SIZES[size], fullWidth && 'w-full', className);
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, ButtonStyleOptions {
  readonly loading?: boolean;
  readonly icon?: ReactNode;
}

export function Button({
  variant,
  size,
  fullWidth,
  className,
  loading = false,
  icon,
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClasses({ variant, size, fullWidth, className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
}

export interface ButtonLinkProps extends LinkProps, ButtonStyleOptions {
  readonly icon?: ReactNode;
}

export function ButtonLink({ variant, size, fullWidth, className, icon, children, ...rest }: ButtonLinkProps) {
  return (
    <Link className={buttonClasses({ variant, size, fullWidth, className })} {...rest}>
      {icon}
      {children}
    </Link>
  );
}
