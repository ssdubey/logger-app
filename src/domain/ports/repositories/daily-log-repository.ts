import type { DailyActivityEntry, DailyEntryFieldSnapshot } from '../../entities';
import type { CalendarDate, UtcTimestamp } from '../../value-objects';

/**
 * Persistence for daily entries and the field snapshots captured with them.
 *
 * Snapshot reads return domain objects. They do not expose stored JSON or
 * SQL column names.
 *
 * `findEntryById` and `findEntryByActivityAndDate` return an entry whether
 * or not it is soft-deleted. `listEntriesByDate` returns only entries whose
 * `deletedAt` is null, including entries that are disabled for that date.
 * `listDeletedEntries` returns soft-deleted entries that have not been
 * purged. `listEntriesPurgeableAt` returns soft-deleted entries whose
 * `purgeAfter` is set and is at or before `asOf`.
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
