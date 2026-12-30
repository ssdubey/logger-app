import type { TrackingFieldType } from '../enums';
import { DomainValidationError } from '../errors/domain-validation-error';
import { UNIT_CATALOGUE } from '../units/catalogue';
import type { UnitReference } from '../value-objects';
import { assertUnitReference } from './common';

const predefinedUnitCodes = new Set<string>(UNIT_CATALOGUE.map((unit) => unit.code));

/**
 * Trims a user-supplied name and rejects empty values.
 */
export function normalizeRequiredName(value: string, label: string): string {
  if (typeof value !== 'string') {
    throw new DomainValidationError(`${label} must be text.`, 'INVALID_NAME');
  }

  const trimmed = value.trim();

  if (trimmed.length === 0) {
    throw new DomainValidationError(`${label} cannot be empty.`, 'INVALID_NAME');
  }

  return trimmed;
}

/**
 * Validates that a sort order is a non-negative safe integer.
 */
export function assertSortOrder(value: number): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new DomainValidationError(
      'Sort order must be a non-negative safe integer.',
      'INVALID_SORT_ORDER',
    );
  }
}

/**
 * Validates and normalizes a tracking field's unit configuration.
 *
 * Non-numeric fields must use `{ kind: 'none' }`. Numeric fields may use
 * no unit, a known predefined catalogue unit, or a trimmed custom label.
 */
export function normalizeTrackingFieldUnit(
  fieldType: TrackingFieldType,
  unit: UnitReference,
): UnitReference {
  assertUnitReference(unit);

  if (fieldType !== 'numeric') {
    if (unit.kind !== 'none') {
      throw new DomainValidationError(
        'Units can only be configured for numeric tracking fields.',
        'INVALID_FIELD_UNIT',
      );
    }

    return { kind: 'none' };
  }

  switch (unit.kind) {
    case 'none':
      return { kind: 'none' };

    case 'predefined': {
      const code = unit.code.trim();
      if (!predefinedUnitCodes.has(code)) {
        throw new DomainValidationError(
          `Unknown predefined unit code "${code}".`,
          'UNKNOWN_PREDEFINED_UNIT',
        );
      }
      return { kind: 'predefined', code };
    }

    case 'custom': {
      const label = unit.label.trim();
      if (label.length === 0) {
        throw new DomainValidationError('Custom unit label cannot be empty.', 'INVALID_FIELD_UNIT');
      }
      return { kind: 'custom', label };
    }
  }
}
