import type { DailyTargetOverride, Target } from '../../../domain/entities';
import type { TargetRepository } from '../../../domain/ports';
import type { CalendarDate } from '../../../domain/value-objects';
import { withPersistenceError } from '../database/persistence';
import type { SqliteExecutor } from '../database/sqlite-executor';
import {
  dailyTargetOverrideSaveParams,
  mapDailyTargetOverrideRow,
  mapTargetRow,
  targetSaveParams,
  type DailyTargetOverrideRow,
  type TargetRow,
} from '../mappers/target-mapper';

const TARGET_COLUMNS = `
  id,
  tracking_field_id,
  effective_from,
  effective_to,
  target_type,
  bool_target,
  numeric_milli,
  unit_kind,
  unit_code,
  time_seconds,
  created_at,
  updated_at
`;

const OVERRIDE_COLUMNS = `
  id,
  tracking_field_id,
  log_date,
  is_removed,
  target_type,
  bool_target,
  numeric_milli,
  unit_kind,
  unit_code,
  time_seconds,
  created_at,
  updated_at
`;

const SAVE_TARGET_SQL = `
INSERT INTO targets (
  id,
  tracking_field_id,
  effective_from,
  effective_to,
  target_type,
  bool_target,
  numeric_milli,
  unit_kind,
  unit_code,
  time_seconds,
  created_at,
  updated_at
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
ON CONFLICT(id) DO UPDATE SET
  tracking_field_id = excluded.tracking_field_id,
  effective_from = excluded.effective_from,
  effective_to = excluded.effective_to,
  target_type = excluded.target_type,
  bool_target = excluded.bool_target,
  numeric_milli = excluded.numeric_milli,
  unit_kind = excluded.unit_kind,
  unit_code = excluded.unit_code,
  time_seconds = excluded.time_seconds,
  created_at = excluded.created_at,
  updated_at = excluded.updated_at
`;

const SAVE_OVERRIDE_SQL = `
INSERT INTO daily_target_overrides (
  id,
  tracking_field_id,
  log_date,
  is_removed,
  target_type,
  bool_target,
  numeric_milli,
  unit_kind,
  unit_code,
  time_seconds,
  created_at,
  updated_at
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
ON CONFLICT(id) DO UPDATE SET
  tracking_field_id = excluded.tracking_field_id,
  log_date = excluded.log_date,
  is_removed = excluded.is_removed,
  target_type = excluded.target_type,
  bool_target = excluded.bool_target,
  numeric_milli = excluded.numeric_milli,
  unit_kind = excluded.unit_kind,
  unit_code = excluded.unit_code,
  time_seconds = excluded.time_seconds,
  created_at = excluded.created_at,
  updated_at = excluded.updated_at
`;

/**
 * SQLite adapter for `TargetRepository`.
 *
 * `findTargetEffectiveOn` returns the target whose date range includes the
 * requested date. Overlap rejection belongs to the use case. If more than
 * one range matches, the latest `effective_from` wins.
 */
export class SqliteTargetRepository implements TargetRepository {
  constructor(private readonly database: SqliteExecutor) {}

  async findTargetById(id: string): Promise<Target | null> {
    return withPersistenceError(`Could not load target "${id}".`, async () => {
      const row = await this.database.getFirstAsync<TargetRow>(
        `SELECT ${TARGET_COLUMNS} FROM targets WHERE id = ?`,
        [id],
      );

      return row ? mapTargetRow(row) : null;
    });
  }

  async listTargetsByField(trackingFieldId: string): Promise<readonly Target[]> {
    return withPersistenceError(
      `Could not list targets for tracking field "${trackingFieldId}".`,
      async () => {
        const rows = await this.database.getAllAsync<TargetRow>(
          `SELECT ${TARGET_COLUMNS}
           FROM targets
           WHERE tracking_field_id = ?
           ORDER BY effective_from ASC, id ASC`,
          [trackingFieldId],
        );

        return rows.map(mapTargetRow);
      },
    );
  }

  async findTargetEffectiveOn(trackingFieldId: string, date: CalendarDate): Promise<Target | null> {
    return withPersistenceError(
      `Could not load the target for tracking field "${trackingFieldId}" on ${date}.`,
      async () => {
        const row = await this.database.getFirstAsync<TargetRow>(
          `SELECT ${TARGET_COLUMNS}
           FROM targets
           WHERE tracking_field_id = ?
             AND effective_from <= ?
             AND (effective_to IS NULL OR effective_to >= ?)
           ORDER BY effective_from DESC, id ASC
           LIMIT 1`,
          [trackingFieldId, date, date],
        );

        return row ? mapTargetRow(row) : null;
      },
    );
  }

  async saveTarget(target: Target): Promise<void> {
    await withPersistenceError(`Could not save target "${target.id}".`, async () => {
      await this.database.runAsync(SAVE_TARGET_SQL, [...targetSaveParams(target)]);
    });
  }

  async findOverride(
    trackingFieldId: string,
    logDate: CalendarDate,
  ): Promise<DailyTargetOverride | null> {
    return withPersistenceError(
      `Could not load the target override for tracking field "${trackingFieldId}" on ${logDate}.`,
      async () => {
        const row = await this.database.getFirstAsync<DailyTargetOverrideRow>(
          `SELECT ${OVERRIDE_COLUMNS}
           FROM daily_target_overrides
           WHERE tracking_field_id = ?
             AND log_date = ?`,
          [trackingFieldId, logDate],
        );

        return row ? mapDailyTargetOverrideRow(row) : null;
      },
    );
  }

  async listOverridesByField(trackingFieldId: string): Promise<readonly DailyTargetOverride[]> {
    return withPersistenceError(
      `Could not list target overrides for tracking field "${trackingFieldId}".`,
      async () => {
        const rows = await this.database.getAllAsync<DailyTargetOverrideRow>(
          `SELECT ${OVERRIDE_COLUMNS}
           FROM daily_target_overrides
           WHERE tracking_field_id = ?
           ORDER BY log_date ASC, id ASC`,
          [trackingFieldId],
        );

        return rows.map(mapDailyTargetOverrideRow);
      },
    );
  }

  async saveOverride(override: DailyTargetOverride): Promise<void> {
    await withPersistenceError(`Could not save target override "${override.id}".`, async () => {
      await this.database.runAsync(SAVE_OVERRIDE_SQL, [...dailyTargetOverrideSaveParams(override)]);
    });
  }
}
