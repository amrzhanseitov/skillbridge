import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Award } from 'lucide-react';
import { useParams } from 'react-router';
import { isApiError } from '../../api/client';
import { certificatesApi } from '../../api/endpoints';
import { qk } from '../../api/queryKeys';
import type { Certificate } from '../../api/types';
import { PageContainer } from '../../components/layout/PageContainer';
import { ButtonLink } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, ErrorState } from '../../components/ui/PageState';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { CertificateCard } from './CertificateCard';
import { CertificateHero } from './CertificateHero';
import { certificateUrl, isCertificateCode } from './certificateLinks';
import { CertificateSkeleton } from './CertificateSkeleton';

/**
 * Printing shows only the certificate: the global nav (TopNav's <header>) and everything marked `print:hidden` go
 * away, and the page background turns white. Mounted only while this page is.
 */
const PRINT_CSS = `@media print {
  header { display: none !important; }
  html, body, #root > div { background: #fff !important; }
  #root > div { min-height: 0 !important; }
  @page { margin: 12mm; }
}`;

/** Public, printable certificate of one reviewed project (`/verify/:code`), from `certificatesApi.get`. */
export function CertificatePage() {
  const code = useParams().code ?? '';
  const valid = isCertificateCode(code);
  const query = useQuery({
    queryKey: qk.certificate(code),
    queryFn: () => certificatesApi.get(code.toUpperCase()),
    enabled: valid,
  });
  const notFound = !valid || (isApiError(query.error) && query.error.status === 404);
  useDocumentTitle(pageTitle(notFound, query.data));

  if (notFound) return <CertificateNotFound />;
  if (query.isPending) return <CertificateSkeleton />;
  if (query.isError) {
    return (
      <PageContainer className="py-10">
        <ErrorState error={query.error} title="We could not load this certificate" onRetry={() => void query.refetch()} />
      </PageContainer>
    );
  }
  return <CertificateView certificate={query.data} />;
}

function pageTitle(notFound: boolean, certificate: Certificate | undefined): string {
  if (notFound) return 'Certificate not found';
  return certificate ? `Certificate · ${certificate.student.fullName}` : 'Certificate';
}

function CertificateView({ certificate }: { readonly certificate: Certificate }) {
  const url = certificateUrl(certificate.code);
  return (
    <>
      <style>{PRINT_CSS}</style>
      <CertificateHero certificate={certificate} url={url} />
      <PageContainer className="flex flex-col items-center gap-8 pb-20 print:px-0 print:pb-0">
        <CertificateCard certificate={certificate} url={url} className="-mt-24 w-full max-w-[880px] print:mt-0 print:max-w-none" />
        <PassportLink certificate={certificate} />
      </PageContainer>
    </>
  );
}

/** "View Amir's Skill Passport" while the profile is public (the API sends the student id only then). */
function PassportLink({ certificate }: { readonly certificate: Certificate }) {
  const { id, fullName } = certificate.student;
  if (!id) return null;
  const first = fullName.trim().split(/\s+/)[0] ?? fullName;
  return (
    <div className="flex flex-col items-center gap-3 text-center print:hidden">
      <p className="text-14 leading-[17px] text-body">See every project {first} has completed and the skills companies verified.</p>
      <ButtonLink
        to={`/students/${encodeURIComponent(id)}/passport`}
        variant="outline"
        size="md"
        icon={<ArrowRight className="order-last size-4" aria-hidden />}
      >
        View {first}'s Skill Passport
      </ButtonLink>
    </div>
  );
}

function CertificateNotFound() {
  return (
    <PageContainer className="py-10">
      <Card className="mx-auto max-w-[880px]">
        <EmptyState
          icon={<Award className="size-6" aria-hidden />}
          title="Certificate not found"
          description="This link does not match any SkillBridge certificate. Check that the code has 12 characters (0–9 and A–F), or ask the person who shared it for a new link."
          action={
            <ButtonLink to="/projects" variant="outline" size="sm">
              Browse projects
            </ButtonLink>
          }
        />
      </Card>
    </PageContainer>
  );
}
