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

export interface FlatHierarchyItem {
  readonly kind: 'category' | 'activity';
  readonly id: string;
  readonly name: string;
  readonly parentId: string | null;
  readonly path: string;
}

/**
 * Flattens an `ActivityHierarchy` into a single display list with full paths.
 */
export function flattenActivityHierarchy(
  hierarchy: ActivityHierarchy,
): readonly FlatHierarchyItem[] {
  const items: FlatHierarchyItem[] = [];

  const visitCategory = (node: CategoryTreeNode, ancestorNames: readonly string[]) => {
    const currentPath = ancestorNames.length > 0 ? ancestorNames.join(' / ') : 'Root';
    items.push({
      kind: 'category',
      id: node.category.id,
      name: node.category.name,
      parentId: node.category.parentId,
      path: currentPath,
    });

    const nextAncestors = [...ancestorNames, node.category.name];
    const activityPath = nextAncestors.join(' / ');

    for (const activity of node.activities) {
      items.push({
        kind: 'activity',
        id: activity.id,
        name: activity.name,
        parentId: activity.categoryId,
        path: activityPath,
      });
    }

    for (const subcategory of node.subcategories) {
      visitCategory(subcategory, nextAncestors);
    }
  };

  for (const rootCategory of hierarchy.categories) {
    visitCategory(rootCategory, []);
  }

  for (const rootActivity of hierarchy.rootActivities) {
    items.push({
      kind: 'activity',
      id: rootActivity.id,
      name: rootActivity.name,
      parentId: null,
      path: 'Root',
    });
  }

  return items;
}

/**
 * Collects a category ID and all of its active descendant category IDs.
 */
export function collectDescendantCategoryIds(
  allCategories: readonly Category[],
  categoryId: string,
): Set<string> {
  const excluded = new Set<string>([categoryId]);
  let added = true;

  while (added) {
    added = false;
    for (const category of allCategories) {
      if (
        category.parentId !== null &&
        excluded.has(category.parentId) &&
        !excluded.has(category.id)
      ) {
        excluded.add(category.id);
        added = true;
      }
    }
  }

  return excluded;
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
