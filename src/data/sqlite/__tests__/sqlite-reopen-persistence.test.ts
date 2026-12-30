import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type {
  Activity,
  Category,
  DailyActivityEntry,
  Session,
  SessionValue,
  Shortcut,
  TrackingField,
} from '../../../domain/entities';
import { DailyEntrySource, TrackingFieldType } from '../../../domain/enums';
import { migrations } from '../migrations';
import { SqliteActivityRepository } from '../repositories/sqlite-activity-repository';
import { SqliteCategoryRepository } from '../repositories/sqlite-category-repository';
import { SqliteDailyLogRepository } from '../repositories/sqlite-daily-log-repository';
import { SqliteSessionRepository } from '../repositories/sqlite-session-repository';
import { SqliteSettingsRepository } from '../repositories/sqlite-settings-repository';
import { SqliteShortcutRepository } from '../repositories/sqlite-shortcut-repository';
import { SqliteTrackingFieldRepository } from '../repositories/sqlite-tracking-field-repository';
import { NodeSqliteExecutor } from './node-sqlite-executor';
import { CREATED_AT, LOG_DATE, UPDATED_AT } from './organization-test-database';

function openRepositories(database: NodeSqliteExecutor) {
  return {
    categories: new SqliteCategoryRepository(database),
    activities: new SqliteActivityRepository(database),
    trackingFields: new SqliteTrackingFieldRepository(database),
    dailyLogs: new SqliteDailyLogRepository(database),
    sessions: new SqliteSessionRepository(database),
    shortcuts: new SqliteShortcutRepository(database),
    settings: new SqliteSettingsRepository(database),
  };
}

describe('SQLite persistence after reopen', () => {
  it('keeps representative repository data after the database is closed and reopened', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'logger-reopen-'));
    const path = join(directory, 'logger-test.db');

    const category: Category = {
      id: 'category-1',
      parentId: null,
      name: 'Health',
      sortOrder: 0,
      archivedAt: null,
      deletedAt: null,
      createdAt: CREATED_AT,
      updatedAt: UPDATED_AT,
    };
    const activity: Activity = {
      id: 'activity-1',
      categoryId: 'category-1',
      name: 'Run',
      sortOrder: 0,
      archivedAt: null,
      deletedAt: null,
      createdAt: CREATED_AT,
      updatedAt: UPDATED_AT,
    };
    const field: TrackingField = {
      id: 'field-1',
      activityId: 'activity-1',
      name: 'Done',
      fieldType: TrackingFieldType.BOOLEAN,
      unit: { kind: 'none' },
      sortOrder: 0,
      archivedAt: null,
      deletedAt: null,
      createdAt: CREATED_AT,
      updatedAt: UPDATED_AT,
    };
    const entry: DailyActivityEntry = {
      id: 'entry-1',
      activityId: 'activity-1',
      logDate: LOG_DATE,
      source: DailyEntrySource.MANUAL,
      isEnabled: true,
      activityNameSnapshot: 'Run',
      categoryPathSnapshot: [{ categoryId: 'category-1', name: 'Health', sortOrder: 0 }],
      manualStatusOverride: null,
      manualOverrideAt: null,
      deletedAt: null,
      purgeAfter: null,
      createdAt: CREATED_AT,
      updatedAt: UPDATED_AT,
    };
    const session: Session = {
      id: 'session-1',
      dailyEntryId: 'entry-1',
      sortOrder: 0,
      deletedAt: null,
      purgeAfter: null,
      createdAt: CREATED_AT,
      updatedAt: UPDATED_AT,
    };
    const value: SessionValue = {
      id: 'value-1',
      sessionId: 'session-1',
      dailyEntryId: 'entry-1',
      fieldSnapshotId: 'snapshot-1',
      value: { type: 'boolean', value: false },
      createdAt: CREATED_AT,
      updatedAt: UPDATED_AT,
    };
    const shortcut: Shortcut = {
      id: 'shortcut-1',
      shortCode: 'WU',
      normalizedCode: 'wu',
      expandedText: 'warm up',
      createdAt: CREATED_AT,
      updatedAt: UPDATED_AT,
    };

    try {
      const firstOpen = NodeSqliteExecutor.openFile(path);
      await firstOpen.execAsync('PRAGMA foreign_keys = ON;');
      for (const migration of migrations) {
        await migration.up(firstOpen);
      }

      const first = openRepositories(firstOpen);
      await first.categories.save(category);
      await first.activities.save(activity);
      await first.trackingFields.save(field);
      await first.dailyLogs.saveEntry(entry);
      await first.dailyLogs.saveFieldSnapshot({
        id: 'snapshot-1',
        dailyEntryId: 'entry-1',
        trackingFieldId: 'field-1',
        fieldNameSnapshot: 'Done',
        fieldType: TrackingFieldType.BOOLEAN,
        unit: { kind: 'none' },
        sortOrder: 0,
      });
      await first.sessions.saveSession(session);
      await first.sessions.saveValue(value);
      await first.shortcuts.save(shortcut);
      await first.settings.save({
        key: 'theme',
        value: { mode: 'system' },
        updatedAt: UPDATED_AT,
      });
      firstOpen.close();

      const secondOpen = NodeSqliteExecutor.openFile(path);
      await secondOpen.execAsync('PRAGMA foreign_keys = ON;');
      const second = openRepositories(secondOpen);

      await expect(second.categories.findById(category.id)).resolves.toEqual(category);
      await expect(second.activities.findById(activity.id)).resolves.toEqual(activity);
      await expect(second.trackingFields.findById(field.id)).resolves.toEqual(field);
      await expect(second.dailyLogs.findEntryById(entry.id)).resolves.toEqual(entry);
      await expect(second.sessions.findSessionById(session.id)).resolves.toEqual(session);
      await expect(second.sessions.findValue('session-1', 'snapshot-1')).resolves.toEqual(value);
      await expect(second.shortcuts.findByNormalizedCode('wu')).resolves.toEqual(shortcut);
      await expect(second.settings.get('theme')).resolves.toEqual({
        key: 'theme',
        value: { mode: 'system' },
        updatedAt: UPDATED_AT,
      });
      secondOpen.close();
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
