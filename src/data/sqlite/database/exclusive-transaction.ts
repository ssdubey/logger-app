import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import { createAsyncQueue } from './async-queue';
import { LOGGER_DATABASE_NAME } from './database-client';
import { configureSqliteConnection } from './database-initialization';
import type { SqliteDatabaseConnection, SqliteExecutor } from './sqlite-executor';

/**
 * Expo `withExclusiveTransactionAsync` opens a new connection and issues
 * `BEGIN` before the caller can enable foreign keys. SQLite ignores
 * `PRAGMA foreign_keys` after a transaction has started, so Logger opens
 * and configures its own exclusive connection instead.
 */
const enqueueExclusiveTransaction = createAsyncQueue();

export async function withConfiguredExclusiveTransactionAsync(
  task: (txn: SqliteExecutor) => Promise<void>,
): Promise<void> {
  return enqueueExclusiveTransaction(async () => {
    const database = await openDatabaseAsync(LOGGER_DATABASE_NAME, { useNewConnection: true });
    const connection = asQueryConnection(database);

    try {
      await configureSqliteConnection(connection);
      await connection.execAsync('BEGIN IMMEDIATE;');

      try {
        await task(connection);
        await connection.execAsync('COMMIT;');
      } catch (error) {
        try {
          await connection.execAsync('ROLLBACK;');
        } catch {
          // SQLite may already have rolled back; preserve the original error.
        }

        throw error;
      }
    } finally {
      await database.closeAsync();
    }
  });
}

/**
 * Production query surface whose exclusive transactions use a connection
 * that already has foreign-key enforcement enabled.
 */
export function createLoggerSqliteConnection(database: SQLiteDatabase): SqliteDatabaseConnection {
  return {
    execAsync: (source) => database.execAsync(source),
    runAsync: (source, params) => database.runAsync(source, params),
    getFirstAsync: (source, params) =>
      params === undefined
        ? database.getFirstAsync(source)
        : database.getFirstAsync(source, params),
    getAllAsync: (source, params) =>
      params === undefined ? database.getAllAsync(source) : database.getAllAsync(source, params),
    closeAsync: () => database.closeAsync(),
    withExclusiveTransactionAsync: (task) => withConfiguredExclusiveTransactionAsync(task),
  };
}

function asQueryConnection(database: SQLiteDatabase): SqliteExecutor {
  return {
    execAsync: (source) => database.execAsync(source),
    runAsync: (source, params) => database.runAsync(source, params),
    getFirstAsync: (source, params) =>
      params === undefined
        ? database.getFirstAsync(source)
        : database.getFirstAsync(source, params),
    getAllAsync: (source, params) =>
      params === undefined ? database.getAllAsync(source) : database.getAllAsync(source, params),
  };
}
