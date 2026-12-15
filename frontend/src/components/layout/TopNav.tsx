import { Briefcase, Compass, Eye, Menu, X } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useUnreadMessagesCount } from '../../api/useUnreadMessagesCount';
import { useAuth } from '../../auth/useAuth';
import { cn } from '../../lib/cn';
import { useDismiss } from '../../lib/useDismiss';
import { readLowVision, saveLowVision } from '../../lib/vision';
import { ButtonLink } from '../ui/Button';
import { navItemsFor, type NavItem } from './navLinks';
import { NotificationsMenu } from './NotificationsMenu';
import { UserMenu } from './UserMenu';

export function Logo() {
  return (
    <Link to="/projects" className="flex items-center gap-2.5 rounded-lg" aria-label="SkillBridge home">
      <span className="flex size-8 items-center justify-center rounded-lg bg-navy text-white">
        <Briefcase size={18} className="size-[18px]" strokeWidth={2} nonScalingStroke aria-hidden />
      </span>
      <span className="text-20 font-extrabold tracking-[-0.5px] text-navy">SkillBridge</span>
    </Link>
  );
}

const UNREAD_TEXT = 'unread messages';

/** Info-colour unread dot (8px, white ring so it reads on any background). */
function UnreadDot({ className }: { readonly className?: string }) {
  return <span aria-hidden className={cn('size-2 rounded-full bg-info ring-2 ring-white', className)} />;
}

interface NavLinkProps {
  readonly item: NavItem;
  readonly active: boolean;
  /** The item's badge has something to show (unread message threads). */
  readonly unread: boolean;
}

/** Desktop link: 15px, active = 600 navy + 2px underline indicator (4px gap), inactive = 500 slate. */
function DesktopLink({ item, active, unread }: NavLinkProps) {
  return (
    <Link
      to={item.to}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex flex-col gap-1 text-15 whitespace-nowrap transition-colors',
        active ? 'font-semibold text-navy' : 'font-medium text-body hover:text-navy',
      )}
    >
      <span className="relative">
        {item.label}
        {unread && (
          <>
            <UnreadDot className="absolute -top-0.5 -right-2.5" />
            <span className="sr-only">, {UNREAD_TEXT}</span>
          </>
        )}
      </span>
      {active && <span className="h-0.5 w-full rounded-[1px] bg-navy" aria-hidden />}
    </Link>
  );
}

function MobileLink({ item, active, unread, onNavigate }: NavLinkProps & { readonly onNavigate: () => void }) {
  return (
    <Link
      to={item.to}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-15',
        active ? 'bg-subtle font-semibold text-navy' : 'font-medium text-body hover:bg-subtle',
      )}
    >
      <span>{item.label}</span>
      {unread && (
        <>
          <UnreadDot />
          <span className="sr-only">, {UNREAD_TEXT}</span>
        </>
      )}
    </Link>
  );
}

function GuestActions() {
  return (
    <div className="flex items-center gap-3">
      <ButtonLink to="/login" variant="ghost" size="sm" className="h-10 px-4 text-14">
        Sign in
      </ButtonLink>
      <ButtonLink to="/signup" variant="primary" size="sm" className="h-10 px-4 text-14">
        Get started
      </ButtonLink>
    </div>
  );
}

interface MobileMenuProps {
  readonly items: readonly NavItem[];
  readonly pathname: string;
  readonly signedIn: boolean;
  readonly hasUnreadMessages: boolean;
}

/** Hamburger menu below `lg`; its button carries the unread dot while the menu is closed. */
function MobileMenu({ items, pathname, signedIn, hasUnreadMessages }: MobileMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  return (
    <div ref={ref} className="relative lg:hidden">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={`${open ? 'Close menu' : 'Open menu'}${hasUnreadMessages ? `, ${UNREAD_TEXT}` : ''}`}
        className="relative flex size-10 items-center justify-center rounded-full border border-line text-body hover:bg-subtle"
      >
        {open ? <X className="size-[18px]" aria-hidden /> : <Menu className="size-[18px]" aria-hidden />}
        {hasUnreadMessages && !open && <UnreadDot className="absolute top-2 right-2" />}
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-50 flex w-64 animate-pop-in flex-col gap-1 rounded-xl border border-line bg-white p-2 shadow-popover">
          {items.map((item) => (
            <MobileLink
              key={item.to}
              item={item}
              active={item.isActive(pathname)}
              unread={item.badge === 'messages' && hasUnreadMessages}
              onNavigate={close}
            />
          ))}
          {!signedIn && (
            <div className="mt-1 flex flex-col gap-2 border-t border-line p-2 pt-3 sm:hidden">
              <ButtonLink to="/login" variant="secondary" size="md" fullWidth onClick={close}>
                Sign in
              </ButtonLink>
              <ButtonLink to="/signup" variant="primary" size="md" fullWidth onClick={close}>
                Get started
              </ButtonLink>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Low-vision mode switch: larger text and stronger contrast everywhere, remembered per browser. */
function VisionToggle() {
  const [on, setOn] = useState(readLowVision);
  const toggle = () => {
    saveLowVision(!on);
    setOn(!on);
  };
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      aria-label="Low vision mode: larger text and stronger contrast"
      title="Low vision mode"
      className={cn(
        'flex h-10 items-center gap-1.5 rounded-full border px-3 text-13 font-semibold',
        on ? 'border-navy bg-navy text-white' : 'border-line text-body hover:bg-subtle hover:text-navy',
      )}
    >
      <Eye className="size-4" aria-hidden />
      <span className="hidden xl:inline">Low vision</span>
    </button>
  );
}

function TourButton({ onClick }: { readonly onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Take the tour"
      title="Take the tour"
      className="flex h-10 items-center gap-1.5 rounded-full border border-line px-3 text-13 font-semibold text-body hover:bg-subtle hover:text-navy"
    >
      <Compass className="size-4" aria-hidden />
      <span className="hidden xl:inline">Tour</span>
    </button>
  );
}

export function TopNav({ onStartTour }: { readonly onStartTour: () => void }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const items = navItemsFor(user?.role);
  const hasUnreadMessages = useUnreadMessagesCount() > 0;

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white">
      <nav
        aria-label="Main"
        className="mx-auto flex h-[71px] w-full max-w-[1440px] items-center justify-between gap-6 px-4 sm:px-8 lg:px-16"
      >
        <Logo />
        {/* 32px gaps from Figma; 24px between lg and xl so five items + bell + avatar fit at 1024px. */}
        <div className="hidden items-center gap-6 lg:flex xl:gap-8">
          {items.map((item) => (
            <DesktopLink
              key={item.to}
              item={item}
              active={item.isActive(pathname)}
              unread={item.badge === 'messages' && hasUnreadMessages}
            />
          ))}
        </div>
        <div className="flex items-center gap-4">
          <VisionToggle />
          <TourButton onClick={onStartTour} />
          {user ? (
            <>
              <NotificationsMenu />
              <UserMenu user={user} />
            </>
          ) : (
            <div className="hidden sm:block">
              <GuestActions />
            </div>
          )}
          <MobileMenu items={items} pathname={pathname} signedIn={Boolean(user)} hasUnreadMessages={hasUnreadMessages} />
        </div>
      </nav>
    </header>
  );
}
