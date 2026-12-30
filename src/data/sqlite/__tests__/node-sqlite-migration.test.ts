import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { runMigrations } from '../database/migration-runner';
import type { Migration } from '../migrations';
import { migrations } from '../migrations';
import { NodeSqliteConnection } from './node-sqlite-connection';

const APPLICATION_TABLES = [
  'categories',
  'activities',
  'tracking_fields',
  'activity_schedules',
  'schedule_date_exceptions',
  'daily_activity_entries',
  'daily_entry_field_snapshots',
  'sessions',
  'session_values',
  'targets',
  'daily_target_overrides',
  'shortcuts',
  'report_configurations',
  'undo_records',
  'app_settings',
] as const;

async function tableNames(connection: NodeSqliteConnection): Promise<string[]> {
  const rows = await connection.getAllAsync<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name ASC",
  );
  return rows.map((row) => row.name);
}

describe('Node SQLite migrations', () => {
  it('applies the registered migrations and creates the application tables', async () => {
    const connection = NodeSqliteConnection.openMemory();

    try {
      await connection.execAsync('PRAGMA foreign_keys = ON;');
      await expect(runMigrations(connection, migrations)).resolves.toEqual({
        version: 2,
        appliedVersions: [1, 2],
      });

      const names = await tableNames(connection);
      for (const table of APPLICATION_TABLES) {
        expect(names).toContain(table);
      }
      expect(names).toContain('schema_migrations');
    } finally {
      connection.close();
    }
  });

  it('keeps the applied schema after the database is reopened', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'logger-migrations-'));
    const path = join(directory, 'logger-test.db');

    try {
      const firstOpen = NodeSqliteConnection.openFile(path);
      await firstOpen.execAsync('PRAGMA foreign_keys = ON;');
      await runMigrations(firstOpen, migrations);
      await firstOpen.runAsync(
        'INSERT INTO categories (id, parent_id, name, sort_order, archived_at, deleted_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [
          'category-1',
          null,
          'Health',
          0,
          null,
          null,
          '2026-12-30T04:00:00.000Z',
          '2026-12-30T05:00:00.000Z',
        ],
      );
      firstOpen.close();

      const secondOpen = NodeSqliteConnection.openFile(path);
      await expect(runMigrations(secondOpen, migrations)).resolves.toEqual({
        version: 2,
        appliedVersions: [1, 2],
      });
      await expect(
        secondOpen.getFirstAsync('SELECT name FROM categories WHERE id = ?', ['category-1']),
      ).resolves.toEqual({ name: 'Health' });
      secondOpen.close();
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it('rolls back a failed migration and can retry a later successful version', async () => {
    const connection = NodeSqliteConnection.openMemory();
    const failing: Migration = {
      version: 3,
      name: 'failing_probe',
      async up(database) {
        await database.execAsync('CREATE TABLE migration_probe (id TEXT PRIMARY KEY NOT NULL);');
        throw new Error('probe failure');
      },
    };
    const succeeding: Migration = {
      version: 3,
      name: 'successful_probe',
      async up(database) {
        await database.execAsync('CREATE TABLE migration_probe (id TEXT PRIMARY KEY NOT NULL);');
      },
    };

    try {
      await connection.execAsync('PRAGMA foreign_keys = ON;');
      await runMigrations(connection, migrations);

      await expect(runMigrations(connection, [...migrations, failing])).rejects.toThrow(
        'Migration 3 (failing_probe) failed and was rolled back.',
      );
      await expect(
        connection.getFirstAsync(
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'migration_probe'",
        ),
      ).resolves.toBeNull();
      await expect(
        connection.getAllAsync('SELECT version FROM schema_migrations ORDER BY version ASC'),
      ).resolves.toEqual([{ version: 1 }, { version: 2 }]);

      await expect(runMigrations(connection, [...migrations, succeeding])).resolves.toEqual({
        version: 3,
        appliedVersions: [1, 2, 3],
      });
      await expect(
        connection.getFirstAsync(
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'migration_probe'",
        ),
      ).resolves.toEqual({ name: 'migration_probe' });
    } finally {
      connection.close();
    }
  });
});
