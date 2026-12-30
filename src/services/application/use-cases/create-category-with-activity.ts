import type { Activity, Category } from '../../../domain/entities';
import type { TransactionRunner } from '../transaction';

/**
 * Creates a category and one activity that belongs to it.
 *
 * This is an application-boundary example. The transaction commits both
 * writes together, or neither write when the operation fails.
 */
export async function createCategoryWithActivity(
  transactions: TransactionRunner,
  input: { readonly category: Category; readonly activity: Activity },
): Promise<void> {
  if (input.activity.categoryId !== input.category.id) {
    throw new Error('The activity must belong to the category being created.');
  }

  await transactions.run(async (repositories) => {
    await repositories.categories.save(input.category);
    await repositories.activities.save(input.activity);
  });
}
