/** Response envelope and auth DTOs (unchanged in v0.0.2). */

// ---------- envelope ----------
export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'BAD_ORIGIN'
  | 'INTERNAL_ERROR'
  /** The API could not start (e.g. its database is unreachable), or the AI assistant is unavailable; retry shortly. */
  | 'SERVICE_UNAVAILABLE';

export interface FieldIssue {
  readonly field: string;
  readonly message: string;
}

export interface PageMeta {
  readonly total: number;
  readonly page: number;
  readonly limit: number;
}

export type ApiEnvelope<T> =
  | { readonly success: true; readonly data: T; readonly error: null; readonly meta?: PageMeta }
  | {
      readonly success: false;
      readonly data: null;
      readonly error: { readonly code: ErrorCode; readonly message: string; readonly details?: FieldIssue[] };
    };

// ---------- auth ----------
export type UserRole = 'student' | 'company';

export interface AuthUser {
  readonly id: string;
  readonly email: string;
  readonly fullName: string;
  readonly role: UserRole;
  readonly avatarUrl: string | null;
  readonly company: { readonly id: string; readonly name: string } | null;
}

export interface RegisterInput {
  readonly fullName: string;
  readonly email: string;
  readonly password: string;
  readonly role: UserRole;
  /** Required when role === 'company'. */
  readonly companyName?: string;
}

export interface LoginInput {
  readonly email: string;
  readonly password: string;
}

/** POST /api/auth/password (deploy): the new password follows the register rules (8–128) and must differ. */
export interface ChangePasswordInput {
  readonly currentPassword: string;
  readonly newPassword: string;
}

/** POST /api/auth/password and /api/auth/logout-others: how many other sessions were signed out. */
export interface SignedOutSessions {
  readonly signedOutSessions: number;
}
