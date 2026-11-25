import { Building2, GraduationCap, Sparkles } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import type { LoginValues } from './authValidation';

/** Demo credentials only in local dev builds, or when a demo deployment opts in explicitly. */
export const SHOW_DEMO_ACCOUNTS = import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO_ACCOUNTS === 'true';

/** Seeded demo accounts (docs/seed-data.md) so reviewers can explore both sides of the product. */
export const DEMO_ACCOUNTS = {
  student: { email: 'student@skillbridge.dev', password: 'skillbridge' },
  company: { email: 'company@skillbridge.dev', password: 'skillbridge' },
} as const satisfies Record<string, LoginValues>;

interface DemoAccountsProps {
  readonly onPick: (account: LoginValues) => void;
  readonly disabled?: boolean;
}

export function DemoAccounts({ onPick, disabled }: DemoAccountsProps) {
  return (
    <section
      aria-labelledby="demo-accounts-title"
      className="flex flex-col gap-3 rounded-xl border border-dashed border-line bg-page p-4"
    >
      <div className="flex flex-col gap-1">
        <h2 id="demo-accounts-title" className="flex items-center gap-1.5 text-13 font-semibold text-navy">
          <Sparkles nonScalingStroke className="size-3.5 text-warning" aria-hidden />
          Demo accounts
        </h2>
        <p className="text-12 leading-[1.5] text-body">
          Prefill a seeded account (password <span className="font-semibold text-navy">skillbridge</span>).
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <Button
          variant="secondary"
          size="sm"
          icon={<GraduationCap nonScalingStroke className="size-4 shrink-0" aria-hidden />}
          onClick={() => onPick(DEMO_ACCOUNTS.student)}
          disabled={disabled}
        >
          Student demo
        </Button>
        <Button
          variant="secondary"
          size="sm"
          icon={<Building2 nonScalingStroke className="size-4 shrink-0" aria-hidden />}
          onClick={() => onPick(DEMO_ACCOUNTS.company)}
          disabled={disabled}
        >
          Company demo
        </Button>
      </div>
    </section>
  );
}
