import type { SQLiteBindParams } from 'expo-sqlite';

import type { SqliteDatabaseConnection, SqliteExecutor } from '../database/sqlite-executor';

interface AppliedMigration {
  version: number;
  name: string;
  applied_at: string;
}

interface FakeState {
  foreignKeys: number;
  journalMode: string;
  metadataTableCreated: boolean;
  applied: AppliedMigration[];
  statements: string[];
}

/**
 * In-memory stand-in for the Expo SQLite query surface.
 *
 * This fake exercises runner control flow only. It does not prove Expo
 * SQLite transaction, WAL or foreign-key behaviour on device.
 */
export class FakeSqliteDatabase implements SqliteDatabaseConnection {
  readonly statements: string[] = [];
  failOnSql: string | null = null;
  failForeignKeys = false;
  failWal = false;
  openError: Error | null = null;

  private state: FakeState = {
    foreignKeys: 0,
    journalMode: 'delete',
    metadataTableCreated: false,
    applied: [],
    statements: this.statements,
  };

  private transactionDepth = 0;
  private transactionSnapshot: FakeState | null = null;
  metadataInsertedInTransaction = false;

  async execAsync(source: string): Promise<void> {
    this.record(source);

    const normalized = source.trim().toUpperCase();

    if (normalized.startsWith('BEGIN')) {
      this.transactionSnapshot = this.cloneState();
      this.transactionDepth += 1;
      return;
    }

    if (normalized.startsWith('COMMIT')) {
      this.transactionSnapshot = null;
      this.transactionDepth = Math.max(0, this.transactionDepth - 1);
      return;
    }

    if (normalized.startsWith('ROLLBACK')) {
      if (this.transactionSnapshot) {
        this.state = this.transactionSnapshot;
      }
      this.transactionSnapshot = null;
      this.transactionDepth = Math.max(0, this.transactionDepth - 1);
      return;
    }

    if (source.includes('PRAGMA foreign_keys = ON')) {
      if (!this.failForeignKeys) {
        this.state.foreignKeys = 1;
      }
      return;
    }

    if (source.includes('CREATE TABLE IF NOT EXISTS schema_migrations')) {
      this.state.metadataTableCreated = true;
    }
  }

  async runAsync(source: string, params: SQLiteBindParams): Promise<unknown> {
    this.record(source);

    if (source.includes('INSERT INTO schema_migrations')) {
      if (this.transactionDepth === 0) {
        this.metadataInsertedInTransaction = false;
      } else {
        this.metadataInsertedInTransaction = true;
      }

      if (!Array.isArray(params)) {
        throw new Error('schema_migrations insert requires positional parameters.');
      }

      const version = params[0];
      const name = params[1];
      const appliedAt = params[2];

      if (
        typeof version !== 'number' ||
        typeof name !== 'string' ||
        typeof appliedAt !== 'string'
      ) {
        throw new Error('Invalid schema_migrations insert parameters.');
      }

      this.state.applied.push({ version, name, applied_at: appliedAt });
    }

    return { changes: 1, lastInsertRowId: 0 };
  }

  async getFirstAsync<T>(source: string): Promise<T | null> {
    this.record(source);

    if (source.includes('PRAGMA foreign_keys')) {
      return { foreign_keys: this.state.foreignKeys } as T;
    }

    if (source.includes('PRAGMA journal_mode')) {
      if (!this.failWal) {
        this.state.journalMode = 'wal';
      }

      return { journal_mode: this.state.journalMode } as T;
    }

    return null;
  }

  async getAllAsync<T>(source: string): Promise<T[]> {
    this.record(source);

    if (source.includes('FROM schema_migrations')) {
      return [...this.state.applied]
        .sort((left, right) => left.version - right.version)
        .map((row) => ({ version: row.version, name: row.name })) as T[];
    }

    return [];
  }

  async withExclusiveTransactionAsync(task: (txn: SqliteExecutor) => Promise<void>): Promise<void> {
    const snapshot = this.cloneState();
    this.transactionDepth += 1;

    try {
      await task(this);
    } catch (error) {
      this.state = snapshot;
      throw error;
    } finally {
      this.transactionDepth -= 1;
    }
  }

  async closeAsync(): Promise<void> {
    this.record('CLOSE');
  }

  seedApplied(rows: readonly AppliedMigration[]): void {
    this.state.metadataTableCreated = true;
    this.state.applied = rows.map((row) => ({ ...row }));
  }

  getAppliedVersions(): number[] {
    return this.state.applied.map((row) => row.version);
  }

  hasMetadataTable(): boolean {
    return this.state.metadataTableCreated;
  }

  private record(source: string): void {
    this.statements.push(source);

    if (this.failOnSql && source.includes(this.failOnSql)) {
      throw new Error(`Forced failure for SQL containing "${this.failOnSql}".`);
    }
  }

  private cloneState(): FakeState {
    return {
      foreignKeys: this.state.foreignKeys,
      journalMode: this.state.journalMode,
      metadataTableCreated: this.state.metadataTableCreated,
      applied: this.state.applied.map((row) => ({ ...row })),
      statements: this.statements,
    };
  }
}
