import type {
  Activity,
  DailyActivityEntry,
  DailyEntryFieldSnapshot,
  Session,
  SessionValue,
  TrackingField,
} from '../../../domain/entities';
import { DailyEntrySource, TrackingFieldType } from '../../../domain/enums';
import { PersistenceError } from '../../../domain/ports';
import { SqliteSessionRepository } from '../repositories/sqlite-session-repository';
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

function activity(): Activity {
  return {
    id: 'activity-1',
    categoryId: null,
    name: 'Run',
    sortOrder: 0,
    archivedAt: null,
    deletedAt: null,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
  };
}

function field(
  id: string,
  name: string,
  fieldType: TrackingField['fieldType'],
  unit: TrackingField['unit'] = { kind: 'none' },
): TrackingField {
  return {
    id,
    activityId: 'activity-1',
    name,
    fieldType,
    unit,
    sortOrder: 0,
    archivedAt: null,
    deletedAt: null,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
  };
}

function entry(): DailyActivityEntry {
  return {
    id: 'entry-1',
    activityId: 'activity-1',
    logDate: LOG_DATE,
    source: DailyEntrySource.SCHEDULED,
    isEnabled: true,
    activityNameSnapshot: 'Run',
    categoryPathSnapshot: [],
    manualStatusOverride: null,
    manualOverrideAt: null,
    deletedAt: null,
    purgeAfter: null,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
  };
}

function snapshot(
  id: string,
  trackingFieldId: string,
  fieldType: DailyEntryFieldSnapshot['fieldType'],
  unit: DailyEntryFieldSnapshot['unit'] = { kind: 'none' },
): DailyEntryFieldSnapshot {
  return {
    id,
    dailyEntryId: 'entry-1',
    trackingFieldId,
    fieldNameSnapshot: trackingFieldId,
    fieldType,
    unit,
    sortOrder: 0,
  };
}

function session(overrides: Partial<Session> & Pick<Session, 'id'>): Session {
  return {
    dailyEntryId: 'entry-1',
    sortOrder: 0,
    deletedAt: null,
    purgeAfter: null,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    ...overrides,
  };
}

function value(
  overrides: Partial<SessionValue> & Pick<SessionValue, 'id' | 'fieldSnapshotId' | 'value'>,
): SessionValue {
  return {
    sessionId: 'session-1',
    dailyEntryId: 'entry-1',
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    ...overrides,
  };
}

describe('SqliteSessionRepository', () => {
  let harness: OrganizationTestDatabase;

  beforeEach(async () => {
    harness = await openOrganizationTestDatabase();
    await harness.activities.save(activity());
    await harness.trackingFields.save(field('field-boolean', 'Done', TrackingFieldType.BOOLEAN));
    await harness.trackingFields.save(
      field('field-numeric', 'Distance', TrackingFieldType.NUMERIC, {
        kind: 'predefined',
        code: 'length.metre',
      }),
    );
    await harness.trackingFields.save(field('field-text', 'Notes', TrackingFieldType.TEXT));
    await harness.trackingFields.save(field('field-time', 'Duration', TrackingFieldType.TIME));
    await harness.dailyLogs.saveEntry(entry());
    await harness.dailyLogs.saveFieldSnapshot(
      snapshot('snapshot-boolean', 'field-boolean', TrackingFieldType.BOOLEAN),
    );
    await harness.dailyLogs.saveFieldSnapshot(
      snapshot('snapshot-numeric', 'field-numeric', TrackingFieldType.NUMERIC, {
        kind: 'predefined',
        code: 'length.metre',
      }),
    );
    await harness.dailyLogs.saveFieldSnapshot(
      snapshot('snapshot-text', 'field-text', TrackingFieldType.TEXT),
    );
    await harness.dailyLogs.saveFieldSnapshot(
      snapshot('snapshot-time', 'field-time', TrackingFieldType.TIME),
    );
  });

  afterEach(() => {
    harness.close();
  });

  it('inserts, retrieves and updates a session', async () => {
    const original = session({ id: 'session-1', sortOrder: 1 });
    await harness.sessions.saveSession(original);

    await expect(harness.sessions.findSessionById(original.id)).resolves.toEqual(original);
    await expect(harness.sessions.findSessionById('missing')).resolves.toBeNull();

    const updated = session({
      id: 'session-1',
      sortOrder: 3,
      deletedAt: null,
      purgeAfter: null,
      createdAt: CREATED_AT,
      updatedAt: LATER_UPDATED_AT,
    });
    await harness.sessions.saveSession(updated);

    await expect(harness.sessions.findSessionById('session-1')).resolves.toEqual(updated);
  });

  it('lists active sessions in sort order and keeps deleted sessions out of that list', async () => {
    const second = session({ id: 'session-2', sortOrder: 2 });
    const first = session({ id: 'session-1', sortOrder: 1 });
    const deleted = session({
      id: 'session-deleted',
      sortOrder: 0,
      deletedAt: DELETED_AT,
      purgeAfter: PURGE_AFTER,
    });

    await harness.sessions.saveSession(second);
    await harness.sessions.saveSession(first);
    await harness.sessions.saveSession(deleted);

    await expect(harness.sessions.listSessionsByDailyEntry('entry-1')).resolves.toEqual([
      first,
      second,
    ]);
    await expect(harness.sessions.findSessionById(deleted.id)).resolves.toEqual(deleted);
  });

  it('keeps deleted and purgeable session lists distinct', async () => {
    const deleted = session({
      id: 'session-deleted',
      deletedAt: DELETED_AT,
      purgeAfter: PURGE_AFTER,
    });
    const deletedWithoutDeadline = session({
      id: 'session-deleted-open',
      deletedAt: DELETED_AT,
      purgeAfter: null,
    });

    await harness.sessions.saveSession(deleted);
    await harness.sessions.saveSession(deletedWithoutDeadline);

    await expect(harness.sessions.listDeletedSessions()).resolves.toEqual([
      deleted,
      deletedWithoutDeadline,
    ]);
    await expect(harness.sessions.listSessionsPurgeableAt(BEFORE_PURGE)).resolves.toEqual([]);
    await expect(harness.sessions.listSessionsPurgeableAt(PURGE_AS_OF)).resolves.toEqual([deleted]);
  });

  it('round-trips boolean, numeric, text and time session values', async () => {
    await harness.sessions.saveSession(session({ id: 'session-1' }));

    const values: SessionValue[] = [
      value({
        id: 'value-boolean',
        fieldSnapshotId: 'snapshot-boolean',
        value: { type: 'boolean', value: false },
      }),
      value({
        id: 'value-numeric',
        fieldSnapshotId: 'snapshot-numeric',
        value: {
          type: 'numeric',
          valueMilli: 1500,
          unit: { kind: 'predefined', code: 'length.metre' },
        },
      }),
      value({
        id: 'value-text',
        fieldSnapshotId: 'snapshot-text',
        value: { type: 'text', value: '' },
      }),
      value({
        id: 'value-time',
        fieldSnapshotId: 'snapshot-time',
        value: { type: 'time', valueSeconds: 90 },
      }),
    ];

    for (const item of values) {
      await harness.sessions.saveValue(item);
      await expect(
        harness.sessions.findValue(item.sessionId, item.fieldSnapshotId),
      ).resolves.toEqual(item);
    }

    await expect(harness.sessions.listValuesBySession('session-1')).resolves.toEqual(values);
    await expect(harness.sessions.findValue('session-1', 'missing-snapshot')).resolves.toBeNull();
  });

  it('updates a session value without losing numeric precision', async () => {
    await harness.sessions.saveSession(session({ id: 'session-1' }));
    await harness.sessions.saveValue(
      value({
        id: 'value-numeric',
        fieldSnapshotId: 'snapshot-numeric',
        value: {
          type: 'numeric',
          valueMilli: 0,
          unit: { kind: 'predefined', code: 'length.metre' },
        },
      }),
    );

    const updated = value({
      id: 'value-numeric',
      fieldSnapshotId: 'snapshot-numeric',
      value: {
        type: 'numeric',
        valueMilli: -1250,
        unit: { kind: 'custom', label: 'laps' },
      },
      updatedAt: LATER_UPDATED_AT,
    });
    await harness.sessions.saveValue(updated);

    await expect(harness.sessions.findValue('session-1', 'snapshot-numeric')).resolves.toEqual(
      updated,
    );
  });

  it('permanently deletes a session and its values', async () => {
    await harness.sessions.saveSession(session({ id: 'session-1' }));
    await harness.sessions.saveValue(
      value({
        id: 'value-boolean',
        fieldSnapshotId: 'snapshot-boolean',
        value: { type: 'boolean', value: true },
      }),
    );

    await harness.sessions.deleteSessionPermanently('session-1');

    await expect(harness.sessions.findSessionById('session-1')).resolves.toBeNull();
    await expect(harness.sessions.listValuesBySession('session-1')).resolves.toEqual([]);
  });

  it('deletes values for a session without deleting the session', async () => {
    await harness.sessions.saveSession(session({ id: 'session-1' }));
    await harness.sessions.saveValue(
      value({
        id: 'value-text',
        fieldSnapshotId: 'snapshot-text',
        value: { type: 'text', value: 'note' },
      }),
    );

    await harness.sessions.deleteValuesForSession('session-1');

    await expect(harness.sessions.findSessionById('session-1')).resolves.toEqual(
      session({ id: 'session-1' }),
    );
    await expect(harness.sessions.listValuesBySession('session-1')).resolves.toEqual([]);
  });

  it('translates a missing daily-entry parent into PersistenceError', async () => {
    await expect(
      harness.sessions.saveSession(
        session({ id: 'session-orphan', dailyEntryId: 'missing-entry' }),
      ),
    ).rejects.toBeInstanceOf(PersistenceError);
  });

  it('rejects a second value for the same session and field snapshot', async () => {
    await harness.sessions.saveSession(session({ id: 'session-1' }));
    await harness.sessions.saveValue(
      value({
        id: 'value-1',
        fieldSnapshotId: 'snapshot-boolean',
        value: { type: 'boolean', value: true },
      }),
    );

    await expect(
      harness.sessions.saveValue(
        value({
          id: 'value-2',
          fieldSnapshotId: 'snapshot-boolean',
          value: { type: 'boolean', value: false },
        }),
      ),
    ).rejects.toBeInstanceOf(PersistenceError);
  });

  it('rejects a session value that references a snapshot from another daily entry', async () => {
    await harness.activities.save({
      id: 'activity-2',
      categoryId: null,
      name: 'Walk',
      sortOrder: 1,
      archivedAt: null,
      deletedAt: null,
      createdAt: CREATED_AT,
      updatedAt: UPDATED_AT,
    });
    await harness.trackingFields.save({
      id: 'field-other',
      activityId: 'activity-2',
      name: 'Done',
      fieldType: TrackingFieldType.BOOLEAN,
      unit: { kind: 'none' },
      sortOrder: 0,
      archivedAt: null,
      deletedAt: null,
      createdAt: CREATED_AT,
      updatedAt: UPDATED_AT,
    });
    await harness.dailyLogs.saveEntry({
      ...entry(),
      id: 'entry-2',
      activityId: 'activity-2',
      activityNameSnapshot: 'Walk',
    });
    await harness.dailyLogs.saveFieldSnapshot({
      id: 'snapshot-other',
      dailyEntryId: 'entry-2',
      trackingFieldId: 'field-other',
      fieldNameSnapshot: 'Done',
      fieldType: TrackingFieldType.BOOLEAN,
      unit: { kind: 'none' },
      sortOrder: 0,
    });
    await harness.sessions.saveSession(session({ id: 'session-1' }));

    await expect(
      harness.sessions.saveValue(
        value({
          id: 'value-cross-entry',
          fieldSnapshotId: 'snapshot-other',
          value: { type: 'boolean', value: true },
        }),
      ),
    ).rejects.toBeInstanceOf(PersistenceError);
  });

  it('rejects a text session value longer than 5,000 characters', async () => {
    await harness.sessions.saveSession(session({ id: 'session-1' }));

    await expect(
      harness.sessions.saveValue(
        value({
          id: 'value-long-text',
          fieldSnapshotId: 'snapshot-text',
          value: { type: 'text', value: 'A'.repeat(5001) },
        }),
      ),
    ).rejects.toBeInstanceOf(PersistenceError);
  });

  it('rejects a numeric session value outside the stored milli range', async () => {
    await harness.sessions.saveSession(session({ id: 'session-1' }));

    await expect(
      harness.database.runAsync(
        `INSERT INTO session_values (
          id, session_id, daily_entry_id, field_snapshot_id, value_type,
          bool_value, numeric_milli, text_value, time_seconds, unit_kind, unit_code,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          'value-range',
          'session-1',
          'entry-1',
          'snapshot-numeric',
          'numeric',
          null,
          9_000_000_000_000_001,
          null,
          null,
          'none',
          null,
          CREATED_AT,
          UPDATED_AT,
        ],
      ),
    ).rejects.toThrow(/CHECK constraint failed/);
  });

  it('translates a session-value type mismatch into PersistenceError', async () => {
    await harness.sessions.saveSession(session({ id: 'session-1' }));

    await expect(
      harness.sessions.saveValue(
        value({
          id: 'value-mismatch',
          fieldSnapshotId: 'snapshot-boolean',
          value: { type: 'text', value: 'nope' },
        }),
      ),
    ).rejects.toBeInstanceOf(PersistenceError);
  });

  it('translates unexpected storage failures into PersistenceError', async () => {
    const repository = new SqliteSessionRepository({
      execAsync: harness.database.execAsync.bind(harness.database),
      runAsync: async () => {
        throw new Error('database is locked');
      },
      getFirstAsync: harness.database.getFirstAsync.bind(harness.database),
      getAllAsync: harness.database.getAllAsync.bind(harness.database),
    });

    await expect(repository.saveSession(session({ id: 'session-1' }))).rejects.toEqual(
      expect.objectContaining({
        name: 'PersistenceError',
        message: 'Could not save session "session-1".',
      }),
    );
  });
});
