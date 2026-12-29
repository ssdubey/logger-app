/**
 * Error raised when the Logger database cannot be opened or configured.
 */
export class DatabaseInitializationError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'DatabaseInitializationError';
  }
}

/**
 * Error raised when migration definitions or execution are invalid.
 */
export class MigrationError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'MigrationError';
  }
}
