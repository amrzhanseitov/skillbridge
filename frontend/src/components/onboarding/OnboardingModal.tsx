import {
  Award,
  BadgeCheck,
  Building2,
  Check,
  GraduationCap,
  MessagesSquare,
  Plus,
  Search,
  Send,
  Sparkles,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { errorMessage } from '../../api/client';
import type { UserRole } from '../../api/types';
import { homePathFor, useAuth } from '../../auth/useAuth';
import { cn } from '../../lib/cn';
import { DEMO_ACCOUNTS, SHOW_DEMO_ACCOUNTS } from '../../pages/auth/DemoAccounts';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { ONBOARDING_STEPS, type OnboardingIcon } from './onboardingSteps';

const ICONS: Record<OnboardingIcon, LucideIcon> = {
  search: Search,
  send: Send,
  award: Award,
  sparkles: Sparkles,
  plus: Plus,
  users: Users,
  messages: MessagesSquare,
  badge: BadgeCheck,
};

const ROLES: readonly { role: UserRole; label: string; text: string; icon: LucideIcon }[] = [
  { role: 'student', label: "I'm a student", text: 'Gain real experience and verified skills.', icon: GraduationCap },
  { role: 'company', label: "I'm a company", text: 'Get small tasks done and find young talent.', icon: Building2 },
];

interface OnboardingModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

/** Role picker, then a short tour; the finish button signs into the seeded demo account of that role. */
export function OnboardingModal({ open, onClose }: OnboardingModalProps) {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState<UserRole | null>(null);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setRole(null);
    setIndex(0);
  };
  const close = () => {
    onClose();
    reset();
  };

  const finish = async (target: UserRole) => {
    if (user?.role === target || !SHOW_DEMO_ACCOUNTS) {
      close();
      navigate(user?.role === target ? homePathFor(target) : '/signup');
      return;
    }
    setBusy(true);
    try {
      await login(DEMO_ACCOUNTS[target]);
      toast.success(`You're exploring SkillBridge as a demo ${target}`);
      close();
      navigate(homePathFor(target));
    } catch (error) {
      toast.error(errorMessage(error, 'Could not open the demo account.'));
    } finally {
      setBusy(false);
    }
  };

  if (!role) {
    return (
      <Modal open={open} onClose={close} title="Welcome to SkillBridge" description="Tell us who you are and we'll show you around. No sign-up needed.">
        <div className="grid gap-3 sm:grid-cols-2">
          {ROLES.map(({ role: value, label, text, icon: Icon }) => (
            <button
              key={value}
              type="button"
              onClick={() => setRole(value)}
              className="flex flex-col items-start gap-3 rounded-xl border border-line bg-white p-5 text-left transition hover:border-navy hover:bg-subtle"
            >
              <span className="flex size-11 items-center justify-center rounded-lg bg-navy text-white">
                <Icon className="size-5" aria-hidden />
              </span>
              <span className="text-16 font-bold text-navy">{label}</span>
              <span className="text-13 leading-[1.5] text-body">{text}</span>
            </button>
          ))}
        </div>
      </Modal>
    );
  }

  const steps = ONBOARDING_STEPS[role];
  const step = steps[index];
  if (!step) return null;
  const last = index === steps.length - 1;
  const Icon = ICONS[step.icon];

  return (
    <Modal
      open={open}
      onClose={close}
      busy={busy}
      title={step.title}
      description={step.text}
      footer={
        <>
          <Button variant="ghost" size="lg" onClick={() => (index === 0 ? reset() : setIndex(index - 1))} disabled={busy}>
            Back
          </Button>
          {last ? (
            <Button size="lg" loading={busy} onClick={() => void finish(role)}>
              {user?.role === role ? 'Got it' : SHOW_DEMO_ACCOUNTS ? `Explore as demo ${role}` : 'Create an account'}
            </Button>
          ) : (
            <Button size="lg" onClick={() => setIndex(index + 1)}>
              Next
            </Button>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-4 rounded-xl bg-subtle p-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-navy text-white">
            <Icon className="size-6" aria-hidden />
          </span>
          <ul className="flex flex-col gap-2">
            {step.points.map((point) => (
              <li key={point} className="flex items-start gap-2 text-14 text-body">
                <Check className="mt-0.5 size-4 shrink-0 text-success-ink" aria-hidden />
                {point}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-12 text-muted">
            Step {index + 1} of {steps.length}
          </span>
          <div className="flex gap-1.5" aria-hidden>
            {steps.map((item, i) => (
              <span key={item.title} className={cn('h-1.5 rounded-full transition-all', i === index ? 'w-6 bg-navy' : 'w-1.5 bg-line')} />
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
