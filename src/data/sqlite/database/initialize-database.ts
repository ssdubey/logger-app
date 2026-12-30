import { getLoggerDatabase } from './database-client';
import { configureSqliteConnection } from './database-initialization';
import { createLoggerSqliteConnection } from './exclusive-transaction';
import { runMigrations, type MigrationRunResult } from './migration-runner';
import { migrations } from '../migrations';
import type { SqliteDatabaseConnection } from './sqlite-executor';

export interface InitializedDatabase {
  readonly database: SqliteDatabaseConnection;
  readonly schemaVersion: number;
}

/**
 * Opens the Logger database, configures the connection, and applies
 * pending migrations.
 *
 * Repeated calls reuse the same connection and do not reapply successful
 * migrations. Application tables are created only by registered migrations.
 * Exclusive transactions use a separately opened connection that enables
 * foreign keys before `BEGIN`.
 */
export async function initializeLoggerDatabase(): Promise<InitializedDatabase> {
  const database = await getLoggerDatabase();
  const connection = createLoggerSqliteConnection(database);

  await configureSqliteConnection(connection);

  const result: MigrationRunResult = await runMigrations(connection, migrations);

  return {
    database: connection,
    schemaVersion: result.version,
  };
}
