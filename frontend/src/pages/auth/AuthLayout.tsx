import { Award, Briefcase, Check, CircleCheck } from 'lucide-react';
import type { ReactNode } from 'react';

export const STUDENT_BENEFITS: readonly string[] = [
  'Work on real briefs from verified companies',
  'Get structured reviews from industry professionals',
  'Build a Skill Passport that proves what you can do',
];

export const COMPANY_BENEFITS: readonly string[] = [
  'Publish a micro-project in a few minutes',
  'Review real deliverables, not just CVs',
  'Verify skills and meet proven early talent',
];

const PREVIEW_SKILLS = [
  { name: 'Python', projects: 3, percent: 90 },
  { name: 'FastAPI', projects: 2, percent: 75 },
  { name: 'PostgreSQL', projects: 2, percent: 75 },
] as const;

/** Decorative mini Skill Passport card (hidden on short viewports). */
function PassportPreview() {
  return (
    <div
      aria-hidden
      className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-sm [@media(max-height:860px)]:hidden"
    >
      <div className="flex items-center justify-between gap-4">
        <span className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-lg bg-success/15 text-success">
            <Award nonScalingStroke className="size-4" />
          </span>
          <span className="text-14 font-bold text-white">Skill Passport</span>
        </span>
        <span className="inline-flex items-center gap-1 rounded-md bg-success/15 px-2 py-1 text-11 font-bold text-success uppercase">
          <Check nonScalingStroke className="size-3" />
          Verified
        </span>
      </div>
      <ul className="flex flex-col gap-3">
        {PREVIEW_SKILLS.map((skill) => (
          <li key={skill.name} className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-4 text-13">
              <span className="font-semibold text-white/90">{skill.name}</span>
              <span className="text-muted">Verified by {skill.projects} company projects</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-success" style={{ width: `${skill.percent}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function BrandPanel({ benefits }: { readonly benefits: readonly string[] }) {
  return (
    <aside
      aria-label="Why SkillBridge"
      className="relative hidden overflow-hidden bg-navy lg:order-1 lg:flex lg:flex-col lg:justify-center lg:py-16 lg:pr-16 lg:pl-[max(64px,calc((100vw_-_1440px)/2_+_64px))]"
    >
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -top-40 -right-40 size-[520px] rounded-full bg-[radial-gradient(closest-side,rgb(59_130_246/0.2),transparent)]" />
        <div className="absolute -bottom-48 -left-40 size-[560px] rounded-full bg-[radial-gradient(closest-side,rgb(34_197_94/0.12),transparent)]" />
        <div className="absolute inset-0 bg-[radial-gradient(rgb(255_255_255/0.06)_1px,transparent_1px)] bg-[size:24px_24px] [mask-image:linear-gradient(to_bottom,black,transparent_70%)]" />
      </div>
      <div className="relative flex max-w-[520px] flex-col gap-10">
        <span className="flex size-12 items-center justify-center rounded-xl bg-white/10 text-white ring-1 ring-white/15 ring-inset">
          <Briefcase nonScalingStroke className="size-6" strokeWidth={2.25} aria-hidden />
        </span>
        <div className="flex flex-col gap-4">
          <p className="text-[40px] leading-[1.15] font-extrabold tracking-[-0.5px] text-white">
            Build experience through real company projects
          </p>
          <p className="max-w-[460px] text-16 leading-[1.6] text-muted">
            Apply to micro-projects posted by top companies, submit deliverables and collect a verified Skill Passport.
          </p>
        </div>
        <ul className="flex flex-col gap-4">
          {benefits.map((benefit) => (
            <li key={benefit} className="flex items-center gap-3 text-15 font-medium text-white/90">
              <CircleCheck nonScalingStroke className="size-5 shrink-0 text-success" aria-hidden />
              {benefit}
            </li>
          ))}
        </ul>
        <PassportPreview />
      </div>
    </aside>
  );
}

interface AuthLayoutProps {
  readonly children: ReactNode;
  readonly benefits?: readonly string[];
}

/**
 * Split auth screen: navy brand panel (lg+) and a centred 440px form card that fill the viewport
 * below the 72px nav. On small screens only the card is shown. The form comes first in the DOM.
 */
export function AuthLayout({ children, benefits = STUDENT_BENEFITS }: AuthLayoutProps) {
  return (
    <div className="flex flex-1 flex-col lg:grid lg:grid-cols-2">
      <div className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8 lg:order-2 lg:px-12 lg:py-12">
        <div className="w-full max-w-[440px] rounded-2xl border border-line bg-white p-6 shadow-card sm:p-10">
          {children}
        </div>
      </div>
      <BrandPanel benefits={benefits} />
    </div>
  );
}
