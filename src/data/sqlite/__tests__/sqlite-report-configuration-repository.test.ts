import type { ReportConfiguration } from '../../../domain/entities';
import { PersistenceError } from '../../../domain/ports';
import { SqliteReportConfigurationRepository } from '../repositories/sqlite-report-configuration-repository';
import {
  LATER_UPDATED_AT,
  openOrganizationTestDatabase,
  UPDATED_AT,
  type OrganizationTestDatabase,
} from './organization-test-database';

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

    const updated: ReportConfiguration = {
      id: 'report-1',
      configuration: { layout: 'detailed', sections: ['totals'] },
      updatedAt: LATER_UPDATED_AT,
    };
    await harness.reportConfiguration.save(updated);
    await expect(harness.reportConfiguration.get()).resolves.toEqual(updated);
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
