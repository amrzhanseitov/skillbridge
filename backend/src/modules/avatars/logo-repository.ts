import type { Queryable } from '../../db/pool.js';

export interface LogoSwap {
  /** The logo URL the company had before this write (null when it had none). */
  readonly previous: string | null;
}

export interface LogoRepository {
  /**
   * Sets (or clears with null) `companies.logo_url` and returns the previous value in the same statement: the row is
   * locked first, so two concurrent uploads each learn the URL they replaced and no old file is left behind.
   * Resolves to null when the company does not exist.
   */
  swap(companyId: string, logoUrl: string | null): Promise<LogoSwap | null>;
}

export function createLogoRepository(db: Queryable): LogoRepository {
  return {
    async swap(companyId, logoUrl) {
      const { rows } = await db.query<{ previous_logo_url: string | null }>(
        `WITH previous AS (SELECT id, logo_url FROM companies WHERE id = $1 FOR UPDATE)
         UPDATE companies c SET logo_url = $2, updated_at = now()
         FROM previous WHERE c.id = previous.id
         RETURNING previous.logo_url AS previous_logo_url`,
        [companyId, logoUrl],
      );
      const row = rows[0];
      return row ? { previous: row.previous_logo_url } : null;
    },
  };
}
