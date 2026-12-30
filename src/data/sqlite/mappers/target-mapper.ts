import type { DailyTargetOverride, Target, TargetValue } from '../../../domain/entities';
import { TargetType } from '../../../domain/enums';
import { PersistenceError } from '../../../domain/ports';
import type { UnitReference } from '../../../domain/value-objects';
import {
  booleanFlag,
  requireStoredBooleanFlag,
  requireStoredInteger,
  requireStoredNullableString,
  requireStoredString,
} from '../database/persistence';
import { mapStoredUnit, unitCodeFromReference } from './unit-mapper';

export interface TargetRow {
  id: unknown;
  tracking_field_id: unknown;
  effective_from: unknown;
  effective_to: unknown;
  target_type: unknown;
  bool_target: unknown;
  numeric_milli: unknown;
  unit_kind: unknown;
  unit_code: unknown;
  time_seconds: unknown;
  created_at: unknown;
  updated_at: unknown;
}

export interface DailyTargetOverrideRow {
  id: unknown;
  tracking_field_id: unknown;
  log_date: unknown;
  is_removed: unknown;
  target_type: unknown;
  bool_target: unknown;
  numeric_milli: unknown;
  unit_kind: unknown;
  unit_code: unknown;
  time_seconds: unknown;
  created_at: unknown;
  updated_at: unknown;
}

export function mapTargetRow(row: TargetRow): Target {
  const value = mapTargetValue(row, 'targets');
  const targetType = mapTargetType(row.target_type, 'targets.target_type');

  if (targetType !== value.type) {
    throw new PersistenceError(
      'Stored targets.target_type does not match the stored target value.',
    );
  }

  return {
    id: requireStoredString(row.id, 'targets.id'),
    trackingFieldId: requireStoredString(row.tracking_field_id, 'targets.tracking_field_id'),
    targetType,
    value,
    effectiveFrom: requireStoredString(row.effective_from, 'targets.effective_from'),
    effectiveTo: requireStoredNullableString(row.effective_to, 'targets.effective_to'),
    createdAt: requireStoredString(row.created_at, 'targets.created_at'),
    updatedAt: requireStoredString(row.updated_at, 'targets.updated_at'),
  };
}

export function targetSaveParams(
  target: Target,
): readonly [
  string,
  string,
  string,
  string | null,
  string,
  0 | 1 | null,
  number | null,
  string,
  string | null,
  number | null,
  string,
  string,
] {
  const columns = columnsFromTargetValue(target.value);

  return [
    target.id,
    target.trackingFieldId,
    target.effectiveFrom,
    target.effectiveTo,
    target.targetType,
    columns.boolTarget,
    columns.numericMilli,
    columns.unit.kind,
    unitCodeFromReference(columns.unit),
    columns.timeSeconds,
    target.createdAt,
    target.updatedAt,
  ];
}

export function mapDailyTargetOverrideRow(row: DailyTargetOverrideRow): DailyTargetOverride {
  const removed = requireStoredBooleanFlag(row.is_removed, 'daily_target_overrides.is_removed');

  return {
    id: requireStoredString(row.id, 'daily_target_overrides.id'),
    trackingFieldId: requireStoredString(
      row.tracking_field_id,
      'daily_target_overrides.tracking_field_id',
    ),
    logDate: requireStoredString(row.log_date, 'daily_target_overrides.log_date'),
    value: removed ? null : mapTargetValue(row, 'daily_target_overrides'),
    createdAt: requireStoredString(row.created_at, 'daily_target_overrides.created_at'),
    updatedAt: requireStoredString(row.updated_at, 'daily_target_overrides.updated_at'),
  };
}

export function dailyTargetOverrideSaveParams(
  override: DailyTargetOverride,
): readonly [
  string,
  string,
  string,
  0 | 1,
  string | null,
  0 | 1 | null,
  number | null,
  string,
  string | null,
  number | null,
  string,
  string,
] {
  if (override.value === null) {
    return [
      override.id,
      override.trackingFieldId,
      override.logDate,
      1,
      null,
      null,
      null,
      'none',
      null,
      null,
      override.createdAt,
      override.updatedAt,
    ];
  }

  const columns = columnsFromTargetValue(override.value);

  return [
    override.id,
    override.trackingFieldId,
    override.logDate,
    0,
    override.value.type,
    columns.boolTarget,
    columns.numericMilli,
    columns.unit.kind,
    unitCodeFromReference(columns.unit),
    columns.timeSeconds,
    override.createdAt,
    override.updatedAt,
  ];
}

function mapTargetType(value: unknown, field: string): Target['targetType'] {
  const targetType = requireStoredString(value, field);

  if (
    targetType === TargetType.BOOLEAN ||
    targetType === TargetType.NUMERIC ||
    targetType === TargetType.TIME
  ) {
    return targetType;
  }

  throw new PersistenceError(`Stored ${field} "${targetType}" is not supported.`);
}

function mapTargetValue(
  row: {
    target_type: unknown;
    bool_target: unknown;
    numeric_milli: unknown;
    unit_kind: unknown;
    unit_code: unknown;
    time_seconds: unknown;
  },
  table: string,
): TargetValue {
  const targetType = mapTargetType(row.target_type, `${table}.target_type`);

  if (targetType === 'boolean') {
    return {
      type: 'boolean',
      value: requireStoredBooleanFlag(row.bool_target, `${table}.bool_target`),
    };
  }

  if (targetType === 'numeric') {
    return {
      type: 'numeric',
      valueMilli: requireStoredInteger(row.numeric_milli, `${table}.numeric_milli`),
      unit: mapStoredUnit(row.unit_kind, row.unit_code, `${table}.unit_kind`, `${table}.unit_code`),
    };
  }

  return {
    type: 'time',
    valueSeconds: requireStoredInteger(row.time_seconds, `${table}.time_seconds`),
  };
}

function columnsFromTargetValue(value: TargetValue): {
  boolTarget: 0 | 1 | null;
  numericMilli: number | null;
  timeSeconds: number | null;
  unit: UnitReference;
} {
  if (value.type === 'boolean') {
    return {
      boolTarget: booleanFlag(value.value),
      numericMilli: null,
      timeSeconds: null,
      unit: { kind: 'none' },
    };
  }

  if (value.type === 'numeric') {
    return {
      boolTarget: null,
      numericMilli: value.valueMilli,
      timeSeconds: null,
      unit: value.unit,
    };
  }

  return {
    boolTarget: null,
    numericMilli: null,
    timeSeconds: value.valueSeconds,
    unit: { kind: 'none' },
  };
}
