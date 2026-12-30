import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { NodeSqliteExecutor } from './node-sqlite-executor';

describe('Node 26 node:sqlite evaluation', () => {
  it('supports parameterized queries, foreign keys and CHECK constraints', async () => {
    const database = NodeSqliteExecutor.openMemory();

    try {
      await database.execAsync('PRAGMA foreign_keys = ON;');
      await database.execAsync(`
        CREATE TABLE categories (
          id TEXT PRIMARY KEY NOT NULL,
          name TEXT NOT NULL
        );
        CREATE TABLE activities (
          id TEXT PRIMARY KEY NOT NULL,
          category_id TEXT,
          name TEXT NOT NULL,
          FOREIGN KEY (category_id) REFERENCES categories(id)
        );
        CREATE TABLE tracking_fields (
          id TEXT PRIMARY KEY NOT NULL,
          field_type TEXT NOT NULL,
          unit_kind TEXT NOT NULL,
          unit_code TEXT,
          CHECK (field_type IN ('boolean', 'numeric', 'text', 'time')),
          CHECK (
            field_type = 'numeric'
            OR (unit_kind = 'none' AND unit_code IS NULL)
          )
        );
      `);

      await expect(
        database.runAsync('INSERT INTO activities (id, category_id, name) VALUES (?, ?, ?)', [
          'activity-1',
          'missing',
          'Run',
        ]),
      ).rejects.toThrow(/FOREIGN KEY constraint failed/);

      await expect(
        database.runAsync(
          'INSERT INTO tracking_fields (id, field_type, unit_kind, unit_code) VALUES (?, ?, ?, ?)',
          ['field-1', 'boolean', 'predefined', 'mass.gram'],
        ),
      ).rejects.toThrow(/CHECK constraint failed/);

      await database.runAsync('INSERT INTO categories (id, name) VALUES (?, ?)', [
        'category-1',
        'Health',
      ]);
      await expect(
        database.getFirstAsync('SELECT name FROM categories WHERE id = ?', ['category-1']),
      ).resolves.toEqual({ name: 'Health' });
    } finally {
      database.close();
    }
  });

  it('keeps in-memory databases on the memory journal and enables WAL for files', async () => {
    const memory = NodeSqliteExecutor.openMemory();
    const directory = mkdtempSync(join(tmpdir(), 'logger-sqlite-eval-'));
    const file = NodeSqliteExecutor.openFile(join(directory, 'logger-test.db'));

    try {
      await expect(memory.getFirstAsync('PRAGMA journal_mode = WAL;')).resolves.toEqual({
        journal_mode: 'memory',
      });
      await expect(file.getFirstAsync('PRAGMA journal_mode = WAL;')).resolves.toEqual({
        journal_mode: 'wal',
      });
    } finally {
      memory.close();
      file.close();
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
