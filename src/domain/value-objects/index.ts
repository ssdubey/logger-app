/**
 * Calendar date in YYYY-MM-DD format.
 *
 * This is a type-level distinction only. Format and calendar validity
 * will be enforced by domain validation in Step 2.
 */
export type CalendarDate = string;

/**
 * UTC timestamp in ISO-8601 format.
 *
 * Example: 2026-12-28T10:30:00.000Z
 */
export type UtcTimestamp = string;

/**
 * Integer representation of a numeric value multiplied by 1,000.
 *
 * Example:
 *   12.345 -> 12345
 *   -0.125 -> -125
 *
 * Safe-integer and range validation will be implemented in Step 2.
 */
export type NumericMilli = number;

/**
 * Duration represented as whole seconds.
 *
 * Non-negative integer validation will be implemented in Step 2.
 */
export type DurationSeconds = number;

/**
 * A unit reference is independent of platform and presentation.
 *
 * Predefined units use stable catalogue codes.
 * Custom units retain the user's label and are never automatically
 * converted to predefined units or other custom units.
 */
export type UnitReference =
  | {
      kind: 'none';
    }
  | {
      kind: 'predefined';
      code: string;
    }
  | {
      kind: 'custom';
      label: string;
    };

/**
 * JSON-compatible values used for persisted configuration and
 * versioned undo payloads.
 */
export type JsonPrimitive = string | number | boolean | null;

export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };

export type JsonObject = {
  [key: string]: JsonValue;
};

/**
 * Category information captured when a daily entry is created.
 * It must not depend on the current category hierarchy.
 */
export interface CategoryPathSnapshotItem {
  categoryId: string;
  name: string;
  sortOrder: number;
}

/**
 * Values recorded in a session.
 *
 * Numeric values use exact integer milli-units.
 * The original unit is retained with the numeric value.
 */
export type SessionFieldValue =
  | {
      type: 'boolean';
      value: boolean;
    }
  | {
      type: 'numeric';
      valueMilli: NumericMilli;
      unit: UnitReference;
    }
  | {
      type: 'text';
      value: string;
    }
  | {
      type: 'time';
      valueSeconds: DurationSeconds;
    };
