import type { Activity, TrackingField } from '../../../domain/entities';
import { TrackingFieldType } from '../../../domain/enums';
import { PersistenceError } from '../../../domain/ports';
import { SqliteTrackingFieldRepository } from '../repositories/sqlite-tracking-field-repository';
import {
  ARCHIVED_AT,
  CREATED_AT,
  DELETED_AT,
  LATER_UPDATED_AT,
  openOrganizationTestDatabase,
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

function field(
  overrides: Partial<TrackingField> & Pick<TrackingField, 'id' | 'name' | 'fieldType'>,
): TrackingField {
  return {
    activityId: 'activity-1',
    unit: { kind: 'none' },
    sortOrder: 0,
    archivedAt: null,
    deletedAt: null,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    ...overrides,
  };
}

describe('SqliteTrackingFieldRepository', () => {
  let harness: OrganizationTestDatabase;

  beforeEach(async () => {
    harness = await openOrganizationTestDatabase();
    await harness.activities.save(activity('activity-1', 'Run'));
    await harness.activities.save(activity('activity-2', 'Walk'));
  });

  afterEach(() => {
    harness.close();
  });

  it('inserts and retrieves every supported field type and unit representation', async () => {
    const fields: TrackingField[] = [
      field({ id: 'field-boolean', name: 'Done', fieldType: TrackingFieldType.BOOLEAN }),
      field({
        id: 'field-numeric',
        name: 'Distance',
        fieldType: TrackingFieldType.NUMERIC,
        unit: { kind: 'predefined', code: 'length.metre' },
        sortOrder: 1,
      }),
      field({
        id: 'field-custom',
        name: 'Reps',
        fieldType: TrackingFieldType.NUMERIC,
        unit: { kind: 'custom', label: 'reps' },
        sortOrder: 2,
      }),
      field({
        id: 'field-text',
        name: 'Notes',
        fieldType: TrackingFieldType.TEXT,
        sortOrder: 3,
      }),
      field({
        id: 'field-time',
        name: 'Duration',
        fieldType: TrackingFieldType.TIME,
        sortOrder: 4,
      }),
    ];

    for (const item of fields) {
      await harness.trackingFields.save(item);
      await expect(harness.trackingFields.findById(item.id)).resolves.toEqual(item);
    }

    await expect(harness.trackingFields.findById('missing')).resolves.toBeNull();
  });

  it('lists only active fields for an activity', async () => {
    const active = field({
      id: 'field-active',
      name: 'Distance',
      fieldType: TrackingFieldType.NUMERIC,
      unit: { kind: 'predefined', code: 'length.kilometre' },
    });
    const archived = field({
      id: 'field-archived',
      name: 'Old distance',
      fieldType: TrackingFieldType.NUMERIC,
      archivedAt: ARCHIVED_AT,
    });
    const deleted = field({
      id: 'field-deleted',
      name: 'Removed distance',
      fieldType: TrackingFieldType.NUMERIC,
      deletedAt: DELETED_AT,
    });
    const otherActivity = field({
      id: 'field-other',
      activityId: 'activity-2',
      name: 'Steps',
      fieldType: TrackingFieldType.NUMERIC,
    });

    await harness.trackingFields.save(active);
    await harness.trackingFields.save(archived);
    await harness.trackingFields.save(deleted);
    await harness.trackingFields.save(otherActivity);

    await expect(harness.trackingFields.listByActivity('activity-1')).resolves.toEqual([active]);
  });

  it('updates every stored field without losing values', async () => {
    const original = field({
      id: 'field-1',
      name: 'Distance',
      fieldType: TrackingFieldType.NUMERIC,
      unit: { kind: 'predefined', code: 'length.metre' },
    });
    await harness.trackingFields.save(original);

    const updated = field({
      id: original.id,
      activityId: 'activity-2',
      name: 'Custom distance',
      fieldType: TrackingFieldType.NUMERIC,
      unit: { kind: 'custom', label: 'laps' },
      sortOrder: 5,
      archivedAt: ARCHIVED_AT,
      deletedAt: null,
      createdAt: CREATED_AT,
      updatedAt: LATER_UPDATED_AT,
    });
    await harness.trackingFields.save(updated);

    await expect(harness.trackingFields.findById(original.id)).resolves.toEqual(updated);
  });

  it('returns archived and deleted fields from findById and the recovery lists', async () => {
    const archived = field({
      id: 'field-archived',
      name: 'Archived',
      fieldType: TrackingFieldType.BOOLEAN,
      archivedAt: ARCHIVED_AT,
    });
    const deleted = field({
      id: 'field-deleted',
      name: 'Deleted',
      fieldType: TrackingFieldType.TEXT,
      deletedAt: DELETED_AT,
    });
    const archivedAndDeleted = field({
      id: 'field-both',
      name: 'Both',
      fieldType: TrackingFieldType.TIME,
      archivedAt: ARCHIVED_AT,
      deletedAt: DELETED_AT,
    });

    await harness.trackingFields.save(archived);
    await harness.trackingFields.save(deleted);
    await harness.trackingFields.save(archivedAndDeleted);

    await expect(harness.trackingFields.findById(archived.id)).resolves.toEqual(archived);
    await expect(harness.trackingFields.findById(deleted.id)).resolves.toEqual(deleted);
    await expect(harness.trackingFields.findById(archivedAndDeleted.id)).resolves.toEqual(
      archivedAndDeleted,
    );
    await expect(harness.trackingFields.listArchived()).resolves.toEqual([archived]);
    await expect(harness.trackingFields.listDeleted()).resolves.toEqual([
      archivedAndDeleted,
      deleted,
    ]);
  });

  it('translates a missing activity foreign key into PersistenceError', async () => {
    await expect(
      harness.trackingFields.save(
        field({
          id: 'field-orphan',
          activityId: 'missing-activity',
          name: 'Orphan',
          fieldType: TrackingFieldType.BOOLEAN,
        }),
      ),
    ).rejects.toBeInstanceOf(PersistenceError);
  });

  it('translates a schema CHECK failure into PersistenceError', async () => {
    await expect(
      harness.trackingFields.save(
        field({
          id: 'field-invalid-unit',
          name: 'Done',
          fieldType: TrackingFieldType.BOOLEAN,
          unit: { kind: 'predefined', code: 'mass.gram' },
        }),
      ),
    ).rejects.toBeInstanceOf(PersistenceError);
  });

  it('translates unexpected storage failures into PersistenceError', async () => {
    const repository = new SqliteTrackingFieldRepository({
      execAsync: harness.database.execAsync.bind(harness.database),
      runAsync: async () => {
        throw new Error('disk I/O error');
      },
      getFirstAsync: harness.database.getFirstAsync.bind(harness.database),
      getAllAsync: harness.database.getAllAsync.bind(harness.database),
    });

    await expect(
      repository.save(field({ id: 'field-1', name: 'Done', fieldType: TrackingFieldType.BOOLEAN })),
    ).rejects.toEqual(
      expect.objectContaining({
        name: 'PersistenceError',
        message: 'Could not save tracking field "field-1".',
      }),
    );
  });
});
