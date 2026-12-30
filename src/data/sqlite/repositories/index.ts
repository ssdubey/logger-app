import { initializeLoggerDatabase } from '../database/initialize-database';
import { createSqliteRepositories, type SqliteRepositories } from './create-sqlite-repositories';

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
export {
  createSqliteOrganizationRepositories,
  createSqliteRepositories,
} from './create-sqlite-repositories';
export type {
  SqliteOrganizationRepositories,
  SqliteRepositories,
} from './create-sqlite-repositories';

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
