/**
 * Persistence failure raised by a repository adapter.
 *
 * A missing record is not a failure: lookup methods return `null`.
 * Adapters must translate storage-specific errors into this type so
 * callers never depend on SQLite or another persistence library.
 */
export class PersistenceError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'PersistenceError';
  }
}
