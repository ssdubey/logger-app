import type { TrackingField } from '../../../domain/entities';
import { TrackingFieldType, UnitKind } from '../../../domain/enums';
import { PersistenceError } from '../../../domain/ports';
import type { UnitReference } from '../../../domain/value-objects';
import {
  requireStoredInteger,
  requireStoredNullableString,
  requireStoredString,
} from '../database/persistence';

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
    fieldType: mapFieldType(row.field_type),
    unit: mapUnit(row.unit_kind, row.unit_code),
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

function mapFieldType(value: unknown): TrackingField['fieldType'] {
  const fieldType = requireStoredString(value, 'tracking_fields.field_type');

  if (
    fieldType === TrackingFieldType.BOOLEAN ||
    fieldType === TrackingFieldType.NUMERIC ||
    fieldType === TrackingFieldType.TEXT ||
    fieldType === TrackingFieldType.TIME
  ) {
    return fieldType;
  }

  throw new PersistenceError(`Stored tracking_fields.field_type "${fieldType}" is not supported.`);
}

function mapUnit(kindValue: unknown, codeValue: unknown): UnitReference {
  const kind = requireStoredString(kindValue, 'tracking_fields.unit_kind');
  const code = requireStoredNullableString(codeValue, 'tracking_fields.unit_code');

  if (kind === UnitKind.NONE) {
    if (code !== null) {
      throw new PersistenceError('Stored tracking field unit kind "none" cannot have a unit code.');
    }

    return { kind: 'none' };
  }

  if (code === null || code.trim().length === 0) {
    throw new PersistenceError(`Stored tracking field unit kind "${kind}" requires a unit code.`);
  }

  if (kind === UnitKind.PREDEFINED) {
    return { kind: 'predefined', code };
  }

  if (kind === UnitKind.CUSTOM) {
    return { kind: 'custom', label: code };
  }

  throw new PersistenceError(`Stored tracking_fields.unit_kind "${kind}" is not supported.`);
}

function unitCodeFromReference(unit: UnitReference): string | null {
  if (unit.kind === 'none') {
    return null;
  }

  if (unit.kind === 'predefined') {
    return unit.code;
  }

  return unit.label;
}
