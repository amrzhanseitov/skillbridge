import { PageContainer } from '../../components/layout/PageContainer';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { CreateProjectForm } from './create/CreateProjectForm';

/** Figma create-project: centered 720px column (title block + form sheet), 48px top / 80px bottom padding. */
export function CreateProjectPage() {
  useDocumentTitle('Publish a Micro-Project');
  return (
    <PageContainer className="flex flex-col items-center gap-6 pt-12 pb-20">
      <header className="flex w-full max-w-[720px] flex-col gap-2">
        <h1 className="text-28 font-extrabold text-navy">Publish a Micro-Project</h1>
        <p className="text-14 text-body">Define task instructions, deliverables, and verify student skill credentials.</p>
      </header>
      <CreateProjectForm />
    </PageContainer>
  );
}
