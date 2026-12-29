import { DatabaseInitializationError } from './errors';
import type { SqliteExecutor } from './sqlite-executor';

interface ForeignKeysRow {
  foreign_keys: number;
}

interface JournalModeRow {
  journal_mode: string;
}

/**
 * Enables and verifies connection-level SQLite configuration.
 *
 * Foreign-key enforcement is per connection and is off by default.
 * WAL is requested where the runtime supports it, then verified.
 *
 * This does not create application tables.
 */
export async function configureSqliteConnection(database: SqliteExecutor): Promise<void> {
  try {
    await database.execAsync('PRAGMA foreign_keys = ON;');

    const foreignKeys = await database.getFirstAsync<ForeignKeysRow>('PRAGMA foreign_keys;');

    if (foreignKeys?.foreign_keys !== 1) {
      throw new DatabaseInitializationError(
        'SQLite foreign-key enforcement could not be enabled on this connection.',
      );
    }

    const journalMode = await database.getFirstAsync<JournalModeRow>('PRAGMA journal_mode = WAL;');
    const mode = journalMode?.journal_mode.toLowerCase();

    if (mode !== 'wal') {
      throw new DatabaseInitializationError(
        `SQLite WAL journal mode could not be enabled. Current mode: ${journalMode?.journal_mode ?? 'unknown'}.`,
      );
    }
  } catch (error) {
    if (error instanceof DatabaseInitializationError) {
      throw error;
    }

    throw new DatabaseInitializationError('Failed to configure the SQLite connection.', {
      cause: error,
    });
  }
}
