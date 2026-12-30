import type { Repositories } from './repositories';

/**
 * Runs one application operation atomically.
 *
 * The callback receives repositories bound to the transaction. It must not
 * use repositories from another connection. Nested transactions are not
 * supported. A thrown or rejected callback rolls the transaction back and
 * the original error propagates.
 */
export interface TransactionRunner {
  run<T>(operation: (repositories: Repositories) => Promise<T>): Promise<T>;
}
