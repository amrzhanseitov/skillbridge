import { useRouteError } from 'react-router';
import { Logo } from '../components/layout/TopNav';
import { ButtonLink } from '../components/ui/Button';
import { ErrorState } from '../components/ui/PageState';

/** Last-resort boundary for render errors inside the router. */
export function RouteErrorPage() {
  const error = useRouteError();
  return (
    <div className="flex min-h-screen flex-col bg-page">
      <header className="flex h-[72px] items-center border-b border-line bg-white px-4 sm:px-8 lg:px-16">
        <Logo />
      </header>
      <div className="flex flex-1 flex-col items-center justify-center gap-4">
        <ErrorState error={error} title="Something went wrong" />
        <ButtonLink to="/projects" variant="outline" size="sm" reloadDocument>
          Back to projects
        </ButtonLink>
      </div>
    </div>
  );
}
