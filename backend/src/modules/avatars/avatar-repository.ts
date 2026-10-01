import type { Queryable } from '../../db/pool.js';
import type { UserRole } from '../auth/types.js';

export interface AvatarRepository {
  /** Current avatar URL of the user (students: profile photo, companies: user photo). */
  find(userId: string, role: UserRole): Promise<string | null>;
  /** Sets (or clears with null) the avatar URL. */
  set(userId: string, role: UserRole, avatarUrl: string | null): Promise<void>;
}

export function createAvatarRepository(db: Queryable): AvatarRepository {
  return {
    async find(userId, role) {
      const sql =
        role === 'student'
          ? 'SELECT avatar_url FROM student_profiles WHERE user_id = $1'
          : 'SELECT avatar_url FROM users WHERE id = $1';
      const { rows } = await db.query<{ avatar_url: string | null }>(sql, [userId]);
      return rows[0]?.avatar_url ?? null;
    },
    async set(userId, role, avatarUrl) {
      if (role === 'student') {
        await db.query(
          `INSERT INTO student_profiles (user_id, avatar_url) VALUES ($1, $2)
           ON CONFLICT (user_id) DO UPDATE SET avatar_url = EXCLUDED.avatar_url, updated_at = now()`,
          [userId, avatarUrl],
        );
        return;
      }
      await db.query('UPDATE users SET avatar_url = $2, updated_at = now() WHERE id = $1', [userId, avatarUrl]);
    },
  };
}
