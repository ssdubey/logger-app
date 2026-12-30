import type { SessionValue } from '../../../domain/entities';
import { PersistenceError } from '../../../domain/ports';
import type { SessionFieldValue, UnitReference } from '../../../domain/value-objects';
import {
  booleanFlag,
  requireStoredBooleanFlag,
  requireStoredInteger,
  requireStoredString,
} from '../database/persistence';
import { mapStoredUnit, unitCodeFromReference } from './unit-mapper';

export interface SessionValueRow {
  id: unknown;
  session_id: unknown;
  daily_entry_id: unknown;
  field_snapshot_id: unknown;
  value_type: unknown;
  bool_value: unknown;
  numeric_milli: unknown;
  text_value: unknown;
  time_seconds: unknown;
  unit_kind: unknown;
  unit_code: unknown;
  created_at: unknown;
  updated_at: unknown;
}

export function mapSessionValueRow(row: SessionValueRow): SessionValue {
  return {
    id: requireStoredString(row.id, 'session_values.id'),
    sessionId: requireStoredString(row.session_id, 'session_values.session_id'),
    dailyEntryId: requireStoredString(row.daily_entry_id, 'session_values.daily_entry_id'),
    fieldSnapshotId: requireStoredString(row.field_snapshot_id, 'session_values.field_snapshot_id'),
    value: mapSessionFieldValue(row),
    createdAt: requireStoredString(row.created_at, 'session_values.created_at'),
    updatedAt: requireStoredString(row.updated_at, 'session_values.updated_at'),
  };
}

export function sessionValueSaveParams(
  value: SessionValue,
): readonly [
  string,
  string,
  string,
  string,
  string,
  0 | 1 | null,
  number | null,
  string | null,
  number | null,
  string,
  string | null,
  string,
  string,
] {
  const columns = columnsFromValue(value.value);

  return [
    value.id,
    value.sessionId,
    value.dailyEntryId,
    value.fieldSnapshotId,
    value.value.type,
    columns.boolValue,
    columns.numericMilli,
    columns.textValue,
    columns.timeSeconds,
    columns.unit.kind,
    unitCodeFromReference(columns.unit),
    value.createdAt,
    value.updatedAt,
  ];
}

function mapSessionFieldValue(row: SessionValueRow): SessionFieldValue {
  const valueType = requireStoredString(row.value_type, 'session_values.value_type');

  if (valueType === 'boolean') {
    return {
      type: 'boolean',
      value: requireStoredBooleanFlag(row.bool_value, 'session_values.bool_value'),
    };
  }

  if (valueType === 'numeric') {
    return {
      type: 'numeric',
      valueMilli: requireStoredInteger(row.numeric_milli, 'session_values.numeric_milli'),
      unit: mapStoredUnit(
        row.unit_kind,
        row.unit_code,
        'session_values.unit_kind',
        'session_values.unit_code',
      ),
    };
  }

  if (valueType === 'text') {
    return {
      type: 'text',
      value: requireStoredString(row.text_value, 'session_values.text_value'),
    };
  }

  if (valueType === 'time') {
    return {
      type: 'time',
      valueSeconds: requireStoredInteger(row.time_seconds, 'session_values.time_seconds'),
    };
  }

  throw new PersistenceError(`Stored session_values.value_type "${valueType}" is not supported.`);
}

function columnsFromValue(value: SessionFieldValue): {
  boolValue: 0 | 1 | null;
  numericMilli: number | null;
  textValue: string | null;
  timeSeconds: number | null;
  unit: UnitReference;
} {
  if (value.type === 'boolean') {
    return {
      boolValue: booleanFlag(value.value),
      numericMilli: null,
      textValue: null,
      timeSeconds: null,
      unit: { kind: 'none' },
    };
  }

  if (value.type === 'numeric') {
    return {
      boolValue: null,
      numericMilli: value.valueMilli,
      textValue: null,
      timeSeconds: null,
      unit: value.unit,
    };
  }

  if (value.type === 'text') {
    return {
      boolValue: null,
      numericMilli: null,
      textValue: value.value,
      timeSeconds: null,
      unit: { kind: 'none' },
    };
  }

  return {
    boolValue: null,
    numericMilli: null,
    textValue: null,
    timeSeconds: value.valueSeconds,
    unit: { kind: 'none' },
  };
}
