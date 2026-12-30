import { initialSchemaMigration } from '../migrations/001_initial_schema';
import { reportConfigurationSingletonMigration } from '../migrations/002_report_configuration_singleton';
import { migrations } from '../migrations';
import { NodeSqliteExecutor } from './node-sqlite-executor';

describe('report configuration singleton migration', () => {
  it('registers version 2 after the initial schema', () => {
    expect(migrations).toHaveLength(2);
    expect(migrations[1]).toBe(reportConfigurationSingletonMigration);
    expect(reportConfigurationSingletonMigration.version).toBe(2);
    expect(reportConfigurationSingletonMigration.name).toBe('report_configuration_singleton');
  });

  it('keeps only the latest configuration and then enforces a single row', async () => {
    const database = NodeSqliteExecutor.openMemory();

    try {
      await initialSchemaMigration.up(database);
      await database.runAsync(
        'INSERT INTO report_configurations (id, config_json, updated_at) VALUES (?, ?, ?)',
        ['report-old', '{"layout":"summary"}', '2026-12-30T04:00:00.000Z'],
      );
      await database.runAsync(
        'INSERT INTO report_configurations (id, config_json, updated_at) VALUES (?, ?, ?)',
        ['report-new', '{"layout":"detailed"}', '2026-12-30T08:00:00.000Z'],
      );

      await reportConfigurationSingletonMigration.up(database);

      await expect(
        database.getAllAsync('SELECT id FROM report_configurations ORDER BY id ASC'),
      ).resolves.toEqual([{ id: 'report-new' }]);
      await expect(
        database.runAsync(
          'INSERT INTO report_configurations (id, config_json, updated_at) VALUES (?, ?, ?)',
          ['report-extra', '{"layout":"other"}', '2026-12-30T09:00:00.000Z'],
        ),
      ).rejects.toThrow(/UNIQUE constraint failed/);
    } finally {
      database.close();
    }
  });
});
