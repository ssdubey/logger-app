import type {
  Activity,
  DailyActivityEntry,
  DailyEntryFieldSnapshot,
  TrackingField,
} from '../../../domain/entities';
import { DailyEntrySource, TrackingFieldType } from '../../../domain/enums';
import { PersistenceError } from '../../../domain/ports';
import { SqliteDailyLogRepository } from '../repositories/sqlite-daily-log-repository';
import {
  BEFORE_PURGE,
  CREATED_AT,
  DELETED_AT,
  LATER_UPDATED_AT,
  LOG_DATE,
  openOrganizationTestDatabase,
  PURGE_AFTER,
  PURGE_AS_OF,
  UPDATED_AT,
  type OrganizationTestDatabase,
} from './organization-test-database';

function activity(id: string, name: string): Activity {
  return {
    id,
    categoryId: null,
    name,
    sortOrder: 0,
    archivedAt: null,
    deletedAt: null,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
  };
}

function trackingField(id: string, name: string): TrackingField {
  return {
    id,
    activityId: 'activity-1',
    name,
    fieldType: TrackingFieldType.NUMERIC,
    unit: { kind: 'predefined', code: 'length.metre' },
    sortOrder: 0,
    archivedAt: null,
    deletedAt: null,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
  };
}

function entry(
  overrides: Partial<DailyActivityEntry> & Pick<DailyActivityEntry, 'id'>,
): DailyActivityEntry {
  return {
    activityId: 'activity-1',
    logDate: LOG_DATE,
    source: DailyEntrySource.SCHEDULED,
    isEnabled: true,
    activityNameSnapshot: 'Run',
    categoryPathSnapshot: [{ categoryId: 'category-1', name: 'Health', sortOrder: 0 }],
    manualStatusOverride: null,
    manualOverrideAt: null,
    deletedAt: null,
    purgeAfter: null,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    ...overrides,
  };
}

function snapshot(
  overrides: Partial<DailyEntryFieldSnapshot> & Pick<DailyEntryFieldSnapshot, 'id'>,
): DailyEntryFieldSnapshot {
  return {
    dailyEntryId: 'entry-1',
    trackingFieldId: 'field-1',
    fieldNameSnapshot: 'Distance',
    fieldType: TrackingFieldType.NUMERIC,
    unit: { kind: 'predefined', code: 'length.metre' },
    sortOrder: 0,
    ...overrides,
  };
}

describe('SqliteDailyLogRepository', () => {
  let harness: OrganizationTestDatabase;

  beforeEach(async () => {
    harness = await openOrganizationTestDatabase();
    await harness.activities.save(activity('activity-1', 'Run'));
    await harness.activities.save(activity('activity-2', 'Walk'));
    await harness.trackingFields.save(trackingField('field-1', 'Distance'));
  });

  afterEach(() => {
    harness.close();
  });

  it('inserts and retrieves a daily entry by id and by activity/date', async () => {
    const saved = entry({ id: 'entry-1' });

    await harness.dailyLogs.saveEntry(saved);

    await expect(harness.dailyLogs.findEntryById(saved.id)).resolves.toEqual(saved);
    await expect(
      harness.dailyLogs.findEntryByActivityAndDate('activity-1', LOG_DATE),
    ).resolves.toEqual(saved);
    await expect(harness.dailyLogs.findEntryById('missing')).resolves.toBeNull();
    await expect(
      harness.dailyLogs.findEntryByActivityAndDate('activity-1', '2026-12-29'),
    ).resolves.toBeNull();
  });

  it('updates every stored daily-entry field without losing values', async () => {
    await harness.dailyLogs.saveEntry(entry({ id: 'entry-1' }));

    const updated = entry({
      id: 'entry-1',
      activityId: 'activity-2',
      logDate: '2026-12-31',
      source: DailyEntrySource.MANUAL,
      isEnabled: false,
      activityNameSnapshot: 'Evening walk',
      categoryPathSnapshot: [],
      manualStatusOverride: 'partially-completed',
      manualOverrideAt: LATER_UPDATED_AT,
      deletedAt: null,
      purgeAfter: null,
      createdAt: CREATED_AT,
      updatedAt: LATER_UPDATED_AT,
    });
    await harness.dailyLogs.saveEntry(updated);

    await expect(harness.dailyLogs.findEntryById('entry-1')).resolves.toEqual(updated);
  });

  it('lists non-deleted entries for a date, including disabled entries', async () => {
    const enabled = entry({ id: 'entry-enabled' });
    const disabled = entry({
      id: 'entry-disabled',
      activityId: 'activity-2',
      isEnabled: false,
      activityNameSnapshot: 'Walk',
    });
    const deleted = entry({
      id: 'entry-deleted',
      activityId: 'activity-2',
      logDate: '2026-12-28',
      deletedAt: DELETED_AT,
      purgeAfter: PURGE_AFTER,
    });

    await harness.dailyLogs.saveEntry(enabled);
    await harness.dailyLogs.saveEntry(disabled);
    await harness.dailyLogs.saveEntry(
      entry({
        id: 'entry-other-date',
        activityId: 'activity-2',
        logDate: '2026-12-29',
        activityNameSnapshot: 'Walk',
      }),
    );
    await harness.dailyLogs.saveEntry(deleted);

    await expect(harness.dailyLogs.listEntriesByDate(LOG_DATE)).resolves.toEqual([
      enabled,
      disabled,
    ]);
  });

  it('keeps deleted and purgeable entry lists distinct and still finds deleted entries', async () => {
    const deleted = entry({
      id: 'entry-deleted',
      deletedAt: DELETED_AT,
      purgeAfter: PURGE_AFTER,
    });
    const deletedWithoutDeadline = entry({
      id: 'entry-deleted-open',
      activityId: 'activity-2',
      deletedAt: DELETED_AT,
      purgeAfter: null,
    });

    await harness.dailyLogs.saveEntry(deleted);
    await harness.dailyLogs.saveEntry(deletedWithoutDeadline);

    await expect(harness.dailyLogs.findEntryById(deleted.id)).resolves.toEqual(deleted);
    await expect(
      harness.dailyLogs.findEntryByActivityAndDate('activity-1', LOG_DATE),
    ).resolves.toEqual(deleted);
    await expect(harness.dailyLogs.listDeletedEntries()).resolves.toEqual([
      deleted,
      deletedWithoutDeadline,
    ]);
    await expect(harness.dailyLogs.listEntriesPurgeableAt(BEFORE_PURGE)).resolves.toEqual([]);
    await expect(harness.dailyLogs.listEntriesPurgeableAt(PURGE_AS_OF)).resolves.toEqual([deleted]);
  });

  it('round-trips and updates field snapshots for a daily entry', async () => {
    await harness.dailyLogs.saveEntry(entry({ id: 'entry-1' }));
    const original = snapshot({ id: 'snapshot-1' });

    await harness.dailyLogs.saveFieldSnapshot(original);
    await expect(harness.dailyLogs.listFieldSnapshots('entry-1')).resolves.toEqual([original]);

    const updated = snapshot({
      id: 'snapshot-1',
      fieldNameSnapshot: 'Custom distance',
      unit: { kind: 'custom', label: 'laps' },
      sortOrder: 2,
    });
    await harness.dailyLogs.saveFieldSnapshot(updated);

    await expect(harness.dailyLogs.listFieldSnapshots('entry-1')).resolves.toEqual([updated]);
  });

  it('permanently deletes an entry and its snapshots, sessions and values', async () => {
    await harness.dailyLogs.saveEntry(entry({ id: 'entry-1' }));
    await harness.dailyLogs.saveFieldSnapshot(snapshot({ id: 'snapshot-1' }));
    await harness.sessions.saveSession({
      id: 'session-1',
      dailyEntryId: 'entry-1',
      sortOrder: 0,
      deletedAt: null,
      purgeAfter: null,
      createdAt: CREATED_AT,
      updatedAt: UPDATED_AT,
    });
    await harness.sessions.saveValue({
      id: 'value-1',
      sessionId: 'session-1',
      dailyEntryId: 'entry-1',
      fieldSnapshotId: 'snapshot-1',
      value: {
        type: 'numeric',
        valueMilli: 1500,
        unit: { kind: 'predefined', code: 'length.metre' },
      },
      createdAt: CREATED_AT,
      updatedAt: UPDATED_AT,
    });

    await harness.dailyLogs.deleteEntryPermanently('entry-1');

    await expect(harness.dailyLogs.findEntryById('entry-1')).resolves.toBeNull();
    await expect(harness.dailyLogs.listFieldSnapshots('entry-1')).resolves.toEqual([]);
    await expect(harness.sessions.findSessionById('session-1')).resolves.toBeNull();
    await expect(harness.sessions.listValuesBySession('session-1')).resolves.toEqual([]);
  });

  it('rejects a second entry for the same activity and date', async () => {
    await harness.dailyLogs.saveEntry(entry({ id: 'entry-1' }));

    await expect(
      harness.dailyLogs.saveEntry(entry({ id: 'entry-duplicate', activityNameSnapshot: 'Run' })),
    ).rejects.toBeInstanceOf(PersistenceError);
  });

  it('rejects a second snapshot for the same entry and tracking field', async () => {
    await harness.dailyLogs.saveEntry(entry({ id: 'entry-1' }));
    await harness.dailyLogs.saveFieldSnapshot(snapshot({ id: 'snapshot-1' }));

    await expect(
      harness.dailyLogs.saveFieldSnapshot(snapshot({ id: 'snapshot-2' })),
    ).rejects.toBeInstanceOf(PersistenceError);
  });

  it('translates a missing activity foreign key into PersistenceError', async () => {
    await expect(
      harness.dailyLogs.saveEntry(entry({ id: 'entry-orphan', activityId: 'missing-activity' })),
    ).rejects.toBeInstanceOf(PersistenceError);
  });

  it('translates a missing daily-entry parent when saving a snapshot', async () => {
    await expect(
      harness.dailyLogs.saveFieldSnapshot(snapshot({ id: 'snapshot-orphan' })),
    ).rejects.toBeInstanceOf(PersistenceError);
  });

  it('refuses to delete snapshots while session values still reference them', async () => {
    await harness.dailyLogs.saveEntry(entry({ id: 'entry-1' }));
    await harness.dailyLogs.saveFieldSnapshot(snapshot({ id: 'snapshot-1' }));
    await harness.sessions.saveSession({
      id: 'session-1',
      dailyEntryId: 'entry-1',
      sortOrder: 0,
      deletedAt: null,
      purgeAfter: null,
      createdAt: CREATED_AT,
      updatedAt: UPDATED_AT,
    });
    await harness.sessions.saveValue({
      id: 'value-1',
      sessionId: 'session-1',
      dailyEntryId: 'entry-1',
      fieldSnapshotId: 'snapshot-1',
      value: { type: 'numeric', valueMilli: 0, unit: { kind: 'none' } },
      createdAt: CREATED_AT,
      updatedAt: UPDATED_AT,
    });

    await expect(harness.dailyLogs.deleteFieldSnapshotsForEntry('entry-1')).rejects.toBeInstanceOf(
      PersistenceError,
    );
  });

  it('translates unexpected storage failures into PersistenceError', async () => {
    const repository = new SqliteDailyLogRepository({
      execAsync: harness.database.execAsync.bind(harness.database),
      runAsync: async () => {
        throw new Error('disk I/O error');
      },
      getFirstAsync: harness.database.getFirstAsync.bind(harness.database),
      getAllAsync: harness.database.getAllAsync.bind(harness.database),
    });

    await expect(repository.saveEntry(entry({ id: 'entry-1' }))).rejects.toEqual(
      expect.objectContaining({
        name: 'PersistenceError',
        message: 'Could not save daily entry "entry-1".',
      }),
    );
  });
});
