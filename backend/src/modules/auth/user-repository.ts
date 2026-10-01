import type { Queryable } from '../../db/pool.js';
import type { AuthUser, UserRole } from './types.js';

interface UserRow {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  password_hash: string;
  avatar_url: string | null;
  company_id: string | null;
  company_name: string | null;
}

export const USER_SELECT = `
  SELECT u.id, u.email, u.full_name, u.role, u.password_hash,
         COALESCE(sp.avatar_url, u.avatar_url) AS avatar_url, c.id AS company_id, c.name AS company_name
  FROM users u
  LEFT JOIN student_profiles sp ON sp.user_id = u.id
  LEFT JOIN companies c ON c.owner_id = u.id`;

export function toAuthUser(row: UserRow): AuthUser {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    avatarUrl: row.avatar_url,
    company: row.company_id && row.company_name ? { id: row.company_id, name: row.company_name } : null,
  };
}

export interface NewUser {
  readonly email: string;
  readonly passwordHash: string;
  readonly fullName: string;
  readonly role: UserRole;
}

export interface UserWithSecret {
  readonly user: AuthUser;
  readonly passwordHash: string;
}

export interface UserRepository {
  findByEmail(email: string): Promise<UserWithSecret | null>;
  findById(id: string): Promise<AuthUser | null>;
  emailExists(email: string): Promise<boolean>;
  create(input: NewUser): Promise<string>;
  createStudentProfile(userId: string): Promise<void>;
  createCompany(ownerId: string, name: string): Promise<void>;
}

export function createUserRepository(db: Queryable): UserRepository {
  return {
    async findByEmail(email) {
      const { rows } = await db.query<UserRow>(`${USER_SELECT} WHERE lower(u.email) = lower($1)`, [email]);
      const row = rows[0];
      return row ? { user: toAuthUser(row), passwordHash: row.password_hash } : null;
    },
    async findById(id) {
      const { rows } = await db.query<UserRow>(`${USER_SELECT} WHERE u.id = $1`, [id]);
      return rows[0] ? toAuthUser(rows[0]) : null;
    },
    async emailExists(email) {
      const { rowCount } = await db.query('SELECT 1 FROM users WHERE lower(email) = lower($1)', [email]);
      return (rowCount ?? 0) > 0;
    },
    async create(input) {
      const { rows } = await db.query<{ id: string }>(
        `INSERT INTO users (email, password_hash, full_name, role) VALUES (lower($1), $2, $3, $4) RETURNING id`,
        [input.email, input.passwordHash, input.fullName, input.role],
      );
      const id = rows[0]?.id;
      if (!id) throw new Error('User insert returned no id');
      return id;
    },
    async createStudentProfile(userId) {
      await db.query('INSERT INTO student_profiles (user_id) VALUES ($1)', [userId]);
    },
    async createCompany(ownerId, name) {
      await db.query('INSERT INTO companies (owner_id, name) VALUES ($1, $2)', [ownerId, name]);
    },
  };
}
