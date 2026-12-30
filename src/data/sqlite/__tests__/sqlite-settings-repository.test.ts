import type { AppSetting } from '../../../domain/entities';
import { PersistenceError } from '../../../domain/ports';
import { SqliteSettingsRepository } from '../repositories/sqlite-settings-repository';
import {
  LATER_UPDATED_AT,
  openOrganizationTestDatabase,
  UPDATED_AT,
  type OrganizationTestDatabase,
} from './organization-test-database';

describe('SqliteSettingsRepository', () => {
  let harness: OrganizationTestDatabase;

  beforeEach(async () => {
    harness = await openOrganizationTestDatabase();
  });

  afterEach(() => {
    harness.close();
  });

  it('inserts, retrieves, updates and deletes a setting', async () => {
    const original: AppSetting = {
      key: 'theme',
      value: { mode: 'system', contrast: true },
      updatedAt: UPDATED_AT,
    };

    await harness.settings.save(original);
    await expect(harness.settings.get('theme')).resolves.toEqual(original);
    await expect(harness.settings.get('missing')).resolves.toBeNull();

    const updated: AppSetting = {
      key: 'theme',
      value: ['light', 2, null],
      updatedAt: LATER_UPDATED_AT,
    };
    await harness.settings.save(updated);
    await expect(harness.settings.get('theme')).resolves.toEqual(updated);

    await harness.settings.delete('theme');
    await expect(harness.settings.get('theme')).resolves.toBeNull();
  });

  it('round-trips representative JSON values', async () => {
    const values: AppSetting[] = [
      { key: 'flag', value: false, updatedAt: UPDATED_AT },
      { key: 'count', value: 0, updatedAt: UPDATED_AT },
      { key: 'label', value: '', updatedAt: UPDATED_AT },
      { key: 'empty', value: null, updatedAt: UPDATED_AT },
    ];

    for (const setting of values) {
      await harness.settings.save(setting);
      await expect(harness.settings.get(setting.key)).resolves.toEqual(setting);
    }
  });

  it('rejects malformed stored JSON', async () => {
    await harness.database.runAsync(
      'INSERT INTO app_settings (key, value_json, updated_at) VALUES (?, ?, ?)',
      ['broken', '{', UPDATED_AT],
    );

    await expect(harness.settings.get('broken')).rejects.toBeInstanceOf(PersistenceError);
  });

  it('translates unexpected storage failures into PersistenceError', async () => {
    const repository = new SqliteSettingsRepository({
      execAsync: harness.database.execAsync.bind(harness.database),
      runAsync: async () => {
        throw new Error('disk I/O error');
      },
      getFirstAsync: harness.database.getFirstAsync.bind(harness.database),
      getAllAsync: harness.database.getAllAsync.bind(harness.database),
    });

    await expect(
      repository.save({ key: 'theme', value: 'dark', updatedAt: UPDATED_AT }),
    ).rejects.toEqual(
      expect.objectContaining({
        name: 'PersistenceError',
        message: 'Could not save setting "theme".',
      }),
    );
  });
});
