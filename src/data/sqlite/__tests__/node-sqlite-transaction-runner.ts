import type { Repositories, TransactionRunner } from '../../../services/application';
import { createSqliteRepositories } from '../repositories/create-sqlite-repositories';
import type { NodeSqliteConnection } from './node-sqlite-connection';

/**
 * Test-only transaction runner backed by Node's built-in SQLite.
 *
 * It is not a production persistence implementation.
 */
export class NodeSqliteTransactionRunner implements TransactionRunner {
  private active = false;

  constructor(private readonly connection: NodeSqliteConnection) {}

  async run<T>(operation: (repositories: Repositories) => Promise<T>): Promise<T> {
    if (this.active) {
      throw new Error('Nested transactions are not supported.');
    }

    this.active = true;
    let result: T | undefined;
    let completed = false;

    try {
      await this.connection.withExclusiveTransactionAsync(async (transaction) => {
        const repositories = createSqliteRepositories(transaction);
        result = await operation(repositories);
        completed = true;
      });
    } finally {
      this.active = false;
    }

    if (!completed) {
      throw new Error('The transaction completed without producing a result.');
    }

    return result as T;
  }
}
