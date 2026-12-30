import type { AppSetting } from '../../../domain/entities';
import type { SettingsRepository } from '../../../domain/ports';
import { withPersistenceError } from '../database/persistence';
import type { SqliteExecutor } from '../database/sqlite-executor';
import {
  appSettingSaveParams,
  mapAppSettingRow,
  type AppSettingRow,
} from '../mappers/support-mapper';

const SAVE_SETTING_SQL = `
INSERT INTO app_settings (
  key,
  value_json,
  updated_at
) VALUES (?, ?, ?)
ON CONFLICT(key) DO UPDATE SET
  value_json = excluded.value_json,
  updated_at = excluded.updated_at
`;

/**
 * SQLite adapter for `SettingsRepository`.
 */
export class SqliteSettingsRepository implements SettingsRepository {
  constructor(private readonly database: SqliteExecutor) {}

  async get(key: string): Promise<AppSetting | null> {
    return withPersistenceError(`Could not load setting "${key}".`, async () => {
      const row = await this.database.getFirstAsync<AppSettingRow>(
        'SELECT key, value_json, updated_at FROM app_settings WHERE key = ?',
        [key],
      );

      return row ? mapAppSettingRow(row) : null;
    });
  }

  async save(setting: AppSetting): Promise<void> {
    await withPersistenceError(`Could not save setting "${setting.key}".`, async () => {
      await this.database.runAsync(SAVE_SETTING_SQL, [...appSettingSaveParams(setting)]);
    });
  }

  async delete(key: string): Promise<void> {
    await withPersistenceError(`Could not delete setting "${key}".`, async () => {
      await this.database.runAsync('DELETE FROM app_settings WHERE key = ?', [key]);
    });
  }
}
