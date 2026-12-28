export const TrackingFieldType = {
  BOOLEAN: 'boolean',
  NUMERIC: 'numeric',
  TEXT: 'text',
  TIME: 'time',
} as const;

export type TrackingFieldType = (typeof TrackingFieldType)[keyof typeof TrackingFieldType];

export const UnitKind = {
  NONE: 'none',
  PREDEFINED: 'predefined',
  CUSTOM: 'custom',
} as const;

export type UnitKind = (typeof UnitKind)[keyof typeof UnitKind];

export const DailyEntrySource = {
  SCHEDULED: 'scheduled',
  MANUAL: 'manual',
  DUPLICATED: 'duplicated',
} as const;

export type DailyEntrySource = (typeof DailyEntrySource)[keyof typeof DailyEntrySource];

export const CompletionStatus = {
  NOT_STARTED: 'not-started',
  PARTIALLY_COMPLETED: 'partially-completed',
  COMPLETED: 'completed',
} as const;

export type CompletionStatus = (typeof CompletionStatus)[keyof typeof CompletionStatus];

export const TargetType = {
  BOOLEAN: 'boolean',
  NUMERIC: 'numeric',
  TIME: 'time',
} as const;

export type TargetType = (typeof TargetType)[keyof typeof TargetType];

export const UndoOperationType = {
  DELETE_CATEGORY: 'delete-category',
  DELETE_ACTIVITY: 'delete-activity',
  DELETE_TRACKING_FIELD: 'delete-tracking-field',
  BULK_DELETE: 'bulk-delete',
  BULK_MOVE: 'bulk-move',
  TARGET_CHANGE: 'target-change',
  CONFIGURATION_CHANGE: 'configuration-change',
  UNIT_CHANGE: 'unit-change',
  FIELD_TYPE_CHANGE: 'field-type-change',
} as const;

export type UndoOperationType = (typeof UndoOperationType)[keyof typeof UndoOperationType];

/**
 * ISO-8601 weekday numbering:
 * Monday = 1, Sunday = 7.
 */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;
