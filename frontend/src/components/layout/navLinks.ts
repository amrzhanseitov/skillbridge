import type { UserRole } from '../../api/types';

export interface NavItem {
  readonly label: string;
  readonly to: string;
  /** Returns true when the item should be highlighted for the current pathname. */
  readonly isActive: (pathname: string) => boolean;
  /** v0.0.2: shows an info-colour dot while the signed-in user has unread message threads. */
  readonly badge?: 'messages';
}

const startsWith = (prefix: string) => (pathname: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);

const CREATE_PROJECT_PATH = '/company/projects/new';
const isTalent = startsWith('/company/talent');

const PROJECTS: NavItem = { label: 'Projects', to: '/projects', isActive: startsWith('/projects') };
const FOR_COMPANIES: NavItem = { label: 'For Companies', to: '/for-companies', isActive: startsWith('/for-companies') };
const MESSAGES: NavItem = { label: 'Messages', to: '/messages', isActive: startsWith('/messages'), badge: 'messages' };

/** "For Companies" is a B2B page: guests keep it, signed-in students get Messages instead. */
const STUDENT_NAV: readonly NavItem[] = [
  PROJECTS,
  { label: 'My Projects', to: '/my-projects', isActive: startsWith('/my-projects') },
  MESSAGES,
  { label: 'Skill Passport', to: '/passport', isActive: startsWith('/passport') },
  { label: 'Profile', to: '/profile', isActive: startsWith('/profile') },
];

const COMPANY_NAV: readonly NavItem[] = [
  PROJECTS,
  {
    label: 'Company Console',
    to: '/company',
    // Every /company/** page except the ones with their own nav item.
    isActive: (pathname) => startsWith('/company')(pathname) && pathname !== CREATE_PROJECT_PATH && !isTalent(pathname),
  },
  { label: 'Find Talent', to: '/company/talent', isActive: isTalent },
  MESSAGES,
  { label: 'Create Project', to: CREATE_PROJECT_PATH, isActive: (pathname) => pathname === CREATE_PROJECT_PATH },
];

const GUEST_NAV: readonly NavItem[] = [PROJECTS, FOR_COMPANIES];

export function navItemsFor(role: UserRole | undefined): readonly NavItem[] {
  if (role === 'student') return STUDENT_NAV;
  if (role === 'company') return COMPANY_NAV;
  return GUEST_NAV;
}
