import type { SQLiteBindParams } from 'expo-sqlite';

/**
 * Minimal query surface used by database initialization and migrations.
 *
 * Expo SQLite's `SQLiteDatabase` and the exclusive-transaction handle both
 * provide these methods. The exclusive-transaction class itself is not
 * exported by `expo-sqlite`.
 */
export interface SqliteExecutor {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params: SQLiteBindParams): Promise<unknown>;
  getFirstAsync<T>(source: string, params?: SQLiteBindParams): Promise<T | null>;
  getAllAsync<T>(source: string, params?: SQLiteBindParams): Promise<T[]>;
}

export interface SqliteDatabaseConnection extends SqliteExecutor {
  closeAsync(): Promise<void>;
  withExclusiveTransactionAsync(task: (txn: SqliteExecutor) => Promise<void>): Promise<void>;
}
