import type { UserRole } from '../../api/types';

export type OnboardingIcon = 'search' | 'send' | 'award' | 'sparkles' | 'plus' | 'users' | 'messages' | 'badge';

export interface OnboardingStep {
  readonly icon: OnboardingIcon;
  readonly title: string;
  readonly text: string;
  readonly points: readonly string[];
}

/** Presentation tour content per role; the last step always introduces the (mock) AI assistant. */
export const ONBOARDING_STEPS: Record<UserRole, readonly OnboardingStep[]> = {
  student: [
    {
      icon: 'search',
      title: 'Find a real micro-project',
      text: 'Browse short tasks from real companies in the Marketplace.',
      points: ['Filter by skills, format and duration', 'See your match score on every card', 'Recommended projects based on your profile'],
    },
    {
      icon: 'send',
      title: 'Apply and do the work',
      text: 'Send a short motivation, get accepted and deliver the result.',
      points: ['Track every application in My Projects', 'Chat with the company inside the project', 'Submit deliverables and handle change requests'],
    },
    {
      icon: 'award',
      title: 'Earn verified skills',
      text: 'Each accepted result becomes evidence in your Skill Passport.',
      points: ['Company review and rating', 'Public certificate with a verification link', 'Companies can discover and invite you'],
    },
    {
      icon: 'sparkles',
      title: 'Your AI assistant',
      text: 'Ask the assistant in the corner for help at any step.',
      points: ['Picks projects that fit your skills', 'Drafts your application motivation', 'Explains how to grow your passport'],
    },
  ],
  company: [
    {
      icon: 'plus',
      title: 'Publish a micro-project',
      text: 'Describe a small, well-scoped task in a couple of minutes.',
      points: ['Skills, duration, deadline and deliverables', 'Paid or portfolio projects', 'Manage listings in the Company Console'],
    },
    {
      icon: 'users',
      title: 'Find talent yourself',
      text: 'Search students by verified skills instead of waiting for applicants.',
      points: ['Shortlist with private notes', 'Invite students to your project', 'Compare applicants side by side'],
    },
    {
      icon: 'messages',
      title: 'Work together',
      text: 'Accept a student, chat in the project and review the result.',
      points: ['Project chat with the student', 'Request changes or accept the delivery', 'Leave a review and rating'],
    },
    {
      icon: 'badge',
      title: 'Certificates and AI help',
      text: 'Accepted work issues a public certificate, and the AI assistant helps along the way.',
      points: ['Verifiable certificate link', 'AI drafts project descriptions', 'AI suggests the best candidates'],
    },
  ],
};

const DONE_KEY = 'skillbridge.onboardingDone';

/** Storage can be unavailable (private mode, blocked site data); then the tour simply shows again next visit. */
export function isOnboardingDone(): boolean {
  try {
    return window.localStorage.getItem(DONE_KEY) === '1';
  } catch {
    return false;
  }
}

export function markOnboardingDone(): void {
  try {
    window.localStorage.setItem(DONE_KEY, '1');
  } catch {
    // Not persisted: the tour shows again on the next visit.
  }
}
