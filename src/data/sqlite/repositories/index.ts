import type {
  ActivityRepository,
  CategoryRepository,
  DailyLogRepository,
  SessionRepository,
  TrackingFieldRepository,
} from '../../../domain/ports';

import { initializeLoggerDatabase } from '../database/initialize-database';
import type { SqliteExecutor } from '../database/sqlite-executor';
import { SqliteActivityRepository } from './sqlite-activity-repository';
import { SqliteCategoryRepository } from './sqlite-category-repository';
import { SqliteDailyLogRepository } from './sqlite-daily-log-repository';
import { SqliteSessionRepository } from './sqlite-session-repository';
import { SqliteTrackingFieldRepository } from './sqlite-tracking-field-repository';

export { SqliteActivityRepository } from './sqlite-activity-repository';
export { SqliteCategoryRepository } from './sqlite-category-repository';
export { SqliteDailyLogRepository } from './sqlite-daily-log-repository';
export { SqliteSessionRepository } from './sqlite-session-repository';
export { SqliteTrackingFieldRepository } from './sqlite-tracking-field-repository';

export interface SqliteRepositories {
  readonly categories: CategoryRepository;
  readonly activities: ActivityRepository;
  readonly trackingFields: TrackingFieldRepository;
  readonly dailyLogs: DailyLogRepository;
  readonly sessions: SessionRepository;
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
    dailyLogs: new SqliteDailyLogRepository(database),
    sessions: new SqliteSessionRepository(database),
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
