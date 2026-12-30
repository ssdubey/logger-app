import type { Activity, Category } from '../../../domain/entities';
import type { Repositories } from '../transaction';

export interface ActivitiesOverview {
  readonly rootCategories: readonly Category[];
  readonly rootActivities: readonly Activity[];
}

/**
 * Loads the active root-level categories and activities for the Activities tab.
 *
 * Uses repository ports only so screens stay decoupled from SQLite queries.
 */
export async function loadActivitiesOverview(
  repositories: Pick<Repositories, 'categories' | 'activities'>,
): Promise<ActivitiesOverview> {
  const [rootCategories, rootActivities] = await Promise.all([
    repositories.categories.listChildren(null),
    repositories.activities.listByCategory(null),
  ]);

  return {
    rootCategories,
    rootActivities,
  };
}
