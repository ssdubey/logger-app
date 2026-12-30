import type { Activity, Category } from '../../../domain/entities';
import type { Repositories } from '../transaction';

export interface CategoryTreeNode {
  readonly category: Category;
  readonly subcategories: readonly CategoryTreeNode[];
  readonly activities: readonly Activity[];
}

export interface ActivityHierarchy {
  readonly categories: readonly CategoryTreeNode[];
  readonly rootActivities: readonly Activity[];
  readonly allCategories: readonly Category[];
}

async function buildCategoryNode(
  repositories: Pick<Repositories, 'categories' | 'activities'>,
  category: Category,
  visitedIds: Set<string>,
  allCategories: Category[],
): Promise<CategoryTreeNode> {
  visitedIds.add(category.id);
  allCategories.push(category);

  const [childCategories, activities] = await Promise.all([
    repositories.categories.listChildren(category.id),
    repositories.activities.listByCategory(category.id),
  ]);

  const subcategories: CategoryTreeNode[] = [];
  for (const child of childCategories) {
    if (visitedIds.has(child.id)) {
      continue;
    }
    subcategories.push(await buildCategoryNode(repositories, child, visitedIds, allCategories));
  }

  return {
    category,
    subcategories,
    activities,
  };
}

/**
 * Loads the full active category and activity hierarchy for unlimited nesting.
 */
export async function loadActivityHierarchy(
  repositories: Pick<Repositories, 'categories' | 'activities'>,
): Promise<ActivityHierarchy> {
  const [rootCategories, rootActivities] = await Promise.all([
    repositories.categories.listChildren(null),
    repositories.activities.listByCategory(null),
  ]);

  const visitedIds = new Set<string>();
  const allCategories: Category[] = [];
  const categories: CategoryTreeNode[] = [];

  for (const rootCategory of rootCategories) {
    if (visitedIds.has(rootCategory.id)) {
      continue;
    }
    categories.push(await buildCategoryNode(repositories, rootCategory, visitedIds, allCategories));
  }

  return {
    categories,
    rootActivities,
    allCategories,
  };
}
