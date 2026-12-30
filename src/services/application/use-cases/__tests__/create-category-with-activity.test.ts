import type { Activity, Category } from '../../../../domain/entities';
import type { Repositories, TransactionRunner } from '../../transaction';
import { createCategoryWithActivity } from '../create-category-with-activity';

const CREATED_AT = '2026-12-30T04:00:00.000Z';
const UPDATED_AT = '2026-12-30T05:00:00.000Z';

function category(): Category {
  return {
    id: 'category-1',
    parentId: null,
    name: 'Health',
    sortOrder: 0,
    archivedAt: null,
    deletedAt: null,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
  };
}

function activity(categoryId: string | null): Activity {
  return {
    id: 'activity-1',
    categoryId,
    name: 'Run',
    sortOrder: 0,
    archivedAt: null,
    deletedAt: null,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
  };
}

class RecordingTransactionRunner implements TransactionRunner {
  committed = false;
  readonly savedCategoryIds: string[] = [];

  constructor(
    private readonly failOnActivity: boolean,
    private readonly activityError = new Error('activity storage failed'),
  ) {}

  async run<T>(operation: (repositories: Repositories) => Promise<T>): Promise<T> {
    const repositories = {
      categories: {
        save: async (saved: Category) => {
          this.savedCategoryIds.push(saved.id);
        },
      },
      activities: {
        save: async () => {
          if (this.failOnActivity) {
            throw this.activityError;
          }
        },
      },
    } as unknown as Repositories;

    try {
      const result = await operation(repositories);
      this.committed = true;
      return result;
    } catch (error) {
      this.committed = false;
      this.savedCategoryIds.length = 0;
      throw error;
    }
  }
}

describe('createCategoryWithActivity', () => {
  it('rejects an activity that does not belong to the category before opening a transaction', async () => {
    const transactions = new RecordingTransactionRunner(false);

    await expect(
      createCategoryWithActivity(transactions, {
        category: category(),
        activity: activity(null),
      }),
    ).rejects.toThrow('The activity must belong to the category being created.');
    expect(transactions.committed).toBe(false);
    expect(transactions.savedCategoryIds).toEqual([]);
  });

  it('does not complete when saving the activity fails', async () => {
    const failure = new Error('activity storage failed');
    const transactions = new RecordingTransactionRunner(true, failure);

    await expect(
      createCategoryWithActivity(transactions, {
        category: category(),
        activity: activity('category-1'),
      }),
    ).rejects.toBe(failure);
    expect(transactions.committed).toBe(false);
    expect(transactions.savedCategoryIds).toEqual([]);
  });
});
