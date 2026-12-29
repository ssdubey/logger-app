import type { TrackingField } from '../../entities';

/**
 * Persistence for an activity's tracking-field configuration.
 *
 * Historical field meaning lives on daily snapshots, not on this record.
 */
export interface TrackingFieldRepository {
  findById(id: string): Promise<TrackingField | null>;
  listByActivity(activityId: string): Promise<readonly TrackingField[]>;
  listDeleted(): Promise<readonly TrackingField[]>;
  save(field: TrackingField): Promise<void>;
}
