import type { TrackingField } from '../../entities';

/**
 * Persistence for an activity's tracking-field configuration.
 *
 * Historical field meaning lives on daily snapshots, not on this record.
 *
 * `findById` returns the field whether it is active, archived or
 * soft-deleted. `listByActivity` returns only fields that are neither
 * archived nor soft-deleted. `listArchived` returns archived fields that
 * are not soft-deleted. `listDeleted` returns soft-deleted fields that
 * have not been permanently purged.
 */
export interface TrackingFieldRepository {
  findById(id: string): Promise<TrackingField | null>;
  listByActivity(activityId: string): Promise<readonly TrackingField[]>;
  listArchived(): Promise<readonly TrackingField[]>;
  listDeleted(): Promise<readonly TrackingField[]>;
  save(field: TrackingField): Promise<void>;
}
