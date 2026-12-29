import { MigrationError } from '../database/errors';
import { runMigrations, validateMigrations } from '../database/migration-runner';
import type { Migration } from '../migrations/types';
import { FakeSqliteDatabase } from './fake-sqlite-database';

function migration(
  version: number,
  name: string,
  up: Migration['up'] = async () => undefined,
): Migration {
  return { version, name, up };
}

describe('validateMigrations', () => {
  it('accepts an empty migration list', () => {
    expect(validateMigrations([])).toEqual([]);
  });

  it('sorts migrations by ascending version', () => {
    const sorted = validateMigrations([migration(2, 'second'), migration(1, 'first')]);

    expect(sorted.map((item) => item.version)).toEqual([1, 2]);
  });

  it('rejects duplicate versions', () => {
    expect(() => validateMigrations([migration(1, 'one'), migration(1, 'again')])).toThrow(
      MigrationError,
    );
  });

  it.each([0, -1, 1.5])('rejects invalid version %s', (version) => {
    expect(() => validateMigrations([migration(version, 'invalid')])).toThrow(MigrationError);
  });

  it.each(['', '   '])('rejects invalid name %j', (name) => {
    expect(() => validateMigrations([migration(1, name)])).toThrow(MigrationError);
  });

  it('rejects a missing earlier migration', () => {
    expect(() => validateMigrations([migration(2, 'second')])).toThrow(MigrationError);
  });
});

describe('runMigrations', () => {
  const now = () => '2026-12-29T12:00:00.000Z';

  it('creates metadata infrastructure and reports version zero for an empty list', async () => {
    const database = new FakeSqliteDatabase();

    await expect(runMigrations(database, [], { now })).resolves.toEqual({
      version: 0,
      appliedVersions: [],
    });
    expect(database.hasMetadataTable()).toBe(true);
  });

  it('creates the metadata table idempotently', async () => {
    const database = new FakeSqliteDatabase();

    await runMigrations(database, [], { now });
    await runMigrations(database, [], { now });

    expect(
      database.statements.filter((sql) =>
        sql.includes('CREATE TABLE IF NOT EXISTS schema_migrations'),
      ).length,
    ).toBe(2);
    expect(database.hasMetadataTable()).toBe(true);
  });

  it('executes migrations in ascending version order regardless of registration order', async () => {
    const database = new FakeSqliteDatabase();
    const order: number[] = [];

    await runMigrations(
      database,
      [
        migration(2, 'second', async () => {
          order.push(2);
        }),
        migration(1, 'first', async () => {
          order.push(1);
        }),
      ],
      { now },
    );

    expect(order).toEqual([1, 2]);
    expect(database.getAppliedVersions()).toEqual([1, 2]);
  });

  it('applies each migration exactly once across repeated runs', async () => {
    const database = new FakeSqliteDatabase();
    let runs = 0;

    const migrations = [
      migration(1, 'first', async () => {
        runs += 1;
      }),
    ];

    await runMigrations(database, migrations, { now });
    await runMigrations(database, migrations, { now });

    expect(runs).toBe(1);
    expect(database.getAppliedVersions()).toEqual([1]);
  });

  it('rejects a database schema version newer than the application supports', async () => {
    const database = new FakeSqliteDatabase();
    database.seedApplied([
      { version: 1, name: 'first', applied_at: now() },
      { version: 2, name: 'second', applied_at: now() },
    ]);

    await expect(runMigrations(database, [migration(1, 'first')], { now })).rejects.toBeInstanceOf(
      MigrationError,
    );
  });

  it('detects a missing earlier applied migration', async () => {
    const database = new FakeSqliteDatabase();
    database.seedApplied([{ version: 2, name: 'second', applied_at: now() }]);

    await expect(
      runMigrations(database, [migration(1, 'first'), migration(2, 'second')], { now }),
    ).rejects.toBeInstanceOf(MigrationError);
  });

  it('does not record a migration whose SQL fails', async () => {
    const database = new FakeSqliteDatabase();

    await expect(
      runMigrations(
        database,
        [
          migration(1, 'broken', async () => {
            throw new Error('migration SQL failed');
          }),
        ],
        { now },
      ),
    ).rejects.toBeInstanceOf(MigrationError);

    expect(database.getAppliedVersions()).toEqual([]);
  });

  it('rolls back a failed migration', async () => {
    const database = new FakeSqliteDatabase();

    await expect(
      runMigrations(
        database,
        [
          migration(1, 'broken', async (txn) => {
            await txn.execAsync('CREATE TABLE temp_partial (id INTEGER);');
            throw new Error('failed after partial work');
          }),
        ],
        { now },
      ),
    ).rejects.toBeInstanceOf(MigrationError);

    expect(database.getAppliedVersions()).toEqual([]);
    expect(database.hasMetadataTable()).toBe(true);
  });

  it('keeps earlier successful migrations when a later migration fails', async () => {
    const database = new FakeSqliteDatabase();

    await expect(
      runMigrations(
        database,
        [
          migration(1, 'first'),
          migration(2, 'second', async () => {
            throw new Error('second failed');
          }),
        ],
        { now },
      ),
    ).rejects.toBeInstanceOf(MigrationError);

    expect(database.getAppliedVersions()).toEqual([1]);
  });

  it('retries a previously failed migration on a later run', async () => {
    const database = new FakeSqliteDatabase();
    let attempts = 0;

    const migrations = [
      migration(1, 'first'),
      migration(2, 'second', async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error('transient failure');
        }
      }),
    ];

    await expect(runMigrations(database, migrations, { now })).rejects.toBeInstanceOf(
      MigrationError,
    );
    await expect(runMigrations(database, migrations, { now })).resolves.toEqual({
      version: 2,
      appliedVersions: [1, 2],
    });
    expect(attempts).toBe(2);
  });

  it('writes migration metadata inside the same exclusive transaction', async () => {
    const database = new FakeSqliteDatabase();

    await runMigrations(database, [migration(1, 'first')], { now });

    expect(database.metadataInsertedInTransaction).toBe(true);
    expect(database.getAppliedVersions()).toEqual([1]);
  });

  it('applies each migration exactly once when runner calls overlap', async () => {
    const database = new FakeSqliteDatabase();
    let firstRuns = 0;
    let secondRuns = 0;

    const migrations = [
      migration(1, 'first', async () => {
        firstRuns += 1;
        await Promise.resolve();
      }),
      migration(2, 'second', async () => {
        secondRuns += 1;
        await Promise.resolve();
      }),
    ];

    const [firstResult, secondResult] = await Promise.all([
      runMigrations(database, migrations, { now }),
      runMigrations(database, migrations, { now }),
    ]);

    expect(firstRuns).toBe(1);
    expect(secondRuns).toBe(1);
    expect(firstResult).toEqual({ version: 2, appliedVersions: [1, 2] });
    expect(secondResult).toEqual({ version: 2, appliedVersions: [1, 2] });
    expect(database.getAppliedVersions()).toEqual([1, 2]);
  });
});
