
import type {
  CalendarDate,
  DurationSeconds,
  SessionFieldValue,
  UnitReference,
  UtcTimestamp,
} from '../value-objects';

import type { TargetValue } from '../entities/targets';

import type {
  TargetType,
  TrackingFieldType,
} from '../enums';

import {
  assertNumericMilli,
} from './numeric';

import { DomainValidationError } from '../errors/domain-validation-error';

function fail(message: string, code: string): never {
  throw new DomainValidationError(message, code);
}

/**
 * Validates a real calendar date in YYYY-MM-DD format.
 */
export function assertCalendarDate(value: CalendarDate): void {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    fail('Calendar date must use YYYY-MM-DD format.', 'INVALID_CALENDAR_DATE');
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    fail('Calendar date is not a valid date.', 'INVALID_CALENDAR_DATE');
  }
}

/**
 * Requires canonical UTC ISO-8601 timestamps with milliseconds.
 * Example: 2026-12-28T10:30:00.000Z
 */
export function assertUtcTimestamp(value: UtcTimestamp): void {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)
  ) {
    fail('Timestamp must use canonical UTC ISO-8601 format.', 'INVALID_UTC_TIMESTAMP');
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime()) || date.toISOString() !== value) {
    fail('Timestamp is not a valid UTC timestamp.', 'INVALID_UTC_TIMESTAMP');
  }
}

/**
 * Duration is represented as non-negative whole seconds.
 */
export function assertDurationSeconds(value: DurationSeconds): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    fail(
      'Duration must be a non-negative safe integer.',
      'INVALID_DURATION_SECONDS',
    );
  }
}

/**
 * Validates a unit reference without performing unit conversion.
 */
export function assertUnitReference(value: unknown): void {
  if (typeof value !== 'object' || value === null) {
    fail('Unit reference must be an object.', 'INVALID_UNIT_REFERENCE');
  }

  const unit = value as {
    kind?: unknown;
    code?: unknown;
    label?: unknown;
  };

  switch (unit.kind) {
    case 'none':
      return;

    case 'predefined':
      if (
        typeof unit.code !== 'string' ||
        unit.code.trim().length === 0
      ) {
        fail(
          'Predefined unit code cannot be empty.',
          'INVALID_UNIT_REFERENCE',
        );
      }
      return;

    case 'custom':
      if (
        typeof unit.label !== 'string' ||
        unit.label.trim().length === 0
      ) {
        fail(
          'Custom unit label cannot be empty.',
          'INVALID_UNIT_REFERENCE',
        );
      }
      return;

    default:
      fail('Unknown unit reference kind.', 'INVALID_UNIT_REFERENCE');
  }
}

/**
 * Validates an inclusive effective date range.
 * A null end date means the range has no defined end.
 */
export function assertDateRange(
  effectiveFrom: CalendarDate,
  effectiveTo: CalendarDate | null,
): void {
  assertCalendarDate(effectiveFrom);

  if (effectiveTo === null) {
    return;
  }

  assertCalendarDate(effectiveTo);

  if (effectiveTo < effectiveFrom) {
    fail(
      'Effective end date cannot be earlier than start date.',
      'INVALID_DATE_RANGE',
    );
  }
}

/**
 * Validates a recorded session value against its tracking-field type.
 */
export function assertSessionFieldValue(
  fieldType: TrackingFieldType,
  value: SessionFieldValue,
): void {
  if (typeof value !== 'object' || value === null) {
    fail('Session field value must be an object.', 'INVALID_SESSION_VALUE');
  }

  if (value.type !== fieldType) {
    fail(
      'Session value type does not match the tracking-field type.',
      'SESSION_VALUE_TYPE_MISMATCH',
    );
  }

  switch (value.type) {
    case 'boolean':
      if (typeof value.value !== 'boolean') {
        fail('Boolean value must be true or false.', 'INVALID_SESSION_VALUE');
      }
      return;

    case 'numeric':
      assertNumericMilli(value.valueMilli);
      assertUnitReference(value.unit);
      return;

    case 'text':
      if (typeof value.value !== 'string' || value.value.length > 5000) {
        fail(
          'Text value must be a string of at most 5,000 characters.',
          'INVALID_SESSION_TEXT',
        );
      }
      return;

    case 'time':
      assertDurationSeconds(value.valueSeconds);
      return;

    default:
      fail('Unknown session value type.', 'INVALID_SESSION_VALUE');
  }
}

/**
 * Validates a target value against its target type.
 */
export function assertTargetValue(
  targetType: TargetType,
  value: TargetValue,
): void {
  if (typeof value !== 'object' || value === null) {
    fail('Target value must be an object.', 'INVALID_TARGET_VALUE');
  }

  if (value.type !== targetType) {
    fail(
      'Target value type does not match the target type.',
      'TARGET_VALUE_TYPE_MISMATCH',
    );
  }

  switch (value.type) {
    case 'boolean':
      if (value.value !== true) {
        fail(
          'A boolean target must represent true.',
          'INVALID_TARGET_VALUE',
        );
      }
      return;

    case 'numeric':
      assertNumericMilli(value.valueMilli);
      assertUnitReference(value.unit);
      return;

    case 'time':
      assertDurationSeconds(value.valueSeconds);
      return;

    default:
      fail('Unknown target value type.', 'INVALID_TARGET_VALUE');
  }
}
