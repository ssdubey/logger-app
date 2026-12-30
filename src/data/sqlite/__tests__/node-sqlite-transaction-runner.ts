import type { Repositories, TransactionRunner } from '../../../services/application';
import { createSqliteRepositories } from '../repositories/create-sqlite-repositories';
import type { NodeSqliteConnection } from './node-sqlite-connection';

/**
 * Test-only transaction runner backed by Node's built-in SQLite.
 *
 * Independent `run()` calls are serialized by the connection. Nested `run()`
 * calls are unsupported. This is not a production persistence implementation.
 */
export class NodeSqliteTransactionRunner implements TransactionRunner {
  constructor(private readonly connection: NodeSqliteConnection) {}

  async run<T>(operation: (repositories: Repositories) => Promise<T>): Promise<T> {
    let result: T | undefined;
    let completed = false;

    await this.connection.withExclusiveTransactionAsync(async (transaction) => {
      const repositories = createSqliteRepositories(transaction);
      result = await operation(repositories);
      completed = true;
    });

    if (!completed) {
      throw new Error('The transaction completed without producing a result.');
    }

    return result as T;
  }
}
