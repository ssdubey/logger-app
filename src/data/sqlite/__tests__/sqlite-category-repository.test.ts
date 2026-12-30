import type { Category } from '../../../domain/entities';
import { PersistenceError } from '../../../domain/ports';
import { SqliteCategoryRepository } from '../repositories/sqlite-category-repository';
import {
  ARCHIVED_AT,
  CREATED_AT,
  DELETED_AT,
  LATER_UPDATED_AT,
  openOrganizationTestDatabase,
  UPDATED_AT,
  type OrganizationTestDatabase,
} from './organization-test-database';

function category(overrides: Partial<Category> & Pick<Category, 'id' | 'name'>): Category {
  return {
    parentId: null,
    sortOrder: 0,
    archivedAt: null,
    deletedAt: null,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    ...overrides,
  };
}

describe('SqliteCategoryRepository', () => {
  let harness: OrganizationTestDatabase;

  beforeEach(async () => {
    harness = await openOrganizationTestDatabase();
  });

  afterEach(() => {
    harness.close();
  });

  it('inserts and retrieves a root category', async () => {
    const root = category({ id: 'category-root', name: 'Health' });

    await harness.categories.save(root);

    await expect(harness.categories.findById(root.id)).resolves.toEqual(root);
    await expect(harness.categories.findById('missing')).resolves.toBeNull();
  });

  it('persists nested categories and lists only active children', async () => {
    const root = category({ id: 'category-root', name: 'Health' });
    const laterChild = category({
      id: 'category-child-later',
      parentId: root.id,
      name: 'Recovery',
      sortOrder: 2,
    });
    const child = category({
      id: 'category-child',
      parentId: root.id,
      name: 'Fitness',
      sortOrder: 1,
    });
    const archivedChild = category({
      id: 'category-archived',
      parentId: root.id,
      name: 'Old fitness',
      archivedAt: ARCHIVED_AT,
    });
    const deletedChild = category({
      id: 'category-deleted',
      parentId: root.id,
      name: 'Removed fitness',
      deletedAt: DELETED_AT,
    });

    await harness.categories.save(root);
    await harness.categories.save(laterChild);
    await harness.categories.save(child);
    await harness.categories.save(archivedChild);
    await harness.categories.save(deletedChild);

    await expect(harness.categories.listChildren(null)).resolves.toEqual([root]);
    await expect(harness.categories.listChildren(root.id)).resolves.toEqual([child, laterChild]);
  });

  it('updates every stored field without losing values', async () => {
    const original = category({ id: 'category-1', name: 'Health', sortOrder: 1 });
    await harness.categories.save(original);

    const parent = category({ id: 'category-parent', name: 'Life' });
    await harness.categories.save(parent);

    const updated = category({
      id: original.id,
      parentId: parent.id,
      name: 'Wellbeing',
      sortOrder: 4,
      archivedAt: ARCHIVED_AT,
      deletedAt: null,
      createdAt: CREATED_AT,
      updatedAt: LATER_UPDATED_AT,
    });
    await harness.categories.save(updated);

    await expect(harness.categories.findById(original.id)).resolves.toEqual(updated);
  });

  it('returns archived and deleted categories from findById and the recovery lists', async () => {
    const active = category({ id: 'category-active', name: 'Active' });
    const archived = category({
      id: 'category-archived',
      name: 'Archived',
      archivedAt: ARCHIVED_AT,
    });
    const deleted = category({
      id: 'category-deleted',
      name: 'Deleted',
      deletedAt: DELETED_AT,
    });
    const archivedAndDeleted = category({
      id: 'category-both',
      name: 'Both',
      archivedAt: ARCHIVED_AT,
      deletedAt: DELETED_AT,
    });

    await harness.categories.save(active);
    await harness.categories.save(archived);
    await harness.categories.save(deleted);
    await harness.categories.save(archivedAndDeleted);

    await expect(harness.categories.findById(archived.id)).resolves.toEqual(archived);
    await expect(harness.categories.findById(deleted.id)).resolves.toEqual(deleted);
    await expect(harness.categories.findById(archivedAndDeleted.id)).resolves.toEqual(
      archivedAndDeleted,
    );
    await expect(harness.categories.listArchived()).resolves.toEqual([archived]);
    await expect(harness.categories.listDeleted()).resolves.toEqual([archivedAndDeleted, deleted]);
  });

  it('rejects a category that is its own parent', async () => {
    await expect(
      harness.categories.save(
        category({ id: 'category-self', parentId: 'category-self', name: 'Self' }),
      ),
    ).rejects.toBeInstanceOf(PersistenceError);
  });

  it('translates a missing parent foreign key into PersistenceError', async () => {
    await expect(
      harness.categories.save(
        category({ id: 'category-orphan', parentId: 'missing-parent', name: 'Orphan' }),
      ),
    ).rejects.toBeInstanceOf(PersistenceError);
  });

  it('translates unexpected storage failures into PersistenceError', async () => {
    const failing = {
      ...harness.database,
      runAsync: async () => {
        throw new Error('disk I/O error');
      },
      getFirstAsync: harness.database.getFirstAsync.bind(harness.database),
      getAllAsync: harness.database.getAllAsync.bind(harness.database),
      execAsync: harness.database.execAsync.bind(harness.database),
    };
    const repository = new SqliteCategoryRepository(failing);

    await expect(repository.save(category({ id: 'category-1', name: 'Health' }))).rejects.toEqual(
      expect.objectContaining({
        name: 'PersistenceError',
        message: 'Could not save category "category-1".',
      }),
    );
  });
});
