import { useState } from 'react';
import { Outlet, ScrollRestoration } from 'react-router';
import { AssistantWidget } from '../ai/AssistantWidget';
import { OnboardingModal } from '../onboarding/OnboardingModal';
import { isOnboardingDone, markOnboardingDone } from '../onboarding/onboardingSteps';
import { TopNav } from './TopNav';

export function AppLayout() {
  // First visit opens the tour once; the Tour button reopens it. Automated browsers (E2E) skip the auto-open.
  const [tourOpen, setTourOpen] = useState(() => !navigator.webdriver && !isOnboardingDone());

  const closeTour = () => {
    markOnboardingDone();
    setTourOpen(false);
  };

  return (
    <div className="flex min-h-screen flex-col bg-page">
      <TopNav onStartTour={() => setTourOpen(true)} />
      <main id="main" className="flex flex-1 flex-col">
        <Outlet />
      </main>
      <OnboardingModal open={tourOpen} onClose={closeTour} />
      <AssistantWidget />
      <ScrollRestoration />
    </div>
  );
}
