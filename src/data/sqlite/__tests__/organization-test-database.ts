import { initialSchemaMigration } from '../migrations/001_initial_schema';
import { SqliteActivityRepository } from '../repositories/sqlite-activity-repository';
import { SqliteCategoryRepository } from '../repositories/sqlite-category-repository';
import { SqliteDailyLogRepository } from '../repositories/sqlite-daily-log-repository';
import { SqliteSessionRepository } from '../repositories/sqlite-session-repository';
import { SqliteTrackingFieldRepository } from '../repositories/sqlite-tracking-field-repository';
import { NodeSqliteExecutor } from './node-sqlite-executor';

export interface OrganizationTestDatabase {
  readonly database: NodeSqliteExecutor;
  readonly categories: SqliteCategoryRepository;
  readonly activities: SqliteActivityRepository;
  readonly trackingFields: SqliteTrackingFieldRepository;
  readonly dailyLogs: SqliteDailyLogRepository;
  readonly sessions: SqliteSessionRepository;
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
  await initialSchemaMigration.up(database);

  return {
    database,
    categories: new SqliteCategoryRepository(database),
    activities: new SqliteActivityRepository(database),
    trackingFields: new SqliteTrackingFieldRepository(database),
    dailyLogs: new SqliteDailyLogRepository(database),
    sessions: new SqliteSessionRepository(database),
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
