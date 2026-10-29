import { Award, Building2, FolderKanban, LogOut, Settings, UserRound } from 'lucide-react';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { errorMessage } from '../../api/client';
import type { AuthUser } from '../../api/types';
import { useAuth } from '../../auth/useAuth';
import { useDismiss } from '../../lib/useDismiss';
import { Avatar } from '../ui/Avatar';

interface MenuLink {
  readonly to: string;
  readonly label: string;
  readonly icon: ReactNode;
}

function linksFor(user: AuthUser): readonly MenuLink[] {
  const icon = 'size-4 text-muted';
  const account: MenuLink = { to: '/account', label: 'Account settings', icon: <Settings className={icon} aria-hidden /> };
  if (user.role === 'company') {
    return [{ to: '/company', label: 'Company Console', icon: <Building2 className={icon} aria-hidden /> }, account];
  }
  return [
    { to: '/profile', label: 'My Profile', icon: <UserRound className={icon} aria-hidden /> },
    { to: '/passport', label: 'Skill Passport', icon: <Award className={icon} aria-hidden /> },
    { to: '/my-projects', label: 'My Projects', icon: <FolderKanban className={icon} aria-hidden /> },
    account,
  ];
}

export function UserMenu({ user }: { readonly user: AuthUser }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { logout } = useAuth();
  const navigate = useNavigate();
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  const signOut = async () => {
    close();
    try {
      await logout();
      toast.success('You have been signed out');
    } catch (error) {
      // The local session is cleared either way; the server session simply expires on its own.
      toast.error(errorMessage(error, 'Signed out on this device, but the server could not be reached.'));
    } finally {
      navigate('/projects');
    }
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Account menu"
        className="flex rounded-full ring-offset-2 transition hover:ring-2 hover:ring-line"
      >
        <Avatar name={user.fullName} src={user.avatarUrl} size={36} />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-12 z-50 w-64 animate-pop-in rounded-xl border border-line bg-white p-1.5 shadow-popover"
        >
          <div className="flex items-center gap-3 px-3 py-3">
            <Avatar name={user.fullName} src={user.avatarUrl} size={40} />
            <div className="flex min-w-0 flex-col gap-1">
              <span className="truncate text-14 font-semibold text-navy">{user.fullName}</span>
              <span className="truncate text-12 text-muted">{user.company?.name ?? user.email}</span>
            </div>
          </div>
          <div className="my-1 h-px bg-line" />
          {linksFor(user).map((link) => (
            <Link
              key={link.to}
              to={link.to}
              role="menuitem"
              onClick={close}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-14 font-medium text-body hover:bg-subtle hover:text-navy"
            >
              {link.icon}
              {link.label}
            </Link>
          ))}
          <div className="my-1 h-px bg-line" />
          <button
            type="button"
            role="menuitem"
            onClick={signOut}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-14 font-medium text-danger-ink hover:bg-danger-bg"
          >
            <LogOut className="size-4" aria-hidden />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
