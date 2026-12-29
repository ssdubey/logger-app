import { MigrationError } from './errors';
import type { SqliteDatabaseConnection, SqliteExecutor } from './sqlite-executor';
import type { Migration } from '../migrations/types';

/**
 * Migration infrastructure table.
 *
 * This is not part of the application schema. Product tables are created
 * later by versioned application migrations.
 */
const CREATE_SCHEMA_MIGRATIONS_SQL = `
CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  applied_at TEXT NOT NULL
);
`;

interface AppliedMigrationRow {
  version: number;
  name: string;
}

export interface MigrationRunResult {
  readonly version: number;
  readonly appliedVersions: readonly number[];
}

export interface MigrationRunnerOptions {
  readonly now?: () => string;
}

/**
 * Expo SQLite exclusive transactions open a separate connection and do not
 * queue competing writers. Concurrent migration runs are therefore serialized
 * per database connection before any exclusive transaction begins.
 */
const migrationQueues = new WeakMap<SqliteDatabaseConnection, Promise<void>>();

function isPositiveInteger(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}

async function withMigrationQueue<T>(
  database: SqliteDatabaseConnection,
  task: () => Promise<T>,
): Promise<T> {
  const previous = migrationQueues.get(database) ?? Promise.resolve();
  let releaseQueue: () => void = () => undefined;
  const current = new Promise<void>((resolve) => {
    releaseQueue = resolve;
  });

  migrationQueues.set(
    database,
    previous.then(
      () => current,
      () => current,
    ),
  );

  await previous.catch(() => undefined);

  try {
    return await task();
  } finally {
    releaseQueue();
  }
}

/**
 * Validates migration definitions and returns them sorted by version.
 */
export function validateMigrations(migrations: readonly Migration[]): Migration[] {
  const versions = new Set<number>();

  for (const migration of migrations) {
    if (!isPositiveInteger(migration.version)) {
      throw new MigrationError(
        `Migration version must be a positive integer. Received: ${String(migration.version)}.`,
      );
    }

    if (typeof migration.name !== 'string' || migration.name.trim().length === 0) {
      throw new MigrationError(`Migration ${migration.version} must have a non-empty stable name.`);
    }

    if (typeof migration.up !== 'function') {
      throw new MigrationError(`Migration ${migration.version} must provide an up function.`);
    }

    if (versions.has(migration.version)) {
      throw new MigrationError(`Duplicate migration version ${migration.version}.`);
    }

    versions.add(migration.version);
  }

  const sorted = [...migrations].sort((left, right) => left.version - right.version);

  sorted.forEach((migration, index) => {
    const expectedVersion = index + 1;

    if (migration.version !== expectedVersion) {
      throw new MigrationError(
        `Missing earlier migration version ${expectedVersion}. Registered versions must be contiguous and start at 1.`,
      );
    }
  });

  return sorted;
}

async function ensureMetadataTable(database: SqliteExecutor): Promise<void> {
  await database.execAsync(CREATE_SCHEMA_MIGRATIONS_SQL);
}

async function readAppliedMigrations(database: SqliteExecutor): Promise<AppliedMigrationRow[]> {
  return database.getAllAsync<AppliedMigrationRow>(
    'SELECT version, name FROM schema_migrations ORDER BY version ASC;',
  );
}

function assertAppliedHistory(
  applied: readonly AppliedMigrationRow[],
  registered: readonly Migration[],
): void {
  const registeredByVersion = new Map(
    registered.map((migration) => [migration.version, migration]),
  );
  const supportedVersion = registered[registered.length - 1]?.version ?? 0;

  applied.forEach((row, index) => {
    const expectedVersion = index + 1;

    if (row.version !== expectedVersion) {
      throw new MigrationError(`Applied migration history is missing version ${expectedVersion}.`);
    }

    if (row.version > supportedVersion) {
      throw new MigrationError(
        `Database schema version ${row.version} is newer than the supported version ${supportedVersion}.`,
      );
    }

    const registeredMigration = registeredByVersion.get(row.version);

    if (!registeredMigration) {
      throw new MigrationError(
        `Database schema version ${row.version} is newer than the supported version ${supportedVersion}.`,
      );
    }

    if (registeredMigration.name !== row.name) {
      throw new MigrationError(
        `Applied migration ${row.version} is recorded as "${row.name}" but the application registers "${registeredMigration.name}".`,
      );
    }
  });
}

/**
 * Applies pending migrations in ascending version order.
 *
 * Each migration and its metadata insert run in one exclusive transaction.
 * Applied versions are re-read inside that transaction so a migration is
 * skipped if another caller has already recorded it. Concurrent calls on the
 * same connection are serialized because Expo SQLite exclusive transactions
 * do not queue competing writers.
 *
 * A failed migration is rolled back and is not recorded. Earlier successful
 * migrations remain applied. Re-running the runner skips versions already
 * present in `schema_migrations`.
 *
 * An empty migration list creates the metadata table and reports version 0.
 */
export async function runMigrations(
  database: SqliteDatabaseConnection,
  migrations: readonly Migration[],
  options: MigrationRunnerOptions = {},
): Promise<MigrationRunResult> {
  return withMigrationQueue(database, () => applyMigrations(database, migrations, options));
}

async function applyMigrations(
  database: SqliteDatabaseConnection,
  migrations: readonly Migration[],
  options: MigrationRunnerOptions,
): Promise<MigrationRunResult> {
  const registered = validateMigrations(migrations);
  const now = options.now ?? (() => new Date().toISOString());

  try {
    await ensureMetadataTable(database);

    const applied = await readAppliedMigrations(database);
    assertAppliedHistory(applied, registered);

    for (const migration of registered) {
      try {
        await database.withExclusiveTransactionAsync(async (txn) => {
          const appliedNow = await readAppliedMigrations(txn);
          assertAppliedHistory(appliedNow, registered);

          if (appliedNow.some((row) => row.version === migration.version)) {
            return;
          }

          const latestApplied = appliedNow[appliedNow.length - 1]?.version ?? 0;

          if (latestApplied !== migration.version - 1) {
            throw new MigrationError(
              `Cannot apply migration ${migration.version} because version ${migration.version - 1} is not applied.`,
            );
          }

          await migration.up(txn);
          await txn.runAsync(
            'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?);',
            [migration.version, migration.name, now()],
          );
        });
      } catch (error) {
        if (error instanceof MigrationError) {
          throw error;
        }

        throw new MigrationError(
          `Migration ${migration.version} (${migration.name}) failed and was rolled back.`,
          { cause: error },
        );
      }
    }

    const current = await readAppliedMigrations(database);
    const version = current[current.length - 1]?.version ?? 0;

    return {
      version,
      appliedVersions: current.map((row) => row.version),
    };
  } catch (error) {
    if (error instanceof MigrationError) {
      throw error;
    }

    throw new MigrationError('Failed to run database migrations.', { cause: error });
  }
}
