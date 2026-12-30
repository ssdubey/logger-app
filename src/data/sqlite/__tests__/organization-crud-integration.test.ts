import { NodeSqliteConnection } from './node-sqlite-connection';
import { NodeSqliteTransactionRunner } from './node-sqlite-transaction-runner';
import { migrations } from '../migrations';
import { createSqliteRepositories } from '../repositories/create-sqlite-repositories';
import { DomainValidationError } from '../../../domain/errors/domain-validation-error';
import type { IdGenerator } from '../../../domain/ports';
import {
  createActivity,
  createCategory,
  createTrackingField,
  deleteTrackingField,
  loadActivityDetail,
  loadActivityHierarchy,
  renameActivity,
  renameCategory,
  reorderTrackingFields,
  updateTrackingField,
} from '../../../services/application';

const NOW = () => '2026-12-30T10:00:00.000Z';

function createSequenceIdGenerator(): IdGenerator {
  let counter = 0;
  return {
    generate: () => {
      counter += 1;
      return `00000000-0000-4000-8000-${String(counter).padStart(12, '0')}`;
    },
  };
}

describe('Step 3.2 organization CRUD use cases (Node SQLite)', () => {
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

  it('creates and renames root and nested categories', async () => {
    const root = await createCategory(
      transactions,
      idGenerator,
      { name: 'Health', parentId: null },
      NOW,
    );
    const child = await createCategory(
      transactions,
      idGenerator,
      { name: 'Fitness', parentId: root.id },
      NOW,
    );
    const grandChild = await createCategory(
      transactions,
      idGenerator,
      { name: 'Strength', parentId: child.id },
      NOW,
    );

    const renamed = await renameCategory(transactions, { id: grandChild.id, name: 'Power' }, NOW);
    expect(renamed.name).toBe('Power');
    expect(renamed.parentId).toBe(child.id);
    expect(renamed.id).toBe(grandChild.id);

    const repositories = createSqliteRepositories(connection.outerExecutor);
    const hierarchy = await loadActivityHierarchy(repositories);
    expect(hierarchy.categories).toHaveLength(1);
    expect(hierarchy.categories[0]?.subcategories[0]?.subcategories[0]?.category.name).toBe(
      'Power',
    );
    expect(hierarchy.allCategories.map((c) => c.name)).toEqual(['Health', 'Fitness', 'Power']);
  });

  it('rejects empty category names and invalid parent categories', async () => {
    await expect(
      createCategory(transactions, idGenerator, { name: '   ', parentId: null }, NOW),
    ).rejects.toThrow(DomainValidationError);

    await expect(
      createCategory(transactions, idGenerator, { name: 'Orphan', parentId: 'missing-id' }, NOW),
    ).rejects.toThrow(DomainValidationError);
  });

  it('creates root and category-owned activities with all four tracking field types', async () => {
    const category = await createCategory(
      transactions,
      idGenerator,
      { name: 'Training', parentId: null },
      NOW,
    );

    const rootResult = await createActivity(
      transactions,
      idGenerator,
      { name: 'Daily Check-in', categoryId: null },
      NOW,
    );
    expect(rootResult.activity.categoryId).toBeNull();

    const result = await createActivity(
      transactions,
      idGenerator,
      {
        name: 'Push-ups',
        categoryId: category.id,
        fields: [
          { name: 'Completed', fieldType: 'boolean', unit: { kind: 'none' } },
          {
            name: 'Weight',
            fieldType: 'numeric',
            unit: { kind: 'predefined', code: 'mass.kilogram' },
          },
          { name: 'Reps', fieldType: 'numeric', unit: { kind: 'custom', label: 'reps' } },
          { name: 'Duration', fieldType: 'time', unit: { kind: 'none' } },
          { name: 'Notes', fieldType: 'text', unit: { kind: 'none' } },
        ],
      },
      NOW,
    );

    expect(result.fields).toHaveLength(5);

    const renamed = await renameActivity(
      transactions,
      { id: result.activity.id, name: 'Weighted Push-ups' },
      NOW,
    );
    expect(renamed.name).toBe('Weighted Push-ups');

    const repositories = createSqliteRepositories(connection.outerExecutor);
    const detail = await loadActivityDetail(repositories, result.activity.id);
    expect(detail.activity.name).toBe('Weighted Push-ups');
    expect(detail.fields.map((f) => f.name)).toEqual([
      'Completed',
      'Weight',
      'Reps',
      'Duration',
      'Notes',
    ]);
  });

  it('rejects invalid tracking-field configuration before persisting the activity', async () => {
    await expect(
      createActivity(
        transactions,
        idGenerator,
        {
          name: 'Invalid Activity',
          categoryId: null,
          fields: [
            { name: 'Bad Unit', fieldType: 'boolean', unit: { kind: 'custom', label: 'oops' } },
          ],
        },
        NOW,
      ),
    ).rejects.toThrow(DomainValidationError);

    const repositories = createSqliteRepositories(connection.outerExecutor);
    const rootActivities = await repositories.activities.listByCategory(null);
    expect(rootActivities).toHaveLength(0);
  });

  it('creates, updates, reorders, and soft-deletes tracking fields', async () => {
    const { activity } = await createActivity(
      transactions,
      idGenerator,
      { name: 'Reading', categoryId: null },
      NOW,
    );

    const first = await createTrackingField(
      transactions,
      idGenerator,
      {
        activityId: activity.id,
        name: 'Pages',
        fieldType: 'numeric',
        unit: { kind: 'custom', label: 'pages' },
      },
      NOW,
    );
    const second = await createTrackingField(
      transactions,
      idGenerator,
      { activityId: activity.id, name: 'Duration', fieldType: 'time', unit: { kind: 'none' } },
      NOW,
    );

    const updated = await updateTrackingField(
      transactions,
      { id: first.id, name: 'Pages Read', fieldType: 'numeric', unit: { kind: 'none' } },
      NOW,
    );
    expect(updated.name).toBe('Pages Read');
    expect(updated.unit).toEqual({ kind: 'none' });

    await expect(
      reorderTrackingFields(
        transactions,
        { activityId: activity.id, orderedFieldIds: [first.id] },
        NOW,
      ),
    ).rejects.toThrow(DomainValidationError);

    const reordered = await reorderTrackingFields(
      transactions,
      { activityId: activity.id, orderedFieldIds: [second.id, first.id] },
      NOW,
    );
    expect(reordered.map((f) => f.id)).toEqual([second.id, first.id]);
    expect(reordered.map((f) => f.sortOrder)).toEqual([0, 1]);

    await deleteTrackingField(transactions, { id: first.id }, NOW);

    const repositories = createSqliteRepositories(connection.outerExecutor);
    const activeFields = await repositories.trackingFields.listByActivity(activity.id);
    const deletedFields = await repositories.trackingFields.listDeleted();
    expect(activeFields.map((f) => f.id)).toEqual([second.id]);
    expect(deletedFields.map((f) => f.id)).toEqual([first.id]);
  });
});
