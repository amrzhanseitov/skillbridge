import { describe, expect, it } from 'vitest';
import {
  adminUrlFor,
  assertDemoSeedAllowed,
  assertResettable,
  databaseNameOf,
  ensureDatabaseExists,
} from '../src/db/admin.js';

const TEST_DB_URL = process.env.DATABASE_URL ?? 'postgres://localhost:5432/skillbridge_test';

describe('database administration helpers', () => {
  it('extracts the database name and validates it as an identifier', () => {
    expect(databaseNameOf('postgres://localhost:5432/skillbridge')).toBe('skillbridge');
    expect(databaseNameOf('postgres://user:pw@db.example.com/skillbridge_test?sslmode=disable')).toBe('skillbridge_test');
    expect(() => databaseNameOf('postgres://localhost:5432/bad-name;drop')).toThrow(/database name/i);
    expect(() => databaseNameOf('postgres://localhost:5432/')).toThrow(/database name/i);
  });

  it('points the admin connection at the postgres maintenance database', () => {
    const admin = new URL(adminUrlFor('postgres://me:secret@localhost:5432/skillbridge?sslmode=disable'));
    expect(admin.pathname).toBe('/postgres');
    expect(admin.username).toBe('me');
    expect(admin.searchParams.get('sslmode')).toBe('disable');
  });

  it('only allows resetting the dev database or *_test databases outside production', () => {
    expect(() => assertResettable('skillbridge', 'development')).not.toThrow();
    expect(() => assertResettable('skillbridge_test', 'test')).not.toThrow();
    expect(() => assertResettable('customers', 'development')).toThrow(/refusing/i);
    expect(() => assertResettable('skillbridge_prod', 'development')).toThrow(/refusing/i);
    expect(() => assertResettable('skillbridge', 'production')).toThrow(/refusing/i);
  });

  it('never allows seeding the shared-password demo accounts in production', () => {
    expect(() => assertDemoSeedAllowed('development')).not.toThrow();
    expect(() => assertDemoSeedAllowed('test')).not.toThrow();
    expect(() => assertDemoSeedAllowed('production')).toThrow(/refusing/i);
    expect(() => assertDemoSeedAllowed('production', true)).not.toThrow();
  });

  it('ensureDatabaseExists is a no-op for an existing database', async () => {
    await expect(ensureDatabaseExists(TEST_DB_URL)).resolves.toBe(false);
  });
});
