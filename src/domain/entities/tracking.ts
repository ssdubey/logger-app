import type { TrackingFieldType } from '../enums';
import type { UtcTimestamp, UnitReference } from '../value-objects';

export interface TrackingField {
  id: string;
  activityId: string;
  name: string;
  fieldType: TrackingFieldType;
  unit: UnitReference;
  sortOrder: number;
  archivedAt: UtcTimestamp | null;
  deletedAt: UtcTimestamp | null;
  createdAt: UtcTimestamp;
  updatedAt: UtcTimestamp;
}

/**
 * Captures the tracking-field configuration associated with
 * a particular daily activity entry.
 *
 * Historical session values refer to this snapshot rather than
 * relying on the current TrackingField configuration.
 */
export interface DailyEntryFieldSnapshot {
  id: string;
  dailyEntryId: string;
  trackingFieldId: string;
  fieldNameSnapshot: string;
  fieldType: TrackingFieldType;
  unit: UnitReference;
  sortOrder: number;
}
