import type { DailyActivityEntry } from '../../../domain/entities';
import { CompletionStatus, DailyEntrySource } from '../../../domain/enums';
import { PersistenceError } from '../../../domain/ports';
import type { CategoryPathSnapshotItem } from '../../../domain/value-objects';
import {
  booleanFlag,
  requireStoredBooleanFlag,
  requireStoredInteger,
  requireStoredNullableString,
  requireStoredString,
} from '../database/persistence';

export interface DailyActivityEntryRow {
  id: unknown;
  activity_id: unknown;
  log_date: unknown;
  source: unknown;
  is_enabled: unknown;
  activity_name_snapshot: unknown;
  category_path_snapshot_json: unknown;
  manual_status_override: unknown;
  manual_override_at: unknown;
  deleted_at: unknown;
  purge_after: unknown;
  created_at: unknown;
  updated_at: unknown;
}

export function mapDailyActivityEntryRow(row: DailyActivityEntryRow): DailyActivityEntry {
  return {
    id: requireStoredString(row.id, 'daily_activity_entries.id'),
    activityId: requireStoredString(row.activity_id, 'daily_activity_entries.activity_id'),
    logDate: requireStoredString(row.log_date, 'daily_activity_entries.log_date'),
    source: mapSource(row.source),
    isEnabled: requireStoredBooleanFlag(row.is_enabled, 'daily_activity_entries.is_enabled'),
    activityNameSnapshot: requireStoredString(
      row.activity_name_snapshot,
      'daily_activity_entries.activity_name_snapshot',
    ),
    categoryPathSnapshot: mapCategoryPath(row.category_path_snapshot_json),
    manualStatusOverride: mapManualStatus(row.manual_status_override),
    manualOverrideAt: requireStoredNullableString(
      row.manual_override_at,
      'daily_activity_entries.manual_override_at',
    ),
    deletedAt: requireStoredNullableString(row.deleted_at, 'daily_activity_entries.deleted_at'),
    purgeAfter: requireStoredNullableString(row.purge_after, 'daily_activity_entries.purge_after'),
    createdAt: requireStoredString(row.created_at, 'daily_activity_entries.created_at'),
    updatedAt: requireStoredString(row.updated_at, 'daily_activity_entries.updated_at'),
  };
}

export function dailyActivityEntrySaveParams(
  entry: DailyActivityEntry,
): readonly [
  string,
  string,
  string,
  string,
  0 | 1,
  string,
  string,
  string | null,
  string | null,
  string | null,
  string | null,
  string,
  string,
] {
  return [
    entry.id,
    entry.activityId,
    entry.logDate,
    entry.source,
    booleanFlag(entry.isEnabled),
    entry.activityNameSnapshot,
    JSON.stringify(entry.categoryPathSnapshot),
    entry.manualStatusOverride,
    entry.manualOverrideAt,
    entry.deletedAt,
    entry.purgeAfter,
    entry.createdAt,
    entry.updatedAt,
  ];
}

function mapSource(value: unknown): DailyActivityEntry['source'] {
  const source = requireStoredString(value, 'daily_activity_entries.source');

  if (
    source === DailyEntrySource.SCHEDULED ||
    source === DailyEntrySource.MANUAL ||
    source === DailyEntrySource.DUPLICATED
  ) {
    return source;
  }

  throw new PersistenceError(`Stored daily_activity_entries.source "${source}" is not supported.`);
}

function mapManualStatus(value: unknown): DailyActivityEntry['manualStatusOverride'] {
  if (value === null) {
    return null;
  }

  const status = requireStoredString(value, 'daily_activity_entries.manual_status_override');

  if (
    status === CompletionStatus.NOT_STARTED ||
    status === CompletionStatus.PARTIALLY_COMPLETED ||
    status === CompletionStatus.COMPLETED
  ) {
    return status;
  }

  throw new PersistenceError(
    `Stored daily_activity_entries.manual_status_override "${status}" is not supported.`,
  );
}

function mapCategoryPath(value: unknown): CategoryPathSnapshotItem[] {
  const json = requireStoredString(value, 'daily_activity_entries.category_path_snapshot_json');

  let parsed: unknown;
  try {
    parsed = JSON.parse(json) as unknown;
  } catch (error) {
    throw new PersistenceError('Stored daily entry category path is not valid JSON.', {
      cause: error,
    });
  }

  if (!Array.isArray(parsed)) {
    throw new PersistenceError('Stored daily entry category path is not an array.');
  }

  return parsed.map((item, index) => mapCategoryPathItem(item, index));
}

function mapCategoryPathItem(value: unknown, index: number): CategoryPathSnapshotItem {
  if (value === null || typeof value !== 'object') {
    throw new PersistenceError(`Stored daily entry category path item ${index} is not an object.`);
  }

  const item = value as Record<string, unknown>;

  return {
    categoryId: requireStoredString(
      item.categoryId,
      `daily_activity_entries.category_path_snapshot_json[${index}].categoryId`,
    ),
    name: requireStoredString(
      item.name,
      `daily_activity_entries.category_path_snapshot_json[${index}].name`,
    ),
    sortOrder: requireStoredInteger(
      item.sortOrder,
      `daily_activity_entries.category_path_snapshot_json[${index}].sortOrder`,
    ),
  };
}
