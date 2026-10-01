import { toast } from 'sonner';
import { errorMessage } from '../../../api/client';
import type { CompanySummary } from '../../../api/types';
import { CompanyLogo } from '../../../components/ui/Avatar';
import { Button } from '../../../components/ui/Button';
import { useUnblockCompany } from '../useVisibility';

/** Companies the student blocked (most recent first), each with Unblock. */
export function BlockedCompanies({ companies }: { readonly companies: readonly CompanySummary[] }) {
  const unblock = useUnblockCompany();
  const onUnblock = (company: CompanySummary) =>
    unblock.mutate(company.id, {
      onSuccess: () => toast.success(`${company.name} is unblocked`),
      onError: (error) => toast.error(errorMessage(error)),
    });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h3 className="text-14 font-semibold text-navy">Blocked companies</h3>
        <p className="text-13 leading-[1.5] text-body">
          Blocked companies can't find you, invite you or message you. They are never told.
        </p>
      </div>
      {companies.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line bg-page px-4 py-3 text-13 text-muted">
          You haven't blocked any companies.
        </p>
      ) : (
        <ul aria-label="Blocked companies" className="flex flex-col divide-y divide-line rounded-lg border border-line">
          {companies.map((company) => (
            <li key={company.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="flex min-w-0 items-center gap-3">
                <CompanyLogo company={company} size={32} />
                <span className="truncate text-14 font-medium text-navy">{company.name}</span>
              </span>
              <Button
                variant="secondary"
                size="sm"
                aria-label={`Unblock ${company.name}`}
                loading={unblock.isPending && unblock.variables === company.id}
                disabled={unblock.isPending}
                onClick={() => onUnblock(company)}
              >
                Unblock
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
