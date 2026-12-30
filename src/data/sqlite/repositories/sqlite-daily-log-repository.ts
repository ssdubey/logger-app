import type { DailyActivityEntry, DailyEntryFieldSnapshot } from '../../../domain/entities';
import type { DailyLogRepository } from '../../../domain/ports';
import type { CalendarDate, UtcTimestamp } from '../../../domain/value-objects';
import { withPersistenceError } from '../database/persistence';
import type { SqliteExecutor } from '../database/sqlite-executor';
import {
  dailyActivityEntrySaveParams,
  mapDailyActivityEntryRow,
  type DailyActivityEntryRow,
} from '../mappers/daily-log-mapper';
import {
  dailyEntryFieldSnapshotSaveParams,
  mapDailyEntryFieldSnapshotRow,
  type DailyEntryFieldSnapshotRow,
} from '../mappers/field-snapshot-mapper';

const ENTRY_COLUMNS = `
  id,
  activity_id,
  log_date,
  source,
  is_enabled,
  activity_name_snapshot,
  category_path_snapshot_json,
  manual_status_override,
  manual_override_at,
  deleted_at,
  purge_after,
  created_at,
  updated_at
`;

const SNAPSHOT_COLUMNS = `
  id,
  daily_entry_id,
  tracking_field_id,
  field_name_snapshot,
  field_type,
  unit_kind,
  unit_code,
  sort_order
`;

const SAVE_ENTRY_SQL = `
INSERT INTO daily_activity_entries (
  id,
  activity_id,
  log_date,
  source,
  is_enabled,
  activity_name_snapshot,
  category_path_snapshot_json,
  manual_status_override,
  manual_override_at,
  deleted_at,
  purge_after,
  created_at,
  updated_at
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
ON CONFLICT(id) DO UPDATE SET
  activity_id = excluded.activity_id,
  log_date = excluded.log_date,
  source = excluded.source,
  is_enabled = excluded.is_enabled,
  activity_name_snapshot = excluded.activity_name_snapshot,
  category_path_snapshot_json = excluded.category_path_snapshot_json,
  manual_status_override = excluded.manual_status_override,
  manual_override_at = excluded.manual_override_at,
  deleted_at = excluded.deleted_at,
  purge_after = excluded.purge_after,
  created_at = excluded.created_at,
  updated_at = excluded.updated_at
`;

const SAVE_SNAPSHOT_SQL = `
INSERT INTO daily_entry_field_snapshots (
  id,
  daily_entry_id,
  tracking_field_id,
  field_name_snapshot,
  field_type,
  unit_kind,
  unit_code,
  sort_order
) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
ON CONFLICT(id) DO UPDATE SET
  daily_entry_id = excluded.daily_entry_id,
  tracking_field_id = excluded.tracking_field_id,
  field_name_snapshot = excluded.field_name_snapshot,
  field_type = excluded.field_type,
  unit_kind = excluded.unit_kind,
  unit_code = excluded.unit_code,
  sort_order = excluded.sort_order
`;

/**
 * SQLite adapter for `DailyLogRepository`.
 *
 * Lookups by id or activity/date include soft-deleted entries.
 * `listEntriesByDate` returns entries whose `deleted_at` is null, including
 * disabled entries. Permanent deletion issues multiple statements. Call it
 * inside an application transaction when the whole delete must be atomic.
 */
export class SqliteDailyLogRepository implements DailyLogRepository {
  constructor(private readonly database: SqliteExecutor) {}

  async findEntryById(id: string): Promise<DailyActivityEntry | null> {
    return withPersistenceError(`Could not load daily entry "${id}".`, async () => {
      const row = await this.database.getFirstAsync<DailyActivityEntryRow>(
        `SELECT ${ENTRY_COLUMNS} FROM daily_activity_entries WHERE id = ?`,
        [id],
      );

      return row ? mapDailyActivityEntryRow(row) : null;
    });
  }

  async findEntryByActivityAndDate(
    activityId: string,
    logDate: CalendarDate,
  ): Promise<DailyActivityEntry | null> {
    return withPersistenceError(
      `Could not load the daily entry for activity "${activityId}" on ${logDate}.`,
      async () => {
        const row = await this.database.getFirstAsync<DailyActivityEntryRow>(
          `SELECT ${ENTRY_COLUMNS}
           FROM daily_activity_entries
           WHERE activity_id = ?
             AND log_date = ?`,
          [activityId, logDate],
        );

        return row ? mapDailyActivityEntryRow(row) : null;
      },
    );
  }

  async listEntriesByDate(logDate: CalendarDate): Promise<readonly DailyActivityEntry[]> {
    return withPersistenceError(`Could not list daily entries for ${logDate}.`, async () => {
      const rows = await this.database.getAllAsync<DailyActivityEntryRow>(
        `SELECT ${ENTRY_COLUMNS}
         FROM daily_activity_entries
         WHERE log_date = ?
           AND deleted_at IS NULL
         ORDER BY activity_id ASC, id ASC`,
        [logDate],
      );

      return rows.map(mapDailyActivityEntryRow);
    });
  }

  async listDeletedEntries(): Promise<readonly DailyActivityEntry[]> {
    return withPersistenceError('Could not list deleted daily entries.', async () => {
      const rows = await this.database.getAllAsync<DailyActivityEntryRow>(
        `SELECT ${ENTRY_COLUMNS}
         FROM daily_activity_entries
         WHERE deleted_at IS NOT NULL
         ORDER BY deleted_at ASC, id ASC`,
      );

      return rows.map(mapDailyActivityEntryRow);
    });
  }

  async listEntriesPurgeableAt(asOf: UtcTimestamp): Promise<readonly DailyActivityEntry[]> {
    return withPersistenceError('Could not list purgeable daily entries.', async () => {
      const rows = await this.database.getAllAsync<DailyActivityEntryRow>(
        `SELECT ${ENTRY_COLUMNS}
         FROM daily_activity_entries
         WHERE deleted_at IS NOT NULL
           AND purge_after IS NOT NULL
           AND purge_after <= ?
         ORDER BY purge_after ASC, id ASC`,
        [asOf],
      );

      return rows.map(mapDailyActivityEntryRow);
    });
  }

  async saveEntry(entry: DailyActivityEntry): Promise<void> {
    await withPersistenceError(`Could not save daily entry "${entry.id}".`, async () => {
      await this.database.runAsync(SAVE_ENTRY_SQL, [...dailyActivityEntrySaveParams(entry)]);
    });
  }

  async listFieldSnapshots(dailyEntryId: string): Promise<readonly DailyEntryFieldSnapshot[]> {
    return withPersistenceError(
      `Could not list field snapshots for daily entry "${dailyEntryId}".`,
      async () => {
        const rows = await this.database.getAllAsync<DailyEntryFieldSnapshotRow>(
          `SELECT ${SNAPSHOT_COLUMNS}
           FROM daily_entry_field_snapshots
           WHERE daily_entry_id = ?
           ORDER BY sort_order ASC, id ASC`,
          [dailyEntryId],
        );

        return rows.map(mapDailyEntryFieldSnapshotRow);
      },
    );
  }

  async saveFieldSnapshot(snapshot: DailyEntryFieldSnapshot): Promise<void> {
    await withPersistenceError(`Could not save field snapshot "${snapshot.id}".`, async () => {
      await this.database.runAsync(SAVE_SNAPSHOT_SQL, [
        ...dailyEntryFieldSnapshotSaveParams(snapshot),
      ]);
    });
  }

  async deleteFieldSnapshotsForEntry(dailyEntryId: string): Promise<void> {
    await withPersistenceError(
      `Could not delete field snapshots for daily entry "${dailyEntryId}".`,
      async () => {
        await this.database.runAsync(
          'DELETE FROM daily_entry_field_snapshots WHERE daily_entry_id = ?',
          [dailyEntryId],
        );
      },
    );
  }

  async deleteEntryPermanently(id: string): Promise<void> {
    await withPersistenceError(`Could not permanently delete daily entry "${id}".`, async () => {
      await this.database.runAsync('DELETE FROM session_values WHERE daily_entry_id = ?', [id]);
      await this.database.runAsync('DELETE FROM sessions WHERE daily_entry_id = ?', [id]);
      await this.database.runAsync(
        'DELETE FROM daily_entry_field_snapshots WHERE daily_entry_id = ?',
        [id],
      );
      await this.database.runAsync('DELETE FROM daily_activity_entries WHERE id = ?', [id]);
    });
  }
}
