import type { Activity } from '../../../domain/entities';
import type { ActivityRepository } from '../../../domain/ports';
import type { SqliteExecutor } from '../database/sqlite-executor';
import { withPersistenceError } from '../database/persistence';
import { activitySaveParams, mapActivityRow, type ActivityRow } from '../mappers/activity-mapper';

const ACTIVITY_COLUMNS = `
  id,
  category_id,
  name,
  sort_order,
  archived_at,
  deleted_at,
  created_at,
  updated_at
`;

const SAVE_ACTIVITY_SQL = `
INSERT INTO activities (
  id,
  category_id,
  name,
  sort_order,
  archived_at,
  deleted_at,
  created_at,
  updated_at
) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
ON CONFLICT(id) DO UPDATE SET
  category_id = excluded.category_id,
  name = excluded.name,
  sort_order = excluded.sort_order,
  archived_at = excluded.archived_at,
  deleted_at = excluded.deleted_at,
  created_at = excluded.created_at,
  updated_at = excluded.updated_at
`;

/**
 * SQLite adapter for `ActivityRepository`.
 *
 * A null `categoryId` is the root level. List queries are ordered by
 * `sort_order`, then `id`. `save` writes every domain field.
 */
export class SqliteActivityRepository implements ActivityRepository {
  constructor(private readonly database: SqliteExecutor) {}

  async findById(id: string): Promise<Activity | null> {
    return withPersistenceError(`Could not load activity "${id}".`, async () => {
      const row = await this.database.getFirstAsync<ActivityRow>(
        `SELECT ${ACTIVITY_COLUMNS} FROM activities WHERE id = ?`,
        [id],
      );

      return row ? mapActivityRow(row) : null;
    });
  }

  async listByCategory(categoryId: string | null): Promise<readonly Activity[]> {
    return withPersistenceError('Could not list activities.', async () => {
      const rows =
        categoryId === null
          ? await this.database.getAllAsync<ActivityRow>(
              `SELECT ${ACTIVITY_COLUMNS}
               FROM activities
               WHERE category_id IS NULL
                 AND archived_at IS NULL
                 AND deleted_at IS NULL
               ORDER BY sort_order ASC, id ASC`,
            )
          : await this.database.getAllAsync<ActivityRow>(
              `SELECT ${ACTIVITY_COLUMNS}
               FROM activities
               WHERE category_id = ?
                 AND archived_at IS NULL
                 AND deleted_at IS NULL
               ORDER BY sort_order ASC, id ASC`,
              [categoryId],
            );

      return rows.map(mapActivityRow);
    });
  }

  async listArchived(): Promise<readonly Activity[]> {
    return withPersistenceError('Could not list archived activities.', async () => {
      const rows = await this.database.getAllAsync<ActivityRow>(
        `SELECT ${ACTIVITY_COLUMNS}
         FROM activities
         WHERE archived_at IS NOT NULL
           AND deleted_at IS NULL
         ORDER BY sort_order ASC, id ASC`,
      );

      return rows.map(mapActivityRow);
    });
  }

  async listDeleted(): Promise<readonly Activity[]> {
    return withPersistenceError('Could not list deleted activities.', async () => {
      const rows = await this.database.getAllAsync<ActivityRow>(
        `SELECT ${ACTIVITY_COLUMNS}
         FROM activities
         WHERE deleted_at IS NOT NULL
         ORDER BY sort_order ASC, id ASC`,
      );

      return rows.map(mapActivityRow);
    });
  }

  async save(activity: Activity): Promise<void> {
    await withPersistenceError(`Could not save activity "${activity.id}".`, async () => {
      await this.database.runAsync(SAVE_ACTIVITY_SQL, [...activitySaveParams(activity)]);
    });
  }
}
