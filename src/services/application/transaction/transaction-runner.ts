import type { Repositories } from './repositories';

/**
 * Runs one application operation atomically.
 *
 * The callback receives repositories bound to the transaction. It must not
 * use repositories from another connection. Independent concurrent `run()`
 * calls are allowed and are serialized by the adapter. Nested `run()` calls
 * from inside a transaction callback are unsupported. A thrown or rejected
 * callback rolls the transaction back and the original error propagates.
 */
export interface TransactionRunner {
  run<T>(operation: (repositories: Repositories) => Promise<T>): Promise<T>;
}
