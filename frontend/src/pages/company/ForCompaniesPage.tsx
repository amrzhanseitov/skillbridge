import { PageContainer } from '../../components/layout/PageContainer';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { FinalCta } from './landing/FinalCta';
import { LandingHero } from './landing/LandingHero';
import { Benefits, HowItWorks } from './landing/LandingSections';

/** Public landing page for companies (not in Figma; follows the marketplace hero + card language). */
export function ForCompaniesPage() {
  useDocumentTitle('For Companies');
  return (
    <>
      <LandingHero />
      <PageContainer className="flex flex-col gap-16 pt-16 pb-20">
        <HowItWorks />
        <Benefits />
        <FinalCta />
      </PageContainer>
    </>
  );
}
