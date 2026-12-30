import type { Repositories, TransactionRunner } from '../../../services/application';
import { createAsyncQueue } from '../database/async-queue';
import { initializeLoggerDatabase } from '../database/initialize-database';
import { createSqliteRepositories } from '../repositories/create-sqlite-repositories';

/**
 * Exclusive SQLite transactions open a separate connection and do not queue
 * competing writers. Independent application transactions are therefore
 * serialized on the shared Logger database.
 *
 * Nested `run()` calls are unsupported. A nested call would wait for the
 * outer transaction to finish and deadlock. Nesting is not detected at
 * runtime.
 */
const enqueueExpoTransaction = createAsyncQueue();

/**
 * Production transaction adapter for Expo SQLite.
 *
 * Exclusive transactions open a separate connection, enable foreign keys,
 * then `BEGIN IMMEDIATE`. Repositories are built from that transaction
 * connection only.
 */
export class ExpoSqliteTransactionRunner implements TransactionRunner {
  async run<T>(operation: (repositories: Repositories) => Promise<T>): Promise<T> {
    return enqueueExpoTransaction(async () => {
      const { database } = await initializeLoggerDatabase();
      let result: T | undefined;
      let completed = false;

      await database.withExclusiveTransactionAsync(async (transaction) => {
        const repositories = createSqliteRepositories(transaction);
        result = await operation(repositories);
        completed = true;
      });

      if (!completed) {
        throw new Error('The transaction completed without producing a result.');
      }

      return result as T;
    });
  }
}
