import type { DailyActivityEntry, DailyEntryFieldSnapshot } from '../../entities';
import type { CalendarDate, UtcTimestamp } from '../../value-objects';

/**
 * Persistence for daily entries and the field snapshots captured with them.
 *
 * Snapshot reads return domain objects. They do not expose stored JSON or
 * SQL column names. Soft-deleted entries remain available for Recently
 * Deleted until a use case purges them.
 */
export interface DailyLogRepository {
  findEntryById(id: string): Promise<DailyActivityEntry | null>;
  findEntryByActivityAndDate(
    activityId: string,
    logDate: CalendarDate,
  ): Promise<DailyActivityEntry | null>;
  listEntriesByDate(logDate: CalendarDate): Promise<readonly DailyActivityEntry[]>;
  listDeletedEntries(): Promise<readonly DailyActivityEntry[]>;
  listEntriesPurgeableAt(asOf: UtcTimestamp): Promise<readonly DailyActivityEntry[]>;
  saveEntry(entry: DailyActivityEntry): Promise<void>;
  listFieldSnapshots(dailyEntryId: string): Promise<readonly DailyEntryFieldSnapshot[]>;
  saveFieldSnapshot(snapshot: DailyEntryFieldSnapshot): Promise<void>;
  deleteFieldSnapshotsForEntry(dailyEntryId: string): Promise<void>;
  deleteEntryPermanently(id: string): Promise<void>;
}
