import type { AppConfig } from '../../config.js';
import type { Db } from '../../db/pool.js';
import { withTransaction } from '../../db/pool.js';
import { AppError, conflict, forbidden, unauthorized, validationError } from '../../lib/errors.js';
import type { ChangePasswordInput, LoginInput, RegisterInput } from './auth-schemas.js';
import { hashPassword, verifyPassword } from './password.js';
import { createSessionRepository } from './session-repository.js';
import { generateSessionToken, hashSessionToken, sessionExpiry } from './session-token.js';
import type { AuthUser } from './types.js';
import { createUserRepository, type UserCredentials } from './user-repository.js';

const INVALID_CREDENTIALS = 'Invalid email or password';
const WRONG_CURRENT_PASSWORD = 'Current password is incorrect';
const SHARED_DEMO_ACCOUNT = 'This is a shared demo account, so its password and sessions cannot be changed';
// Verifying against a throwaway hash keeps response time similar for unknown emails.
const DUMMY_HASH_PROMISE = hashPassword('dummy-password-for-timing');

export interface SignedIn {
  readonly user: AuthUser;
  readonly token: string;
}

export interface AuthService {
  register(input: RegisterInput): Promise<SignedIn>;
  login(input: LoginInput): Promise<SignedIn>;
  logout(tokenHash: string): Promise<void>;
  /**
   * Replaces the password after checking the current one (a 400 field error on `currentPassword` otherwise) and
   * signs out every other session, so a leaked password stops working everywhere. Resolves to the sessions ended.
   * Shared demo accounts get a 403 here and in `logoutOthers`: one visitor must not lock the others out.
   */
  changePassword(userId: string, keepTokenHash: string, input: ChangePasswordInput): Promise<number>;
  /** Ends every session of the user except `keepTokenHash`; resolves to how many ended. */
  logoutOthers(userId: string, keepTokenHash: string): Promise<number>;
  userForToken(token: string): Promise<AuthUser | null>;
}

export function createAuthService(db: Db, config: AppConfig): AuthService {
  const sessions = createSessionRepository(db);

  /** The user's credentials; 403 for shared demo accounts. */
  async function ownAccount(userId: string): Promise<UserCredentials> {
    const credentials = await createUserRepository(db).credentialsOf(userId);
    if (!credentials) throw unauthorized();
    if (credentials.isDemo) throw forbidden(SHARED_DEMO_ACCOUNT);
    return credentials;
  }

  async function startSession(userId: string, user: AuthUser): Promise<SignedIn> {
    const token = generateSessionToken();
    await sessions.create(hashSessionToken(token), userId, sessionExpiry(config));
    return { user, token };
  }

  return {
    async register(input) {
      const passwordHash = await hashPassword(input.password);
      const user = await withTransaction(db, async (client) => {
        const users = createUserRepository(client);
        if (await users.emailExists(input.email)) throw conflict('An account with this email already exists');
        const id = await users.create({
          email: input.email,
          passwordHash,
          fullName: input.fullName,
          role: input.role,
        });
        if (input.role === 'company') await users.createCompany(id, input.companyName ?? input.fullName);
        else await users.createStudentProfile(id);
        const created = await users.findById(id);
        if (!created) throw new Error('Registered user could not be loaded');
        return created;
      }).catch((err: unknown) => {
        // Two concurrent registrations can both pass the existence check; the unique index decides.
        if (typeof err === 'object' && err && 'code' in err && err.code === '23505') {
          throw conflict('An account with this email already exists');
        }
        throw err;
      });
      return startSession(user.id, user);
    },

    async login(input) {
      const found = await createUserRepository(db).findByEmail(input.email);
      const valid = await verifyPassword(input.password, found?.passwordHash ?? (await DUMMY_HASH_PROMISE));
      if (!found || !valid) throw new AppError(401, 'UNAUTHORIZED', INVALID_CREDENTIALS);
      return startSession(found.user.id, found.user);
    },

    async logout(tokenHash) {
      await sessions.delete(tokenHash);
    },

    async changePassword(userId, keepTokenHash, input) {
      const { passwordHash: stored } = await ownAccount(userId);
      if (!(await verifyPassword(input.currentPassword, stored))) {
        throw validationError(WRONG_CURRENT_PASSWORD, [{ field: 'currentPassword', message: WRONG_CURRENT_PASSWORD }]);
      }
      const passwordHash = await hashPassword(input.newPassword);
      return withTransaction(db, async (client) => {
        await createUserRepository(client).setPasswordHash(userId, passwordHash);
        return createSessionRepository(client).deleteOthers(userId, keepTokenHash);
      });
    },

    async logoutOthers(userId, keepTokenHash) {
      await ownAccount(userId);
      return sessions.deleteOthers(userId, keepTokenHash);
    },

    async userForToken(token) {
      return sessions.findActiveUser(hashSessionToken(token));
    },
  };
}
