import { migrations } from '../migrations';
import { SqliteActivityRepository } from '../repositories/sqlite-activity-repository';
import { SqliteCategoryRepository } from '../repositories/sqlite-category-repository';
import { SqliteDailyLogRepository } from '../repositories/sqlite-daily-log-repository';
import { SqliteReportConfigurationRepository } from '../repositories/sqlite-report-configuration-repository';
import { SqliteScheduleRepository } from '../repositories/sqlite-schedule-repository';
import { SqliteSessionRepository } from '../repositories/sqlite-session-repository';
import { SqliteSettingsRepository } from '../repositories/sqlite-settings-repository';
import { SqliteShortcutRepository } from '../repositories/sqlite-shortcut-repository';
import { SqliteTargetRepository } from '../repositories/sqlite-target-repository';
import { SqliteTrackingFieldRepository } from '../repositories/sqlite-tracking-field-repository';
import { SqliteUndoRepository } from '../repositories/sqlite-undo-repository';
import { NodeSqliteExecutor } from './node-sqlite-executor';

export interface OrganizationTestDatabase {
  readonly database: NodeSqliteExecutor;
  readonly categories: SqliteCategoryRepository;
  readonly activities: SqliteActivityRepository;
  readonly trackingFields: SqliteTrackingFieldRepository;
  readonly schedules: SqliteScheduleRepository;
  readonly dailyLogs: SqliteDailyLogRepository;
  readonly sessions: SqliteSessionRepository;
  readonly targets: SqliteTargetRepository;
  readonly shortcuts: SqliteShortcutRepository;
  readonly reportConfiguration: SqliteReportConfigurationRepository;
  readonly undo: SqliteUndoRepository;
  readonly settings: SqliteSettingsRepository;
  close(): void;
}

/**
 * Opens an isolated in-memory SQLite database with the approved schema.
 *
 * Foreign keys are enabled. WAL is a file-backed production setting and is
 * not available for `:memory:` databases.
 */
export async function openOrganizationTestDatabase(): Promise<OrganizationTestDatabase> {
  const database = NodeSqliteExecutor.openMemory();
  await database.execAsync('PRAGMA foreign_keys = ON;');
  for (const migration of migrations) {
    await migration.up(database);
  }

  return {
    database,
    categories: new SqliteCategoryRepository(database),
    activities: new SqliteActivityRepository(database),
    trackingFields: new SqliteTrackingFieldRepository(database),
    schedules: new SqliteScheduleRepository(database),
    dailyLogs: new SqliteDailyLogRepository(database),
    sessions: new SqliteSessionRepository(database),
    targets: new SqliteTargetRepository(database),
    shortcuts: new SqliteShortcutRepository(database),
    reportConfiguration: new SqliteReportConfigurationRepository(database),
    undo: new SqliteUndoRepository(database),
    settings: new SqliteSettingsRepository(database),
    close() {
      database.close();
    },
  };
}

export const CREATED_AT = '2026-12-30T04:00:00.000Z';
export const UPDATED_AT = '2026-12-30T05:00:00.000Z';
export const ARCHIVED_AT = '2026-12-30T06:00:00.000Z';
export const DELETED_AT = '2026-12-30T07:00:00.000Z';
export const LATER_UPDATED_AT = '2026-12-30T08:00:00.000Z';
export const PURGE_AFTER = '2026-12-31T07:00:00.000Z';
export const PURGE_AS_OF = '2027-01-01T00:00:00.000Z';
export const BEFORE_PURGE = '2026-12-31T06:00:00.000Z';
export const LOG_DATE = '2026-12-30';
