import type { Repositories, TransactionRunner } from '../../../services/application';
import { asSqliteConnection } from '../database/database-client';
import { initializeLoggerDatabase } from '../database/initialize-database';
import { createSqliteRepositories } from '../repositories/create-sqlite-repositories';

/**
 * Production transaction adapter for Expo SQLite.
 *
 * `withExclusiveTransactionAsync` opens a separate connection, issues
 * `BEGIN` before the callback, and commits or rolls back afterwards.
 * Repositories are built from that transaction connection only.
 */
export class ExpoSqliteTransactionRunner implements TransactionRunner {
  private active = false;

  async run<T>(operation: (repositories: Repositories) => Promise<T>): Promise<T> {
    if (this.active) {
      throw new Error('Nested transactions are not supported.');
    }

    this.active = true;

    try {
      const { database } = await initializeLoggerDatabase();
      let result: T | undefined;
      let completed = false;

      await database.withExclusiveTransactionAsync(async (transaction) => {
        const repositories = createSqliteRepositories(asSqliteConnection(transaction));
        result = await operation(repositories);
        completed = true;
      });

      if (!completed) {
        throw new Error('The transaction completed without producing a result.');
      }

      return result as T;
    } finally {
      this.active = false;
    }
  }
}
