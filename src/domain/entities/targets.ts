import type { TargetType } from '../enums';
import type {
  CalendarDate,
  DurationSeconds,
  NumericMilli,
  UnitReference,
  UtcTimestamp,
} from '../value-objects';

export type TargetValue =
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
      type: 'time';
      valueSeconds: DurationSeconds;
    };

export interface Target {
  id: string;
  trackingFieldId: string;
  targetType: TargetType;
  value: TargetValue;

  effectiveFrom: CalendarDate;
  effectiveTo: CalendarDate | null;

  createdAt: UtcTimestamp;
  updatedAt: UtcTimestamp;
}

/**
 * A date-specific target replacement.
 *
 * A null value explicitly means that no target applies on this date.
 * It does not delete or modify the recurring Target.
 */
export interface DailyTargetOverride {
  id: string;
  trackingFieldId: string;
  logDate: CalendarDate;
  value: TargetValue | null;

  createdAt: UtcTimestamp;
  updatedAt: UtcTimestamp;
}
