import { cn } from '../../../lib/cn';
import { FIELD_IDS } from './fieldIds';
import { formatStipendDigits, stipendDigits } from './projectForm';

const STIPEND_INPUT_ID = FIELD_IDS.stipend;

interface PaymentFieldProps {
  readonly isPaid: boolean;
  readonly stipend: string;
  readonly error?: string;
  readonly onPaidChange: (isPaid: boolean) => void;
  readonly onStipendChange: (digits: string) => void;
}

/**
 * "Compensation & Payment Type": Figma toggle (44×24 green track, 20px white thumb, gray when off)
 * + 200×41 amount box with "$" prefix and "USD" suffix, disabled for unpaid projects.
 */
export function PaymentField({ isPaid, stipend, error, onPaidChange, onStipendChange }: PaymentFieldProps) {
  const errorId = `${STIPEND_INPUT_ID}-error`;
  return (
    <div role="group" aria-labelledby="project-payment-label" className="flex flex-col gap-3">
      <span id="project-payment-label" className="text-14 font-semibold text-navy">
        Compensation &amp; Payment Type
      </span>
      <div className="flex flex-wrap items-center gap-6">
        <button
          type="button"
          role="switch"
          aria-checked={isPaid}
          onClick={() => onPaidChange(!isPaid)}
          className="flex items-center gap-2 rounded-full text-14 font-semibold text-ink"
        >
          <span
            aria-hidden
            className={cn(
              'flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200',
              isPaid ? 'bg-success' : 'bg-muted/60',
            )}
          >
            <span
              className={cn(
                'size-5 rounded-full bg-white shadow-[0_1px_2px_rgb(15_23_42/0.2)] transition-transform duration-200',
                isPaid ? 'translate-x-5' : 'translate-x-0',
              )}
            />
          </span>
          Paid Project
        </button>
        <div
          className={cn(
            'flex h-[41px] w-[200px] items-center gap-2 rounded-lg border px-[11px] transition-colors',
            isPaid ? 'bg-white' : 'cursor-not-allowed bg-subtle opacity-60',
            error
              ? 'border-danger focus-within:ring-[3px] focus-within:ring-danger/15'
              : 'border-line focus-within:border-navy focus-within:ring-[3px] focus-within:ring-navy/10',
          )}
        >
          <span aria-hidden className="text-14 font-semibold text-body">
            $
          </span>
          <input
            id={STIPEND_INPUT_ID}
            aria-label="Stipend amount in USD"
            inputMode="numeric"
            autoComplete="off"
            value={formatStipendDigits(stipend)}
            onChange={(event) => onStipendChange(stipendDigits(event.target.value))}
            disabled={!isPaid}
            placeholder="1,200"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className="h-full min-w-0 flex-1 bg-transparent text-14 text-ink outline-none placeholder:text-muted disabled:cursor-not-allowed"
          />
          <span aria-hidden className="text-12 text-muted">
            USD
          </span>
        </div>
      </div>
      {error && (
        <p id={errorId} role="alert" className="-mt-1 text-12 font-medium text-danger-ink">
          {error}
        </p>
      )}
    </div>
  );
}
