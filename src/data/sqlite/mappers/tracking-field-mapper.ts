import type { TrackingField } from '../../../domain/entities';
import {
  requireStoredInteger,
  requireStoredNullableString,
  requireStoredString,
} from '../database/persistence';
import { mapStoredFieldType, mapStoredUnit, unitCodeFromReference } from './unit-mapper';

export interface TrackingFieldRow {
  id: unknown;
  activity_id: unknown;
  name: unknown;
  field_type: unknown;
  unit_kind: unknown;
  unit_code: unknown;
  sort_order: unknown;
  archived_at: unknown;
  deleted_at: unknown;
  created_at: unknown;
  updated_at: unknown;
}

export function mapTrackingFieldRow(row: TrackingFieldRow): TrackingField {
  return {
    id: requireStoredString(row.id, 'tracking_fields.id'),
    activityId: requireStoredString(row.activity_id, 'tracking_fields.activity_id'),
    name: requireStoredString(row.name, 'tracking_fields.name'),
    fieldType: mapStoredFieldType(row.field_type, 'tracking_fields.field_type'),
    unit: mapStoredUnit(
      row.unit_kind,
      row.unit_code,
      'tracking_fields.unit_kind',
      'tracking_fields.unit_code',
    ),
    sortOrder: requireStoredInteger(row.sort_order, 'tracking_fields.sort_order'),
    archivedAt: requireStoredNullableString(row.archived_at, 'tracking_fields.archived_at'),
    deletedAt: requireStoredNullableString(row.deleted_at, 'tracking_fields.deleted_at'),
    createdAt: requireStoredString(row.created_at, 'tracking_fields.created_at'),
    updatedAt: requireStoredString(row.updated_at, 'tracking_fields.updated_at'),
  };
}

export function trackingFieldSaveParams(
  field: TrackingField,
): readonly [
  string,
  string,
  string,
  string,
  string,
  string | null,
  number,
  string | null,
  string | null,
  string,
  string,
] {
  return [
    field.id,
    field.activityId,
    field.name,
    field.fieldType,
    field.unit.kind,
    unitCodeFromReference(field.unit),
    field.sortOrder,
    field.archivedAt,
    field.deletedAt,
    field.createdAt,
    field.updatedAt,
  ];
}
