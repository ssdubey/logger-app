import { DatabaseSync } from 'node:sqlite';
import type { SQLiteBindParams, SQLiteBindValue } from 'expo-sqlite';

import type { SqliteExecutor } from '../database/sqlite-executor';

/**
 * Test-only `SqliteExecutor` backed by Node's built-in SQLite.
 *
 * This is not a production persistence implementation. Expo SQLite remains
 * the on-device database.
 */
export class NodeSqliteExecutor implements SqliteExecutor {
  constructor(private readonly database: DatabaseSync) {}

  static openMemory(): NodeSqliteExecutor {
    return new NodeSqliteExecutor(new DatabaseSync(':memory:'));
  }

  static openFile(path: string): NodeSqliteExecutor {
    return new NodeSqliteExecutor(new DatabaseSync(path));
  }

  async execAsync(source: string): Promise<void> {
    this.database.exec(source);
  }

  async runAsync(source: string, params: SQLiteBindParams): Promise<unknown> {
    return this.database.prepare(source).run(...toBindValues(params));
  }

  async getFirstAsync<T>(source: string, params?: SQLiteBindParams): Promise<T | null> {
    const row = this.database.prepare(source).get(...toBindValues(params));
    return row === undefined ? null : (normalizeRow(row) as T);
  }

  async getAllAsync<T>(source: string, params?: SQLiteBindParams): Promise<T[]> {
    return this.database
      .prepare(source)
      .all(...toBindValues(params))
      .map((row) => normalizeRow(row) as T);
  }

  close(): void {
    this.database.close();
  }
}

function toBindValues(params?: SQLiteBindParams): SQLiteBindValue[] {
  if (params === undefined) {
    return [];
  }

  if (!Array.isArray(params)) {
    throw new Error('The Node SQLite test executor only supports positional parameters.');
  }

  return params;
}

function normalizeRow(row: unknown): unknown {
  if (row === null || typeof row !== 'object') {
    return row;
  }

  return { ...row };
}
