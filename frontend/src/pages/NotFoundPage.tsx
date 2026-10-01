import { Compass } from 'lucide-react';
import { ButtonLink } from '../components/ui/Button';
import { useDocumentTitle } from '../lib/useDocumentTitle';

export function NotFoundPage() {
  useDocumentTitle('Page not found');
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-24 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-navy text-white">
        <Compass className="size-7" aria-hidden />
      </span>
      <div className="flex flex-col gap-3">
        <p className="text-13 font-semibold tracking-[1px] text-muted uppercase">Error 404</p>
        <h1 className="text-32 font-extrabold text-navy">This page took a different career path</h1>
        <p className="mx-auto max-w-lg text-16 leading-[1.5] text-body">
          The link may be broken or the page may have been removed. Browse open micro-projects instead.
        </p>
      </div>
      <ButtonLink to="/projects" size="lg">
        Browse projects
      </ButtonLink>
    </div>
  );
}
