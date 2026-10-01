import { Card } from '../../../components/ui/Card';
import { BENEFITS, STEPS, type LandingItem } from './content';

interface SectionHeadingProps {
  readonly id: string;
  readonly eyebrow: string;
  readonly title: string;
  readonly description: string;
}

function SectionHeading({ id, eyebrow, title, description }: SectionHeadingProps) {
  return (
    <div className="flex max-w-[720px] flex-col gap-3">
      <p className="text-13 font-semibold text-muted uppercase">{eyebrow}</p>
      <h2 id={id} className="text-28 leading-[1.25] font-extrabold text-navy">
        {title}
      </h2>
      <p className="text-15 leading-[1.6] text-body">{description}</p>
    </div>
  );
}

function StepCard({ step, index }: { readonly step: LandingItem; readonly index: number }) {
  const Icon = step.icon;
  return (
    <Card className="flex h-full flex-col gap-4 p-[27px]">
      <div className="flex items-center justify-between">
        <span className="flex size-11 items-center justify-center rounded-lg bg-navy text-white">
          <Icon strokeWidth={2} nonScalingStroke className="size-5" aria-hidden />
        </span>
        <span className="text-13 font-semibold text-muted">STEP {String(index + 1).padStart(2, '0')}</span>
      </div>
      <h3 className="text-18 font-bold text-navy">{step.title}</h3>
      <p className="text-14 leading-[1.6] text-body">{step.body}</p>
    </Card>
  );
}

export function HowItWorks() {
  return (
    <section aria-labelledby="how-it-works-title" className="flex flex-col gap-8">
      <SectionHeading
        id="how-it-works-title"
        eyebrow="How it works"
        title="From brief to verified skills in three steps"
        description="SkillBridge handles discovery, applications and credentials, so your team only spends time on the work itself."
      />
      <ol className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {STEPS.map((step, index) => (
          <li key={step.title}>
            <StepCard step={step} index={index} />
          </li>
        ))}
      </ol>
    </section>
  );
}

function BenefitCard({ benefit }: { readonly benefit: LandingItem }) {
  const Icon = benefit.icon;
  return (
    <Card className="flex h-full flex-col gap-3 p-[23px]">
      <span className="flex size-10 items-center justify-center rounded-lg bg-success-bg text-success-ink">
        <Icon strokeWidth={2} nonScalingStroke className="size-5" aria-hidden />
      </span>
      <h3 className="text-16 font-bold text-navy">{benefit.title}</h3>
      <p className="text-14 leading-[1.6] text-body">{benefit.body}</p>
    </Card>
  );
}

export function Benefits() {
  return (
    <section aria-labelledby="benefits-title" className="flex flex-col gap-8">
      <SectionHeading
        id="benefits-title"
        eyebrow="Why SkillBridge"
        title="Built for teams that hire on evidence"
        description="Every listing is a low-risk way to meet motivated students and see how they actually work."
      />
      <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {BENEFITS.map((benefit) => (
          <li key={benefit.title}>
            <BenefitCard benefit={benefit} />
          </li>
        ))}
      </ul>
    </section>
  );
}
