/** Mirror of `frontend/src/api/contract/common.ts` (only what the domain DTOs need). */

export type UserRole = 'student' | 'company';

export interface ChangePasswordInput {
  readonly currentPassword: string;
  readonly newPassword: string;
}

export interface SignedOutSessions {
  readonly signedOutSessions: number;
}
