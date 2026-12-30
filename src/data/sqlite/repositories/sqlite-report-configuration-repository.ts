import type { ReportConfiguration } from '../../../domain/entities';
import type { ReportConfigurationRepository } from '../../../domain/ports';
import { withPersistenceError } from '../database/persistence';
import type { SqliteExecutor } from '../database/sqlite-executor';
import {
  mapReportConfigurationRow,
  reportConfigurationSaveParams,
  type ReportConfigurationRow,
} from '../mappers/support-mapper';

const SAVE_REPORT_CONFIGURATION_SQL = `
INSERT INTO report_configurations (
  id,
  config_json,
  updated_at
) VALUES (?, ?, ?)
ON CONFLICT(id) DO UPDATE SET
  config_json = excluded.config_json,
  updated_at = excluded.updated_at
`;

/**
 * SQLite adapter for `ReportConfigurationRepository`.
 *
 * `get` returns the single global configuration. If more than one row is
 * present, the most recently updated record is returned.
 */
export class SqliteReportConfigurationRepository implements ReportConfigurationRepository {
  constructor(private readonly database: SqliteExecutor) {}

  async get(): Promise<ReportConfiguration | null> {
    return withPersistenceError('Could not load the report configuration.', async () => {
      const row = await this.database.getFirstAsync<ReportConfigurationRow>(
        `SELECT id, config_json, updated_at
         FROM report_configurations
         ORDER BY updated_at DESC, id ASC
         LIMIT 1`,
      );

      return row ? mapReportConfigurationRow(row) : null;
    });
  }

  async save(configuration: ReportConfiguration): Promise<void> {
    await withPersistenceError(
      `Could not save report configuration "${configuration.id}".`,
      async () => {
        await this.database.runAsync(SAVE_REPORT_CONFIGURATION_SQL, [
          ...reportConfigurationSaveParams(configuration),
        ]);
      },
    );
  }
}
