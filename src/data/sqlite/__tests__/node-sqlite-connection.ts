import { DatabaseSync } from 'node:sqlite';

import { createAsyncQueue } from '../database/async-queue';
import type { SqliteExecutor } from '../database/sqlite-executor';
import { NodeSqliteExecutor } from './node-sqlite-executor';

/**
 * Test-only connection that can run a real SQLite transaction.
 *
 * The transaction callback receives a separate executor over the same
 * database. Writes through the outer executor are refused while that
 * transaction is open. Independent exclusive transactions are serialized.
 * Nested exclusive transactions are unsupported.
 */
export class NodeSqliteConnection {
  readonly outerExecutor: NodeSqliteExecutor;
  readonly transactionStatements: string[] = [];
  readonly outerStatements: string[] = [];

  private readonly database: DatabaseSync;
  private readonly enqueue = createAsyncQueue();
  private active = false;

  constructor(database: DatabaseSync) {
    this.database = database;
    this.outerExecutor = new NodeSqliteExecutor(database);
  }

  static openMemory(): NodeSqliteConnection {
    return new NodeSqliteConnection(new DatabaseSync(':memory:'));
  }

  static openFile(path: string): NodeSqliteConnection {
    return new NodeSqliteConnection(new DatabaseSync(path));
  }

  async execAsync(source: string): Promise<void> {
    this.assertOuterAvailable(source);
    this.outerStatements.push(source);
    await this.outerExecutor.execAsync(source);
  }

  async runAsync(
    source: string,
    params: Parameters<SqliteExecutor['runAsync']>[1],
  ): Promise<unknown> {
    this.assertOuterAvailable(source);
    this.outerStatements.push(source);
    return this.outerExecutor.runAsync(source, params);
  }

  async getFirstAsync<T>(
    source: string,
    params?: Parameters<SqliteExecutor['getFirstAsync']>[1],
  ): Promise<T | null> {
    this.assertOuterAvailable(source);
    this.outerStatements.push(source);
    return this.outerExecutor.getFirstAsync<T>(source, params);
  }

  async getAllAsync<T>(
    source: string,
    params?: Parameters<SqliteExecutor['getAllAsync']>[1],
  ): Promise<T[]> {
    this.assertOuterAvailable(source);
    this.outerStatements.push(source);
    return this.outerExecutor.getAllAsync<T>(source, params);
  }

  async withExclusiveTransactionAsync(task: (txn: SqliteExecutor) => Promise<void>): Promise<void> {
    return this.enqueue(async () => {
      this.active = true;
      const transactionExecutor = new RecordingExecutor(this.database, this.transactionStatements);

      try {
        this.database.exec('BEGIN IMMEDIATE');
        await task(transactionExecutor);
        this.database.exec('COMMIT');
      } catch (error) {
        try {
          this.database.exec('ROLLBACK');
        } catch {
          // Preserve the original application or persistence error.
        }
        throw error;
      } finally {
        this.active = false;
      }
    });
  }

  async closeAsync(): Promise<void> {
    this.close();
  }

  close(): void {
    this.database.close();
  }

  private assertOuterAvailable(source: string): void {
    if (this.active) {
      throw new Error(
        `The outer database connection cannot be used during a transaction. SQL: ${source}`,
      );
    }
  }
}

class RecordingExecutor extends NodeSqliteExecutor {
  constructor(
    database: DatabaseSync,
    private readonly statements: string[],
  ) {
    super(database);
  }

  override async execAsync(source: string): Promise<void> {
    this.statements.push(source);
    await super.execAsync(source);
  }

  override async runAsync(
    source: string,
    params: Parameters<SqliteExecutor['runAsync']>[1],
  ): Promise<unknown> {
    this.statements.push(source);
    return super.runAsync(source, params);
  }

  override async getFirstAsync<T>(
    source: string,
    params?: Parameters<SqliteExecutor['getFirstAsync']>[1],
  ): Promise<T | null> {
    this.statements.push(source);
    return super.getFirstAsync<T>(source, params);
  }

  override async getAllAsync<T>(
    source: string,
    params?: Parameters<SqliteExecutor['getAllAsync']>[1],
  ): Promise<T[]> {
    this.statements.push(source);
    return super.getAllAsync<T>(source, params);
  }
}
