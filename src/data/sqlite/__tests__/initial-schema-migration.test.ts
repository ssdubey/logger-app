import { runMigrations } from '../database/migration-runner';
import { initialSchemaMigration } from '../migrations/001_initial_schema';
import { migrations } from '../migrations';
import { FakeSqliteDatabase } from './fake-sqlite-database';

const APPLICATION_TABLES = [
  'categories',
  'activities',
  'tracking_fields',
  'activity_schedules',
  'schedule_date_exceptions',
  'daily_activity_entries',
  'daily_entry_field_snapshots',
  'sessions',
  'session_values',
  'targets',
  'daily_target_overrides',
  'shortcuts',
  'report_configurations',
  'undo_records',
  'app_settings',
] as const;

describe('initial schema migration', () => {
  const now = () => '2026-12-29T16:00:00.000Z';

  it('registers migration version 1 with a stable nonempty name', () => {
    expect(migrations).toHaveLength(1);
    expect(migrations[0]).toBe(initialSchemaMigration);
    expect(initialSchemaMigration.version).toBe(1);
    expect(initialSchemaMigration.name.trim().length).toBeGreaterThan(0);
    expect(initialSchemaMigration.name).toBe('initial_schema');
  });

  it('executes schema SQL through the supplied transaction handle', async () => {
    const database = new FakeSqliteDatabase();
    const transactionStatements: string[] = [];

    await initialSchemaMigration.up({
      execAsync: async (source) => {
        transactionStatements.push(source);
      },
      runAsync: async () => undefined,
      getFirstAsync: async () => null,
      getAllAsync: async () => [],
    });

    expect(transactionStatements.length).toBeGreaterThan(0);
    expect(database.statements).toEqual([]);

    for (const table of APPLICATION_TABLES) {
      expect(transactionStatements.some((sql) => sql.includes(`CREATE TABLE ${table}`))).toBe(true);
    }

    expect(transactionStatements.some((sql) => sql.includes('schema_migrations'))).toBe(false);
  });

  it('defines the numeric_milli storage constraint on every numeric table', async () => {
    // These assertions inspect the migration SQL only. They do not prove
    // that SQLite enforces the constraint at runtime.
    const transactionStatements: string[] = [];

    await initialSchemaMigration.up({
      execAsync: async (source) => {
        transactionStatements.push(source);
      },
      runAsync: async () => undefined,
      getFirstAsync: async () => null,
      getAllAsync: async () => [],
    });

    const numericConstraint =
      "numeric_milli IS NULL OR ( typeof(numeric_milli) = 'integer' AND numeric_milli BETWEEN -9000000000000000 AND 9000000000000000 )";

    for (const table of ['session_values', 'targets', 'daily_target_overrides']) {
      const definition = transactionStatements.find((sql) => sql.includes(`CREATE TABLE ${table}`));

      expect(definition).toBeDefined();
      expect(definition?.replace(/\s+/g, ' ')).toContain(numericConstraint);
    }
  });

  it('permits Boolean target values of 0 and 1 without hardcoding 1', async () => {
    // These assertions inspect the migration SQL only. They do not prove
    // that SQLite enforces the constraint at runtime.
    const transactionStatements: string[] = [];

    await initialSchemaMigration.up({
      execAsync: async (source) => {
        transactionStatements.push(source);
      },
      runAsync: async () => undefined,
      getFirstAsync: async () => null,
      getAllAsync: async () => [],
    });

    for (const table of ['targets', 'daily_target_overrides']) {
      const definition = transactionStatements
        .find((sql) => sql.includes(`CREATE TABLE ${table}`))
        ?.replace(/\s+/g, ' ');

      expect(definition).toBeDefined();
      expect(definition).toContain(
        "target_type = 'boolean' AND bool_target IS NOT NULL AND bool_target IN (0, 1)",
      );
      expect(definition).toContain('bool_target IN (0, 1)');
      expect(definition).not.toContain('bool_target = 1');
    }

    const sessionValues = transactionStatements
      .find((sql) => sql.includes('CREATE TABLE session_values'))
      ?.replace(/\s+/g, ' ');

    expect(sessionValues).toContain('bool_value IN (0, 1)');
  });

  it('records version 1 after the migration runner applies it', async () => {
    const database = new FakeSqliteDatabase();

    await expect(runMigrations(database, migrations, { now })).resolves.toEqual({
      version: 1,
      appliedVersions: [1],
    });
    expect(database.statements.some((sql) => sql.includes('CREATE TABLE categories'))).toBe(true);
  });

  it('does not reapply version 1 on a later run', async () => {
    const database = new FakeSqliteDatabase();

    await runMigrations(database, migrations, { now });
    await runMigrations(database, migrations, { now });

    expect(
      database.statements.filter((sql) => sql.includes('CREATE TABLE categories')).length,
    ).toBe(1);
    expect(database.getAppliedVersions()).toEqual([1]);
  });

  it('does not record version 1 when the migration fails', async () => {
    const database = new FakeSqliteDatabase();
    database.failOnSql = 'CREATE TABLE categories';

    await expect(runMigrations(database, migrations, { now })).rejects.toThrow();
    expect(database.getAppliedVersions()).toEqual([]);
  });
});
