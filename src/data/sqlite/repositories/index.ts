import type {
  ActivityRepository,
  CategoryRepository,
  TrackingFieldRepository,
} from '../../../domain/ports';

import { initializeLoggerDatabase } from '../database/initialize-database';
import type { SqliteExecutor } from '../database/sqlite-executor';
import { SqliteActivityRepository } from './sqlite-activity-repository';
import { SqliteCategoryRepository } from './sqlite-category-repository';
import { SqliteTrackingFieldRepository } from './sqlite-tracking-field-repository';

export { SqliteActivityRepository } from './sqlite-activity-repository';
export { SqliteCategoryRepository } from './sqlite-category-repository';
export { SqliteTrackingFieldRepository } from './sqlite-tracking-field-repository';

export interface SqliteOrganizationRepositories {
  readonly categories: CategoryRepository;
  readonly activities: ActivityRepository;
  readonly trackingFields: TrackingFieldRepository;
}

/**
 * Builds the organization repositories on an already opened SQLite executor.
 *
 * Production callers should pass the shared Logger database after
 * `initializeLoggerDatabase`. This factory does not open a second connection.
 */
export function createSqliteOrganizationRepositories(
  database: SqliteExecutor,
): SqliteOrganizationRepositories {
  return {
    categories: new SqliteCategoryRepository(database),
    activities: new SqliteActivityRepository(database),
    trackingFields: new SqliteTrackingFieldRepository(database),
  };
}

/**
 * Initializes the shared Logger database and returns the organization
 * repositories bound to that connection.
 */
export async function openSqliteOrganizationRepositories(): Promise<SqliteOrganizationRepositories> {
  const { database } = await initializeLoggerDatabase();
  return createSqliteOrganizationRepositories(database);
}
