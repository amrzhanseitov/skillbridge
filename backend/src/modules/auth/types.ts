export type UserRole = 'student' | 'company';

export interface CompanySummary {
  readonly id: string;
  readonly name: string;
}

/** The signed-in user as exposed to route handlers and API clients (never includes secrets). */
export interface AuthUser {
  readonly id: string;
  readonly email: string;
  readonly fullName: string;
  readonly role: UserRole;
  readonly avatarUrl: string | null;
  readonly company: CompanySummary | null;
}
