import type {
  CalendarDate,
  CategoryPathSnapshotItem,
  SessionFieldValue,
  UtcTimestamp,
} from '../value-objects';
import type { CompletionStatus, DailyEntrySource } from '../enums';

export interface DailyActivityEntry {
  id: string;
  activityId: string;
  logDate: CalendarDate;
  source: DailyEntrySource;
  isEnabled: boolean;

  activityNameSnapshot: string;
  categoryPathSnapshot: CategoryPathSnapshotItem[];

  manualStatusOverride: CompletionStatus | null;
  manualOverrideAt: UtcTimestamp | null;

  deletedAt: UtcTimestamp | null;
  purgeAfter: UtcTimestamp | null;

  createdAt: UtcTimestamp;
  updatedAt: UtcTimestamp;
}

export interface Session {
  id: string;
  dailyEntryId: string;
  sortOrder: number;

  deletedAt: UtcTimestamp | null;
  purgeAfter: UtcTimestamp | null;

  createdAt: UtcTimestamp;
  updatedAt: UtcTimestamp;
}

/**
 * One recorded value for one field in one session.
 *
 * The discriminated SessionFieldValue union makes the value's
 * representation explicit. Its type must agree with the referenced
 * DailyEntryFieldSnapshot; validation will enforce that in Step 2.
 */
export interface SessionValue {
  id: string;
  sessionId: string;
  dailyEntryId: string;
  fieldSnapshotId: string;

  value: SessionFieldValue;

  createdAt: UtcTimestamp;
  updatedAt: UtcTimestamp;
}
