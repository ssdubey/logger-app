import type { Activity, Category } from '../../../domain/entities';
import { PersistenceError } from '../../../domain/ports';
import { SqliteActivityRepository } from '../repositories/sqlite-activity-repository';
import {
  ARCHIVED_AT,
  CREATED_AT,
  DELETED_AT,
  LATER_UPDATED_AT,
  openOrganizationTestDatabase,
  UPDATED_AT,
  type OrganizationTestDatabase,
} from './organization-test-database';

function category(id: string, name: string): Category {
  return {
    id,
    parentId: null,
    name,
    sortOrder: 0,
    archivedAt: null,
    deletedAt: null,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
  };
}

function activity(overrides: Partial<Activity> & Pick<Activity, 'id' | 'name'>): Activity {
  return {
    categoryId: null,
    sortOrder: 0,
    archivedAt: null,
    deletedAt: null,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    ...overrides,
  };
}

describe('SqliteActivityRepository', () => {
  let harness: OrganizationTestDatabase;

  beforeEach(async () => {
    harness = await openOrganizationTestDatabase();
  });

  afterEach(() => {
    harness.close();
  });

  it('inserts and retrieves a root-level activity', async () => {
    const rootActivity = activity({ id: 'activity-root', name: 'Walk' });

    await harness.activities.save(rootActivity);

    await expect(harness.activities.findById(rootActivity.id)).resolves.toEqual(rootActivity);
    await expect(harness.activities.listByCategory(null)).resolves.toEqual([rootActivity]);
    await expect(harness.activities.findById('missing')).resolves.toBeNull();
  });

  it('lists only active activities in a category', async () => {
    await harness.categories.save(category('category-1', 'Health'));

    const active = activity({
      id: 'activity-active',
      categoryId: 'category-1',
      name: 'Run',
      sortOrder: 1,
    });
    const archived = activity({
      id: 'activity-archived',
      categoryId: 'category-1',
      name: 'Old run',
      archivedAt: ARCHIVED_AT,
    });
    const deleted = activity({
      id: 'activity-deleted',
      categoryId: 'category-1',
      name: 'Removed run',
      deletedAt: DELETED_AT,
    });

    await harness.activities.save(active);
    await harness.activities.save(archived);
    await harness.activities.save(deleted);

    await expect(harness.activities.listByCategory('category-1')).resolves.toEqual([active]);
    await expect(harness.activities.listByCategory(null)).resolves.toEqual([]);
  });

  it('updates every stored field without losing values', async () => {
    await harness.categories.save(category('category-1', 'Health'));
    const original = activity({ id: 'activity-1', name: 'Walk' });
    await harness.activities.save(original);

    const updated = activity({
      id: original.id,
      categoryId: 'category-1',
      name: 'Evening walk',
      sortOrder: 3,
      archivedAt: ARCHIVED_AT,
      deletedAt: null,
      createdAt: CREATED_AT,
      updatedAt: LATER_UPDATED_AT,
    });
    await harness.activities.save(updated);

    await expect(harness.activities.findById(original.id)).resolves.toEqual(updated);
  });

  it('returns archived and deleted activities from findById and the recovery lists', async () => {
    const archived = activity({
      id: 'activity-archived',
      name: 'Archived',
      archivedAt: ARCHIVED_AT,
    });
    const deleted = activity({
      id: 'activity-deleted',
      name: 'Deleted',
      deletedAt: DELETED_AT,
    });
    const archivedAndDeleted = activity({
      id: 'activity-both',
      name: 'Both',
      archivedAt: ARCHIVED_AT,
      deletedAt: DELETED_AT,
    });

    await harness.activities.save(archived);
    await harness.activities.save(deleted);
    await harness.activities.save(archivedAndDeleted);

    await expect(harness.activities.findById(archived.id)).resolves.toEqual(archived);
    await expect(harness.activities.findById(deleted.id)).resolves.toEqual(deleted);
    await expect(harness.activities.findById(archivedAndDeleted.id)).resolves.toEqual(
      archivedAndDeleted,
    );
    await expect(harness.activities.listArchived()).resolves.toEqual([archived]);
    await expect(harness.activities.listDeleted()).resolves.toEqual([archivedAndDeleted, deleted]);
  });

  it('translates a missing category foreign key into PersistenceError', async () => {
    await expect(
      harness.activities.save(
        activity({ id: 'activity-orphan', categoryId: 'missing-category', name: 'Orphan' }),
      ),
    ).rejects.toBeInstanceOf(PersistenceError);
  });

  it('translates unexpected storage failures into PersistenceError', async () => {
    const repository = new SqliteActivityRepository({
      execAsync: harness.database.execAsync.bind(harness.database),
      runAsync: async () => {
        throw new Error('database is locked');
      },
      getFirstAsync: harness.database.getFirstAsync.bind(harness.database),
      getAllAsync: harness.database.getAllAsync.bind(harness.database),
    });

    await expect(repository.save(activity({ id: 'activity-1', name: 'Walk' }))).rejects.toEqual(
      expect.objectContaining({
        name: 'PersistenceError',
        message: 'Could not save activity "activity-1".',
      }),
    );
  });
});
