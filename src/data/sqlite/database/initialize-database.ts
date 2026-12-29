import { asSqliteConnection, getLoggerDatabase } from './database-client';
import { configureSqliteConnection } from './database-initialization';
import { runMigrations, type MigrationRunResult } from './migration-runner';
import { migrations } from '../migrations';
import type { SQLiteDatabase } from 'expo-sqlite';

export interface InitializedDatabase {
  readonly database: SQLiteDatabase;
  readonly schemaVersion: number;
}

/**
 * Opens the Logger database, configures the connection, and applies
 * pending migrations.
 *
 * Repeated calls reuse the same connection and do not reapply successful
 * migrations. Application tables are created only by registered migrations.
 */
export async function initializeLoggerDatabase(): Promise<InitializedDatabase> {
  const database = await getLoggerDatabase();
  const connection = asSqliteConnection(database);

  await configureSqliteConnection(connection);

  const result: MigrationRunResult = await runMigrations(connection, migrations);

  return {
    database,
    schemaVersion: result.version,
  };
}
