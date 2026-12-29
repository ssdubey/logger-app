import type { Activity } from '../../entities';

/**
 * Persistence for activities, including root-level activities whose
 * `categoryId` is null.
 *
 * `findById` returns the activity whether it is active, archived or
 * deleted. `listByCategory` returns only records that are neither archived
 * nor deleted. Archived and deleted records are returned by the explicit
 * recovery queries.
 */
export interface ActivityRepository {
  findById(id: string): Promise<Activity | null>;
  /** Active activities in the category. A null category id means the root level. */
  listByCategory(categoryId: string | null): Promise<readonly Activity[]>;
  listArchived(): Promise<readonly Activity[]>;
  listDeleted(): Promise<readonly Activity[]>;
  save(activity: Activity): Promise<void>;
}
