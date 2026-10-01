import { Outlet, ScrollRestoration } from 'react-router';
import { TopNav } from './TopNav';

export function AppLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-page">
      <TopNav />
      <main id="main" className="flex flex-1 flex-col">
        <Outlet />
      </main>
      <ScrollRestoration />
    </div>
  );
}
