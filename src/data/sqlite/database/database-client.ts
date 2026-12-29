import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import { DatabaseInitializationError } from './errors';
import type { SqliteDatabaseConnection } from './sqlite-executor';

/**
 * Stable on-device filename for the Logger SQLite database.
 */
export const LOGGER_DATABASE_NAME = 'logger.db';

let connection: SQLiteDatabase | null = null;
let opening: Promise<SQLiteDatabase> | null = null;

/**
 * Opens the Logger database, or returns the existing connection.
 *
 * Concurrent callers share one in-flight open. The connection is not
 * configured here; call `initializeLoggerDatabase` for pragmas and migrations.
 */
export async function getLoggerDatabase(): Promise<SQLiteDatabase> {
  if (connection) {
    return connection;
  }

  if (!opening) {
    opening = openDatabaseAsync(LOGGER_DATABASE_NAME)
      .then((database) => {
        connection = database;
        return database;
      })
      .catch((error: unknown) => {
        opening = null;
        throw new DatabaseInitializationError(
          `Failed to open SQLite database "${LOGGER_DATABASE_NAME}".`,
          { cause: error },
        );
      });
  }

  return opening;
}

/**
 * Closes the shared Logger database connection, if one is open.
 */
export async function closeLoggerDatabase(): Promise<void> {
  const database = connection ?? (opening ? await opening : null);

  connection = null;
  opening = null;

  if (!database) {
    return;
  }

  try {
    await database.closeAsync();
  } catch (error) {
    throw new DatabaseInitializationError('Failed to close the SQLite database.', {
      cause: error,
    });
  }
}

/**
 * Narrows the Expo SQLite handle to the query surface used by this layer.
 */
export function asSqliteConnection(database: SQLiteDatabase): SqliteDatabaseConnection {
  return database;
}
