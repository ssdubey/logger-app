import type { ActivitySchedule, ScheduleDateException } from '../../../domain/entities';
import type { ScheduleRepository } from '../../../domain/ports';
import type { CalendarDate } from '../../../domain/value-objects';
import { withPersistenceError } from '../database/persistence';
import type { SqliteExecutor } from '../database/sqlite-executor';
import {
  activityScheduleSaveParams,
  mapActivityScheduleRow,
  mapScheduleDateExceptionRow,
  scheduleDateExceptionSaveParams,
  type ActivityScheduleRow,
  type ScheduleDateExceptionRow,
} from '../mappers/schedule-mapper';

const SCHEDULE_COLUMNS = `
  id,
  activity_id,
  weekdays_json,
  effective_from,
  effective_to,
  is_active,
  created_at,
  updated_at
`;

const EXCEPTION_COLUMNS = `
  id,
  schedule_id,
  exception_date,
  is_scheduled
`;

const SAVE_SCHEDULE_SQL = `
INSERT INTO activity_schedules (
  id,
  activity_id,
  weekdays_json,
  effective_from,
  effective_to,
  is_active,
  created_at,
  updated_at
) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
ON CONFLICT(id) DO UPDATE SET
  activity_id = excluded.activity_id,
  weekdays_json = excluded.weekdays_json,
  effective_from = excluded.effective_from,
  effective_to = excluded.effective_to,
  is_active = excluded.is_active,
  created_at = excluded.created_at,
  updated_at = excluded.updated_at
`;

const SAVE_EXCEPTION_SQL = `
INSERT INTO schedule_date_exceptions (
  id,
  schedule_id,
  exception_date,
  is_scheduled
) VALUES (?, ?, ?, ?)
ON CONFLICT(id) DO UPDATE SET
  schedule_id = excluded.schedule_id,
  exception_date = excluded.exception_date,
  is_scheduled = excluded.is_scheduled
`;

/**
 * SQLite adapter for `ScheduleRepository`.
 *
 * `findScheduleEffectiveOn` returns the active schedule whose date range
 * includes the requested date. Weekday and exception evaluation belong to
 * the use case. If more than one active range matches, the latest
 * `effective_from` wins.
 */
export class SqliteScheduleRepository implements ScheduleRepository {
  constructor(private readonly database: SqliteExecutor) {}

  async findScheduleById(id: string): Promise<ActivitySchedule | null> {
    return withPersistenceError(`Could not load schedule "${id}".`, async () => {
      const row = await this.database.getFirstAsync<ActivityScheduleRow>(
        `SELECT ${SCHEDULE_COLUMNS} FROM activity_schedules WHERE id = ?`,
        [id],
      );

      return row ? mapActivityScheduleRow(row) : null;
    });
  }

  async listSchedulesByActivity(activityId: string): Promise<readonly ActivitySchedule[]> {
    return withPersistenceError(
      `Could not list schedules for activity "${activityId}".`,
      async () => {
        const rows = await this.database.getAllAsync<ActivityScheduleRow>(
          `SELECT ${SCHEDULE_COLUMNS}
           FROM activity_schedules
           WHERE activity_id = ?
           ORDER BY effective_from ASC, id ASC`,
          [activityId],
        );

        return rows.map(mapActivityScheduleRow);
      },
    );
  }

  async findScheduleEffectiveOn(
    activityId: string,
    date: CalendarDate,
  ): Promise<ActivitySchedule | null> {
    return withPersistenceError(
      `Could not load the schedule for activity "${activityId}" on ${date}.`,
      async () => {
        const row = await this.database.getFirstAsync<ActivityScheduleRow>(
          `SELECT ${SCHEDULE_COLUMNS}
           FROM activity_schedules
           WHERE activity_id = ?
             AND is_active = 1
             AND effective_from <= ?
             AND (effective_to IS NULL OR effective_to >= ?)
           ORDER BY effective_from DESC, id ASC
           LIMIT 1`,
          [activityId, date, date],
        );

        return row ? mapActivityScheduleRow(row) : null;
      },
    );
  }

  async saveSchedule(schedule: ActivitySchedule): Promise<void> {
    await withPersistenceError(`Could not save schedule "${schedule.id}".`, async () => {
      await this.database.runAsync(SAVE_SCHEDULE_SQL, [...activityScheduleSaveParams(schedule)]);
    });
  }

  async listExceptions(scheduleId: string): Promise<readonly ScheduleDateException[]> {
    return withPersistenceError(
      `Could not list exceptions for schedule "${scheduleId}".`,
      async () => {
        const rows = await this.database.getAllAsync<ScheduleDateExceptionRow>(
          `SELECT ${EXCEPTION_COLUMNS}
           FROM schedule_date_exceptions
           WHERE schedule_id = ?
           ORDER BY exception_date ASC, id ASC`,
          [scheduleId],
        );

        return rows.map(mapScheduleDateExceptionRow);
      },
    );
  }

  async findException(
    scheduleId: string,
    date: CalendarDate,
  ): Promise<ScheduleDateException | null> {
    return withPersistenceError(
      `Could not load the exception for schedule "${scheduleId}" on ${date}.`,
      async () => {
        const row = await this.database.getFirstAsync<ScheduleDateExceptionRow>(
          `SELECT ${EXCEPTION_COLUMNS}
           FROM schedule_date_exceptions
           WHERE schedule_id = ?
             AND exception_date = ?`,
          [scheduleId, date],
        );

        return row ? mapScheduleDateExceptionRow(row) : null;
      },
    );
  }

  async saveException(exception: ScheduleDateException): Promise<void> {
    await withPersistenceError(`Could not save schedule exception "${exception.id}".`, async () => {
      await this.database.runAsync(SAVE_EXCEPTION_SQL, [
        ...scheduleDateExceptionSaveParams(exception),
      ]);
    });
  }

  async deleteException(id: string): Promise<void> {
    await withPersistenceError(`Could not delete schedule exception "${id}".`, async () => {
      await this.database.runAsync('DELETE FROM schedule_date_exceptions WHERE id = ?', [id]);
    });
  }
}
