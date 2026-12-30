import type { ActivitySchedule, ScheduleDateException } from '../../../domain/entities';
import type { Weekday } from '../../../domain/enums';
import { PersistenceError } from '../../../domain/ports';
import {
  booleanFlag,
  requireStoredBooleanFlag,
  requireStoredNullableString,
  requireStoredString,
} from '../database/persistence';
import { parseStoredJson, serializeJson } from './json-mapper';

export interface ActivityScheduleRow {
  id: unknown;
  activity_id: unknown;
  weekdays_json: unknown;
  effective_from: unknown;
  effective_to: unknown;
  is_active: unknown;
  created_at: unknown;
  updated_at: unknown;
}

export interface ScheduleDateExceptionRow {
  id: unknown;
  schedule_id: unknown;
  exception_date: unknown;
  is_scheduled: unknown;
}

export function mapActivityScheduleRow(row: ActivityScheduleRow): ActivitySchedule {
  return {
    id: requireStoredString(row.id, 'activity_schedules.id'),
    activityId: requireStoredString(row.activity_id, 'activity_schedules.activity_id'),
    weekdays: mapWeekdays(row.weekdays_json),
    effectiveFrom: requireStoredString(row.effective_from, 'activity_schedules.effective_from'),
    effectiveTo: requireStoredNullableString(row.effective_to, 'activity_schedules.effective_to'),
    isActive: requireStoredBooleanFlag(row.is_active, 'activity_schedules.is_active'),
    createdAt: requireStoredString(row.created_at, 'activity_schedules.created_at'),
    updatedAt: requireStoredString(row.updated_at, 'activity_schedules.updated_at'),
  };
}

export function activityScheduleSaveParams(
  schedule: ActivitySchedule,
): readonly [string, string, string, string, string | null, 0 | 1, string, string] {
  return [
    schedule.id,
    schedule.activityId,
    serializeJson(schedule.weekdays),
    schedule.effectiveFrom,
    schedule.effectiveTo,
    booleanFlag(schedule.isActive),
    schedule.createdAt,
    schedule.updatedAt,
  ];
}

export function mapScheduleDateExceptionRow(row: ScheduleDateExceptionRow): ScheduleDateException {
  return {
    id: requireStoredString(row.id, 'schedule_date_exceptions.id'),
    scheduleId: requireStoredString(row.schedule_id, 'schedule_date_exceptions.schedule_id'),
    exceptionDate: requireStoredString(
      row.exception_date,
      'schedule_date_exceptions.exception_date',
    ),
    isScheduled: requireStoredBooleanFlag(
      row.is_scheduled,
      'schedule_date_exceptions.is_scheduled',
    ),
  };
}

export function scheduleDateExceptionSaveParams(
  exception: ScheduleDateException,
): readonly [string, string, string, 0 | 1] {
  return [
    exception.id,
    exception.scheduleId,
    exception.exceptionDate,
    booleanFlag(exception.isScheduled),
  ];
}

function mapWeekdays(value: unknown): Weekday[] {
  const parsed = parseStoredJson(value, 'activity_schedules.weekdays_json');

  if (!Array.isArray(parsed)) {
    throw new PersistenceError('Stored activity_schedules.weekdays_json is not an array.');
  }

  return parsed.map((item, index) => mapWeekday(item, index));
}

function mapWeekday(value: unknown, index: number): Weekday {
  if (
    value === 1 ||
    value === 2 ||
    value === 3 ||
    value === 4 ||
    value === 5 ||
    value === 6 ||
    value === 7
  ) {
    return value;
  }

  throw new PersistenceError(
    `Stored activity_schedules.weekdays_json[${index}] is not a weekday from 1 to 7.`,
  );
}
