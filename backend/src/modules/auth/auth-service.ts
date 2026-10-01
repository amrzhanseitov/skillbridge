import type { AppConfig } from '../../config.js';
import type { Db } from '../../db/pool.js';
import { withTransaction } from '../../db/pool.js';
import { AppError, conflict } from '../../lib/errors.js';
import type { LoginInput, RegisterInput } from './auth-schemas.js';
import { hashPassword, verifyPassword } from './password.js';
import { createSessionRepository } from './session-repository.js';
import { generateSessionToken, hashSessionToken, sessionExpiry } from './session-token.js';
import type { AuthUser } from './types.js';
import { createUserRepository } from './user-repository.js';

const INVALID_CREDENTIALS = 'Invalid email or password';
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
  userForToken(token: string): Promise<AuthUser | null>;
}

export function createAuthService(db: Db, config: AppConfig): AuthService {
  const sessions = createSessionRepository(db);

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

    async userForToken(token) {
      return sessions.findActiveUser(hashSessionToken(token));
    },
  };
}
