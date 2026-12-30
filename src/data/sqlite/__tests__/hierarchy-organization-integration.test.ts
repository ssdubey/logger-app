import { NodeSqliteConnection } from './node-sqlite-connection';
import { NodeSqliteTransactionRunner } from './node-sqlite-transaction-runner';
import { migrations } from '../migrations';
import { createSqliteRepositories } from '../repositories/create-sqlite-repositories';
import { DomainValidationError } from '../../../domain/errors/domain-validation-error';
import type { IdGenerator } from '../../../domain/ports';
import {
  createActivity,
  createCategory,
  flattenActivityHierarchy,
  loadActivityHierarchy,
  moveActivity,
  moveCategory,
  reorderActivities,
  reorderCategories,
  updateActivity,
  updateCategory,
} from '../../../services/application';

const NOW = () => '2026-12-30T11:00:00.000Z';

function createSequenceIdGenerator(): IdGenerator {
  let counter = 0;
  return {
    generate: () => {
      counter += 1;
      return `00000000-0000-4000-8000-${String(counter).padStart(12, '0')}`;
    },
  };
}

describe('Step 3.3 hierarchy organisation (Node SQLite)', () => {
  let connection: NodeSqliteConnection;
  let transactions: NodeSqliteTransactionRunner;
  let idGenerator: IdGenerator;

  beforeEach(async () => {
    connection = NodeSqliteConnection.openMemory();
    await connection.execAsync('PRAGMA foreign_keys = ON;');
    for (const migration of migrations) {
      await migration.up(connection.outerExecutor);
    }
    transactions = new NodeSqliteTransactionRunner(connection);
    idGenerator = createSequenceIdGenerator();
  });

  afterEach(() => {
    connection.close();
  });

  it('moves categories to another parent and to root while preserving descendants', async () => {
    const health = await createCategory(
      transactions,
      idGenerator,
      { name: 'Health', parentId: null },
      NOW,
    );
    const cardio = await createCategory(
      transactions,
      idGenerator,
      { name: 'Cardio', parentId: health.id },
      NOW,
    );
    const hiit = await createCategory(
      transactions,
      idGenerator,
      { name: 'HIIT', parentId: cardio.id },
      NOW,
    );
    const lifestyle = await createCategory(
      transactions,
      idGenerator,
      { name: 'Lifestyle', parentId: null },
      NOW,
    );

    const movedToLifestyle = await moveCategory(
      transactions,
      { id: cardio.id, destinationParentId: lifestyle.id },
      NOW,
    );
    expect(movedToLifestyle.id).toBe(cardio.id);
    expect(movedToLifestyle.name).toBe('Cardio');
    expect(movedToLifestyle.createdAt).toBe(cardio.createdAt);
    expect(movedToLifestyle.parentId).toBe(lifestyle.id);

    const movedToRoot = await moveCategory(
      transactions,
      { id: cardio.id, destinationParentId: null },
      NOW,
    );
    expect(movedToRoot.parentId).toBeNull();
    expect(movedToRoot.sortOrder).toBe(2);

    const repositories = createSqliteRepositories(connection.outerExecutor);
    const persistedHiit = await repositories.categories.findById(hiit.id);
    expect(persistedHiit?.parentId).toBe(cardio.id);
  });

  it('rejects moving a category into itself or a descendant', async () => {
    const a = await createCategory(transactions, idGenerator, { name: 'A', parentId: null }, NOW);
    const b = await createCategory(transactions, idGenerator, { name: 'B', parentId: a.id }, NOW);
    const c = await createCategory(transactions, idGenerator, { name: 'C', parentId: b.id }, NOW);

    await expect(
      moveCategory(transactions, { id: a.id, destinationParentId: a.id }, NOW),
    ).rejects.toThrow(DomainValidationError);
    await expect(
      moveCategory(transactions, { id: a.id, destinationParentId: c.id }, NOW),
    ).rejects.toThrow(DomainValidationError);
  });

  it('moves activities between categories and root without altering tracking fields', async () => {
    const catA = await createCategory(
      transactions,
      idGenerator,
      { name: 'A', parentId: null },
      NOW,
    );
    const catB = await createCategory(
      transactions,
      idGenerator,
      { name: 'B', parentId: null },
      NOW,
    );

    const { activity, fields } = await createActivity(
      transactions,
      idGenerator,
      {
        name: 'Squats',
        categoryId: catA.id,
        fields: [{ name: 'Reps', fieldType: 'numeric', unit: { kind: 'custom', label: 'reps' } }],
      },
      NOW,
    );

    const moved = await moveActivity(
      transactions,
      { id: activity.id, destinationCategoryId: catB.id },
      NOW,
    );
    expect(moved.categoryId).toBe(catB.id);
    expect(moved.id).toBe(activity.id);
    expect(moved.name).toBe('Squats');

    const movedRoot = await moveActivity(
      transactions,
      { id: activity.id, destinationCategoryId: null },
      NOW,
    );
    expect(movedRoot.categoryId).toBeNull();

    const repositories = createSqliteRepositories(connection.outerExecutor);
    const persistedFields = await repositories.trackingFields.listByActivity(activity.id);
    expect(persistedFields.map((f) => f.id)).toEqual(fields.map((f) => f.id));
  });

  it('reorders categories and activities independently and flattens with full paths', async () => {
    const firstCat = await createCategory(
      transactions,
      idGenerator,
      { name: 'First', parentId: null },
      NOW,
    );
    const secondCat = await createCategory(
      transactions,
      idGenerator,
      { name: 'Second', parentId: null },
      NOW,
    );
    const subCat = await createCategory(
      transactions,
      idGenerator,
      { name: 'Sub', parentId: secondCat.id },
      NOW,
    );

    await reorderCategories(
      transactions,
      { parentId: null, orderedCategoryIds: [secondCat.id, firstCat.id] },
      NOW,
    );

    const act1 = await createActivity(
      transactions,
      idGenerator,
      { name: 'Act 1', categoryId: subCat.id },
      NOW,
    );
    const act2 = await createActivity(
      transactions,
      idGenerator,
      { name: 'Act 2', categoryId: subCat.id },
      NOW,
    );
    const rootAct = await createActivity(
      transactions,
      idGenerator,
      { name: 'Root Act', categoryId: null },
      NOW,
    );

    await reorderActivities(
      transactions,
      { categoryId: subCat.id, orderedActivityIds: [act2.activity.id, act1.activity.id] },
      NOW,
    );

    const repositories = createSqliteRepositories(connection.outerExecutor);
    const hierarchy = await loadActivityHierarchy(repositories);
    expect(hierarchy.categories.map((n) => n.category.id)).toEqual([secondCat.id, firstCat.id]);

    const flat = flattenActivityHierarchy(hierarchy);
    expect(flat.map((item) => [item.kind, item.name, item.path])).toEqual([
      ['category', 'Second', 'Root'],
      ['category', 'Sub', 'Second'],
      ['activity', 'Act 2', 'Second / Sub'],
      ['activity', 'Act 1', 'Second / Sub'],
      ['category', 'First', 'Root'],
      ['activity', 'Root Act', 'Root'],
    ]);
    expect(rootAct.activity.categoryId).toBeNull();
  });

  it('rolls back reorder when an invalid sibling set is provided', async () => {
    const a = await createCategory(transactions, idGenerator, { name: 'A', parentId: null }, NOW);
    const b = await createCategory(transactions, idGenerator, { name: 'B', parentId: null }, NOW);

    await expect(
      reorderCategories(transactions, { parentId: null, orderedCategoryIds: [b.id] }, NOW),
    ).rejects.toThrow(DomainValidationError);

    const repositories = createSqliteRepositories(connection.outerExecutor);
    const children = await repositories.categories.listChildren(null);
    expect(children.map((c) => c.id)).toEqual([a.id, b.id]);
    expect(children.map((c) => c.sortOrder)).toEqual([0, 1]);
  });

  it('atomically updates category name and parent and rolls back on cycle or invalid destination', async () => {
    const health = await createCategory(
      transactions,
      idGenerator,
      { name: 'Health', parentId: null },
      NOW,
    );
    const cardio = await createCategory(
      transactions,
      idGenerator,
      { name: 'Cardio', parentId: health.id },
      NOW,
    );
    const hiit = await createCategory(
      transactions,
      idGenerator,
      { name: 'HIIT', parentId: cardio.id },
      NOW,
    );
    const lifestyle = await createCategory(
      transactions,
      idGenerator,
      { name: 'Lifestyle', parentId: null },
      NOW,
    );

    const updated = await updateCategory(
      transactions,
      { id: cardio.id, name: 'Conditioning', destinationParentId: lifestyle.id },
      NOW,
    );
    expect(updated.id).toBe(cardio.id);
    expect(updated.name).toBe('Conditioning');
    expect(updated.parentId).toBe(lifestyle.id);
    expect(updated.createdAt).toBe(cardio.createdAt);

    const repositories = createSqliteRepositories(connection.outerExecutor);
    const persistedHiit = await repositories.categories.findById(hiit.id);
    expect(persistedHiit?.parentId).toBe(cardio.id);

    await expect(
      updateCategory(
        transactions,
        { id: cardio.id, name: 'Should Roll Back', destinationParentId: hiit.id },
        NOW,
      ),
    ).rejects.toThrow(DomainValidationError);

    const afterCycleAttempt = await repositories.categories.findById(cardio.id);
    expect(afterCycleAttempt?.name).toBe('Conditioning');
    expect(afterCycleAttempt?.parentId).toBe(lifestyle.id);

    await expect(
      updateCategory(
        transactions,
        { id: cardio.id, name: 'Missing Dest', destinationParentId: 'missing-id' },
        NOW,
      ),
    ).rejects.toThrow(DomainValidationError);

    const afterInvalidDest = await repositories.categories.findById(cardio.id);
    expect(afterInvalidDest?.name).toBe('Conditioning');
    expect(afterInvalidDest?.parentId).toBe(lifestyle.id);
  });

  it('atomically updates activity name and parent and rolls back on invalid destination', async () => {
    const catA = await createCategory(
      transactions,
      idGenerator,
      { name: 'A', parentId: null },
      NOW,
    );
    const catB = await createCategory(
      transactions,
      idGenerator,
      { name: 'B', parentId: null },
      NOW,
    );
    const { activity, fields } = await createActivity(
      transactions,
      idGenerator,
      {
        name: 'Push-ups',
        categoryId: catA.id,
        fields: [{ name: 'Reps', fieldType: 'numeric', unit: { kind: 'custom', label: 'reps' } }],
      },
      NOW,
    );

    const updated = await updateActivity(
      transactions,
      { id: activity.id, name: 'Diamond Push-ups', destinationCategoryId: catB.id },
      NOW,
    );
    expect(updated.id).toBe(activity.id);
    expect(updated.name).toBe('Diamond Push-ups');
    expect(updated.categoryId).toBe(catB.id);
    expect(updated.createdAt).toBe(activity.createdAt);

    const repositories = createSqliteRepositories(connection.outerExecutor);
    const persistedFields = await repositories.trackingFields.listByActivity(activity.id);
    expect(persistedFields.map((f) => f.id)).toEqual(fields.map((f) => f.id));

    await expect(
      updateActivity(
        transactions,
        { id: activity.id, name: 'Should Roll Back', destinationCategoryId: 'missing-id' },
        NOW,
      ),
    ).rejects.toThrow(DomainValidationError);

    const afterFailure = await repositories.activities.findById(activity.id);
    expect(afterFailure?.name).toBe('Diamond Push-ups');
    expect(afterFailure?.categoryId).toBe(catB.id);
  });
});
