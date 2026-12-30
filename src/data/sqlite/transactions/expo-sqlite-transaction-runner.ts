import type { Repositories, TransactionRunner } from '../../../services/application';
import { createAsyncQueue } from '../database/async-queue';
import { initializeLoggerDatabase } from '../database/initialize-database';
import { createSqliteRepositories } from '../repositories/create-sqlite-repositories';

/**
 * Exclusive SQLite transactions open a separate connection and do not queue
 * competing writers. Independent application transactions are therefore
 * serialized on the shared Logger database.
 *
 * Nested `run()` calls are unsupported. Synchronous re-entry inside an active
 * transaction callback is rejected at runtime; async nesting after an `await`
 * cannot be reliably distinguished from independent concurrent calls without
 * async context propagation (not available in Hermes/React Native) and would
 * deadlock waiting on the transaction queue.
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
  private inOperationCallback = false;

  async run<T>(operation: (repositories: Repositories) => Promise<T>): Promise<T> {
    if (this.inOperationCallback) {
      throw new Error('Nested transactions are not supported.');
    }

    return enqueueExpoTransaction(async () => {
      const { database } = await initializeLoggerDatabase();
      let result: T | undefined;
      let completed = false;

      await database.withExclusiveTransactionAsync(async (transaction) => {
        const repositories = createSqliteRepositories(transaction);
        let operationPromise: Promise<T>;

        this.inOperationCallback = true;
        try {
          operationPromise = operation(repositories);
        } finally {
          this.inOperationCallback = false;
        }

        result = await operationPromise;
        completed = true;
      });

      if (!completed) {
        throw new Error('The transaction completed without producing a result.');
      }

      return result as T;
    });
  }
}
