import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { ReportConfiguration } from '../../../domain/entities';
import { PersistenceError } from '../../../domain/ports';
import { migrations } from '../migrations';
import { SqliteReportConfigurationRepository } from '../repositories/sqlite-report-configuration-repository';
import { NodeSqliteExecutor } from './node-sqlite-executor';
import {
  LATER_UPDATED_AT,
  openOrganizationTestDatabase,
  UPDATED_AT,
  type OrganizationTestDatabase,
} from './organization-test-database';

async function countReportConfigurations(database: NodeSqliteExecutor): Promise<number> {
  const row = await database.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM report_configurations',
  );

  return row?.count ?? 0;
}

describe('SqliteReportConfigurationRepository', () => {
  let harness: OrganizationTestDatabase;

  beforeEach(async () => {
    harness = await openOrganizationTestDatabase();
  });

  afterEach(() => {
    harness.close();
  });

  it('returns null when no configuration is stored', async () => {
    await expect(harness.reportConfiguration.get()).resolves.toBeNull();
  });

  it('inserts, retrieves and updates the global configuration', async () => {
    const original: ReportConfiguration = {
      id: 'report-1',
      configuration: { layout: 'summary', includeCharts: true },
      updatedAt: UPDATED_AT,
    };

    await harness.reportConfiguration.save(original);
    await expect(harness.reportConfiguration.get()).resolves.toEqual(original);
    await expect(countReportConfigurations(harness.database)).resolves.toBe(1);

    const updated: ReportConfiguration = {
      id: 'report-1',
      configuration: { layout: 'detailed', sections: ['totals'] },
      updatedAt: LATER_UPDATED_AT,
    };
    await harness.reportConfiguration.save(updated);
    await expect(harness.reportConfiguration.get()).resolves.toEqual(updated);
    await expect(countReportConfigurations(harness.database)).resolves.toBe(1);
  });

  it('replaces the global configuration when a different id is saved', async () => {
    const first: ReportConfiguration = {
      id: 'report-1',
      configuration: { layout: 'summary' },
      updatedAt: UPDATED_AT,
    };
    const second: ReportConfiguration = {
      id: 'report-2',
      configuration: { layout: 'detailed' },
      updatedAt: LATER_UPDATED_AT,
    };

    await harness.reportConfiguration.save(first);
    await harness.reportConfiguration.save(second);

    await expect(harness.reportConfiguration.get()).resolves.toEqual(second);
    await expect(countReportConfigurations(harness.database)).resolves.toBe(1);
    await expect(
      harness.database.getFirstAsync('SELECT id FROM report_configurations WHERE id = ?', [
        'report-1',
      ]),
    ).resolves.toBeNull();
  });

  it('keeps only the latest configuration after the database is reopened', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'logger-report-config-'));
    const path = join(directory, 'logger-test.db');

    try {
      const firstOpen = NodeSqliteExecutor.openFile(path);
      await firstOpen.execAsync('PRAGMA foreign_keys = ON;');
      for (const migration of migrations) {
        await migration.up(firstOpen);
      }

      const firstRepository = new SqliteReportConfigurationRepository(firstOpen);
      await firstRepository.save({
        id: 'report-1',
        configuration: { layout: 'summary' },
        updatedAt: UPDATED_AT,
      });
      await firstRepository.save({
        id: 'report-2',
        configuration: { layout: 'detailed' },
        updatedAt: LATER_UPDATED_AT,
      });
      firstOpen.close();

      const secondOpen = NodeSqliteExecutor.openFile(path);
      const secondRepository = new SqliteReportConfigurationRepository(secondOpen);

      await expect(secondRepository.get()).resolves.toEqual({
        id: 'report-2',
        configuration: { layout: 'detailed' },
        updatedAt: LATER_UPDATED_AT,
      });
      await expect(countReportConfigurations(secondOpen)).resolves.toBe(1);
      secondOpen.close();
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it('rejects a second raw insert because of the singleton constraint', async () => {
    await harness.reportConfiguration.save({
      id: 'report-1',
      configuration: { layout: 'summary' },
      updatedAt: UPDATED_AT,
    });

    await expect(
      harness.database.runAsync(
        'INSERT INTO report_configurations (id, singleton, config_json, updated_at) VALUES (?, ?, ?, ?)',
        ['report-2', 1, '{"layout":"detailed"}', LATER_UPDATED_AT],
      ),
    ).rejects.toThrow(/UNIQUE constraint failed/);
  });

  it('rejects stored configuration JSON that is not an object', async () => {
    await harness.database.runAsync(
      'INSERT INTO report_configurations (id, config_json, updated_at) VALUES (?, ?, ?)',
      ['report-1', '[]', UPDATED_AT],
    );

    await expect(harness.reportConfiguration.get()).rejects.toBeInstanceOf(PersistenceError);
  });

  it('translates unexpected storage failures into PersistenceError', async () => {
    const repository = new SqliteReportConfigurationRepository({
      execAsync: harness.database.execAsync.bind(harness.database),
      runAsync: async () => {
        throw new Error('disk I/O error');
      },
      getFirstAsync: harness.database.getFirstAsync.bind(harness.database),
      getAllAsync: harness.database.getAllAsync.bind(harness.database),
    });

    await expect(
      repository.save({
        id: 'report-1',
        configuration: { layout: 'summary' },
        updatedAt: UPDATED_AT,
      }),
    ).rejects.toEqual(
      expect.objectContaining({
        name: 'PersistenceError',
        message: 'Could not save report configuration "report-1".',
      }),
    );
  });
});
