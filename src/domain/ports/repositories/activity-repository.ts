import type { Activity } from '../../entities';

/**
 * Persistence for activities, including root-level activities whose
 * `categoryId` is null.
 */
export interface ActivityRepository {
  findById(id: string): Promise<Activity | null>;
  listByCategory(categoryId: string | null): Promise<readonly Activity[]>;
  listArchived(): Promise<readonly Activity[]>;
  listDeleted(): Promise<readonly Activity[]>;
  save(activity: Activity): Promise<void>;
}
