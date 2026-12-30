import type { TrackingField } from '../../../domain/entities';
import type { TrackingFieldRepository } from '../../../domain/ports';
import type { SqliteExecutor } from '../database/sqlite-executor';
import { withPersistenceError } from '../database/persistence';
import {
  mapTrackingFieldRow,
  trackingFieldSaveParams,
  type TrackingFieldRow,
} from '../mappers/tracking-field-mapper';

const TRACKING_FIELD_COLUMNS = `
  id,
  activity_id,
  name,
  field_type,
  unit_kind,
  unit_code,
  sort_order,
  archived_at,
  deleted_at,
  created_at,
  updated_at
`;

const SAVE_TRACKING_FIELD_SQL = `
INSERT INTO tracking_fields (
  id,
  activity_id,
  name,
  field_type,
  unit_kind,
  unit_code,
  sort_order,
  archived_at,
  deleted_at,
  created_at,
  updated_at
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
ON CONFLICT(id) DO UPDATE SET
  activity_id = excluded.activity_id,
  name = excluded.name,
  field_type = excluded.field_type,
  unit_kind = excluded.unit_kind,
  unit_code = excluded.unit_code,
  sort_order = excluded.sort_order,
  archived_at = excluded.archived_at,
  deleted_at = excluded.deleted_at,
  created_at = excluded.created_at,
  updated_at = excluded.updated_at
`;

/**
 * SQLite adapter for `TrackingFieldRepository`.
 *
 * List queries are ordered by `sort_order`, then `id`. `save` writes every
 * domain field, including unit kind and code.
 */
export class SqliteTrackingFieldRepository implements TrackingFieldRepository {
  constructor(private readonly database: SqliteExecutor) {}

  async findById(id: string): Promise<TrackingField | null> {
    return withPersistenceError(`Could not load tracking field "${id}".`, async () => {
      const row = await this.database.getFirstAsync<TrackingFieldRow>(
        `SELECT ${TRACKING_FIELD_COLUMNS} FROM tracking_fields WHERE id = ?`,
        [id],
      );

      return row ? mapTrackingFieldRow(row) : null;
    });
  }

  async listByActivity(activityId: string): Promise<readonly TrackingField[]> {
    return withPersistenceError(
      `Could not list tracking fields for activity "${activityId}".`,
      async () => {
        const rows = await this.database.getAllAsync<TrackingFieldRow>(
          `SELECT ${TRACKING_FIELD_COLUMNS}
           FROM tracking_fields
           WHERE activity_id = ?
             AND archived_at IS NULL
             AND deleted_at IS NULL
           ORDER BY sort_order ASC, id ASC`,
          [activityId],
        );

        return rows.map(mapTrackingFieldRow);
      },
    );
  }

  async listArchived(): Promise<readonly TrackingField[]> {
    return withPersistenceError('Could not list archived tracking fields.', async () => {
      const rows = await this.database.getAllAsync<TrackingFieldRow>(
        `SELECT ${TRACKING_FIELD_COLUMNS}
         FROM tracking_fields
         WHERE archived_at IS NOT NULL
           AND deleted_at IS NULL
         ORDER BY sort_order ASC, id ASC`,
      );

      return rows.map(mapTrackingFieldRow);
    });
  }

  async listDeleted(): Promise<readonly TrackingField[]> {
    return withPersistenceError('Could not list deleted tracking fields.', async () => {
      const rows = await this.database.getAllAsync<TrackingFieldRow>(
        `SELECT ${TRACKING_FIELD_COLUMNS}
         FROM tracking_fields
         WHERE deleted_at IS NOT NULL
         ORDER BY sort_order ASC, id ASC`,
      );

      return rows.map(mapTrackingFieldRow);
    });
  }

  async save(field: TrackingField): Promise<void> {
    await withPersistenceError(`Could not save tracking field "${field.id}".`, async () => {
      await this.database.runAsync(SAVE_TRACKING_FIELD_SQL, [...trackingFieldSaveParams(field)]);
    });
  }
}
