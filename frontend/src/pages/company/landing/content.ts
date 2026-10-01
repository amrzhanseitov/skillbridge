import { Award, BadgeCheck, ClipboardCheck, Gift, Megaphone, UserCheck, Zap, type LucideIcon } from 'lucide-react';

export interface LandingItem {
  readonly icon: LucideIcon;
  readonly title: string;
  readonly body: string;
}

export const STEPS: readonly LandingItem[] = [
  {
    icon: Megaphone,
    title: 'Publish a micro-project',
    body: 'Turn a real task from your backlog into a scoped brief with the skills, deliverables, deadline and stipend. It goes live on the marketplace instantly.',
  },
  {
    icon: UserCheck,
    title: 'Review applicants or invite talent',
    body: 'Students apply with a short motivation and their verified skills, ranked by how well they match. Or search verified students in Find Talent and invite them directly.',
  },
  {
    icon: BadgeCheck,
    title: 'Verify skills & build trust',
    body: 'Rate the submitted work, leave feedback and confirm the skills they demonstrated. Every review becomes part of their public Skill Passport.',
  },
];

export const BENEFITS: readonly LandingItem[] = [
  {
    icon: ClipboardCheck,
    title: 'Vetted by real work',
    body: 'Judge candidates on deliverables for your own problems, not on résumés or brain teasers.',
  },
  {
    icon: Zap,
    title: 'Fast turnaround',
    body: 'Micro-projects run from one week to a few months, so you get useful output while you evaluate talent.',
  },
  {
    icon: Award,
    title: 'Verified skill credentials',
    body: 'Each skill you verify is recorded on the student’s Skill Passport, backed by your review.',
  },
  {
    icon: Gift,
    title: 'Zero-cost pilot',
    body: 'Publishing listings is free during the pilot, and you decide whether a project comes with a stipend.',
  },
];
