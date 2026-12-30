import { TrackingFieldType, UnitKind } from '../../../domain/enums';
import { PersistenceError } from '../../../domain/ports';
import type { UnitReference } from '../../../domain/value-objects';
import { requireStoredNullableString, requireStoredString } from '../database/persistence';

export function mapStoredFieldType(
  value: unknown,
  field: string,
): (typeof TrackingFieldType)[keyof typeof TrackingFieldType] {
  const fieldType = requireStoredString(value, field);

  if (
    fieldType === TrackingFieldType.BOOLEAN ||
    fieldType === TrackingFieldType.NUMERIC ||
    fieldType === TrackingFieldType.TEXT ||
    fieldType === TrackingFieldType.TIME
  ) {
    return fieldType;
  }

  throw new PersistenceError(`Stored ${field} "${fieldType}" is not supported.`);
}

export function mapStoredUnit(
  kindValue: unknown,
  codeValue: unknown,
  kindField: string,
  codeField: string,
): UnitReference {
  const kind = requireStoredString(kindValue, kindField);
  const code = requireStoredNullableString(codeValue, codeField);

  if (kind === UnitKind.NONE) {
    if (code !== null) {
      throw new PersistenceError(`Stored ${kindField} "none" cannot have a unit code.`);
    }

    return { kind: 'none' };
  }

  if (code === null || code.trim().length === 0) {
    throw new PersistenceError(`Stored ${kindField} "${kind}" requires a unit code.`);
  }

  if (kind === UnitKind.PREDEFINED) {
    return { kind: 'predefined', code };
  }

  if (kind === UnitKind.CUSTOM) {
    return { kind: 'custom', label: code };
  }

  throw new PersistenceError(`Stored ${kindField} "${kind}" is not supported.`);
}

export function unitCodeFromReference(unit: UnitReference): string | null {
  if (unit.kind === 'none') {
    return null;
  }

  if (unit.kind === 'predefined') {
    return unit.code;
  }

  return unit.label;
}
