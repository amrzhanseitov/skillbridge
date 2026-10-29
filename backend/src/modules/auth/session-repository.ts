import type { Queryable } from '../../db/pool.js';
import type { AuthUser } from './types.js';
import { USER_SELECT, toAuthUser } from './user-repository.js';

export interface SessionRepository {
  create(tokenHash: string, userId: string, expiresAt: Date): Promise<void>;
  findActiveUser(tokenHash: string): Promise<AuthUser | null>;
  delete(tokenHash: string): Promise<void>;
  /** Signs the user out everywhere except the session `keepTokenHash`; resolves to how many sessions ended. */
  deleteOthers(userId: string, keepTokenHash: string): Promise<number>;
  deleteExpired(): Promise<number>;
}

export function createSessionRepository(db: Queryable): SessionRepository {
  return {
    async create(tokenHash, userId, expiresAt) {
      await db.query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)', [
        tokenHash,
        userId,
        expiresAt,
      ]);
    },
    async findActiveUser(tokenHash) {
      const { rows } = await db.query(
        `${USER_SELECT}
         JOIN sessions s ON s.user_id = u.id
         WHERE s.token_hash = $1 AND s.expires_at > now()`,
        [tokenHash],
      );
      return rows[0] ? toAuthUser(rows[0]) : null;
    },
    async delete(tokenHash) {
      await db.query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash]);
    },
    async deleteOthers(userId, keepTokenHash) {
      const { rowCount } = await db.query('DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2', [
        userId,
        keepTokenHash,
      ]);
      return rowCount ?? 0;
    },
    async deleteExpired() {
      const { rowCount } = await db.query('DELETE FROM sessions WHERE expires_at <= now()');
      return rowCount ?? 0;
    },
  };
}
