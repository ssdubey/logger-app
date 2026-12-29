import type { SqliteExecutor } from '../database/sqlite-executor';

/**
 * One immutable, forward-only schema migration.
 *
 * `up` receives the exclusive-transaction handle. Queries must use that
 * handle so they participate in the migration transaction.
 */
export interface Migration {
  readonly version: number;
  readonly name: string;
  readonly up: (database: SqliteExecutor) => Promise<void>;
}
