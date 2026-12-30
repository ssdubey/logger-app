import type { DailyEntryFieldSnapshot } from '../../../domain/entities';
import { requireStoredInteger, requireStoredString } from '../database/persistence';
import { mapStoredFieldType, mapStoredUnit, unitCodeFromReference } from './unit-mapper';

export interface DailyEntryFieldSnapshotRow {
  id: unknown;
  daily_entry_id: unknown;
  tracking_field_id: unknown;
  field_name_snapshot: unknown;
  field_type: unknown;
  unit_kind: unknown;
  unit_code: unknown;
  sort_order: unknown;
}

export function mapDailyEntryFieldSnapshotRow(
  row: DailyEntryFieldSnapshotRow,
): DailyEntryFieldSnapshot {
  return {
    id: requireStoredString(row.id, 'daily_entry_field_snapshots.id'),
    dailyEntryId: requireStoredString(
      row.daily_entry_id,
      'daily_entry_field_snapshots.daily_entry_id',
    ),
    trackingFieldId: requireStoredString(
      row.tracking_field_id,
      'daily_entry_field_snapshots.tracking_field_id',
    ),
    fieldNameSnapshot: requireStoredString(
      row.field_name_snapshot,
      'daily_entry_field_snapshots.field_name_snapshot',
    ),
    fieldType: mapStoredFieldType(row.field_type, 'daily_entry_field_snapshots.field_type'),
    unit: mapStoredUnit(
      row.unit_kind,
      row.unit_code,
      'daily_entry_field_snapshots.unit_kind',
      'daily_entry_field_snapshots.unit_code',
    ),
    sortOrder: requireStoredInteger(row.sort_order, 'daily_entry_field_snapshots.sort_order'),
  };
}

export function dailyEntryFieldSnapshotSaveParams(
  snapshot: DailyEntryFieldSnapshot,
): readonly [string, string, string, string, string, string, string | null, number] {
  return [
    snapshot.id,
    snapshot.dailyEntryId,
    snapshot.trackingFieldId,
    snapshot.fieldNameSnapshot,
    snapshot.fieldType,
    snapshot.unit.kind,
    unitCodeFromReference(snapshot.unit),
    snapshot.sortOrder,
  ];
}
