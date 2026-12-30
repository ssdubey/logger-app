import type {
  ActivityRepository,
  CategoryRepository,
  DailyLogRepository,
  ReportConfigurationRepository,
  ScheduleRepository,
  SessionRepository,
  SettingsRepository,
  ShortcutRepository,
  TargetRepository,
  TrackingFieldRepository,
  UndoRepository,
} from '../../../domain/ports';

import { initializeLoggerDatabase } from '../database/initialize-database';
import type { SqliteExecutor } from '../database/sqlite-executor';
import { SqliteActivityRepository } from './sqlite-activity-repository';
import { SqliteCategoryRepository } from './sqlite-category-repository';
import { SqliteDailyLogRepository } from './sqlite-daily-log-repository';
import { SqliteReportConfigurationRepository } from './sqlite-report-configuration-repository';
import { SqliteScheduleRepository } from './sqlite-schedule-repository';
import { SqliteSessionRepository } from './sqlite-session-repository';
import { SqliteSettingsRepository } from './sqlite-settings-repository';
import { SqliteShortcutRepository } from './sqlite-shortcut-repository';
import { SqliteTargetRepository } from './sqlite-target-repository';
import { SqliteTrackingFieldRepository } from './sqlite-tracking-field-repository';
import { SqliteUndoRepository } from './sqlite-undo-repository';

export { SqliteActivityRepository } from './sqlite-activity-repository';
export { SqliteCategoryRepository } from './sqlite-category-repository';
export { SqliteDailyLogRepository } from './sqlite-daily-log-repository';
export { SqliteReportConfigurationRepository } from './sqlite-report-configuration-repository';
export { SqliteScheduleRepository } from './sqlite-schedule-repository';
export { SqliteSessionRepository } from './sqlite-session-repository';
export { SqliteSettingsRepository } from './sqlite-settings-repository';
export { SqliteShortcutRepository } from './sqlite-shortcut-repository';
export { SqliteTargetRepository } from './sqlite-target-repository';
export { SqliteTrackingFieldRepository } from './sqlite-tracking-field-repository';
export { SqliteUndoRepository } from './sqlite-undo-repository';

export interface SqliteRepositories {
  readonly categories: CategoryRepository;
  readonly activities: ActivityRepository;
  readonly trackingFields: TrackingFieldRepository;
  readonly schedules: ScheduleRepository;
  readonly dailyLogs: DailyLogRepository;
  readonly sessions: SessionRepository;
  readonly targets: TargetRepository;
  readonly shortcuts: ShortcutRepository;
  readonly reportConfiguration: ReportConfigurationRepository;
  readonly undo: UndoRepository;
  readonly settings: SettingsRepository;
}

/** @deprecated Use `SqliteRepositories`. Kept so existing Step 6B callers still type-check. */
export type SqliteOrganizationRepositories = SqliteRepositories;

/**
 * Builds the implemented SQLite repositories on an already opened executor.
 *
 * Production callers should pass the shared Logger database after
 * `initializeLoggerDatabase`. This factory does not open a second connection.
 */
export function createSqliteRepositories(database: SqliteExecutor): SqliteRepositories {
  return {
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
  };
}

/** @deprecated Use `createSqliteRepositories`. */
export const createSqliteOrganizationRepositories = createSqliteRepositories;

/**
 * Initializes the shared Logger database and returns the implemented
 * repositories bound to that connection.
 */
export async function openSqliteRepositories(): Promise<SqliteRepositories> {
  const { database } = await initializeLoggerDatabase();
  return createSqliteRepositories(database);
}

/** @deprecated Use `openSqliteRepositories`. */
export const openSqliteOrganizationRepositories = openSqliteRepositories;
