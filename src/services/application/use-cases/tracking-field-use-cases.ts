import type { TrackingField } from '../../../domain/entities';
import type { TrackingFieldType } from '../../../domain/enums';
import { DomainValidationError } from '../../../domain/errors/domain-validation-error';
import type { IdGenerator } from '../../../domain/ports';
import { normalizeRequiredName, normalizeTrackingFieldUnit } from '../../../domain/validation';
import type { UnitReference, UtcTimestamp } from '../../../domain/value-objects';
import type { TransactionRunner } from '../transaction';

export interface CreateTrackingFieldInput {
  readonly activityId: string;
  readonly name: string;
  readonly fieldType: TrackingFieldType;
  readonly unit: UnitReference;
}

export interface UpdateTrackingFieldInput {
  readonly id: string;
  readonly name: string;
  readonly fieldType: TrackingFieldType;
  readonly unit: UnitReference;
}

export interface DeleteTrackingFieldInput {
  readonly id: string;
}

export interface ReorderTrackingFieldsInput {
  readonly activityId: string;
  readonly orderedFieldIds: readonly string[];
}

function nextSortOrder(existing: readonly { readonly sortOrder: number }[]): number {
  return existing.reduce((max, item) => Math.max(max, item.sortOrder + 1), 0);
}

/**
 * Adds a tracking field to an active activity.
 */
export async function createTrackingField(
  transactions: TransactionRunner,
  idGenerator: IdGenerator,
  input: CreateTrackingFieldInput,
  now: () => UtcTimestamp = () => new Date().toISOString(),
): Promise<TrackingField> {
  const name = normalizeRequiredName(input.name, 'Tracking field name');
  const unit = normalizeTrackingFieldUnit(input.fieldType, input.unit);
  const timestamp = now();

  return transactions.run(async (repositories) => {
    const activity = await repositories.activities.findById(input.activityId);
    if (activity === null || activity.archivedAt !== null || activity.deletedAt !== null) {
      throw new DomainValidationError(
        'Activity was not found or is inactive.',
        'ACTIVITY_NOT_FOUND',
      );
    }

    const existing = await repositories.trackingFields.listByActivity(input.activityId);
    const field: TrackingField = {
      id: idGenerator.generate(),
      activityId: input.activityId,
      name,
      fieldType: input.fieldType,
      unit,
      sortOrder: nextSortOrder(existing),
      archivedAt: null,
      deletedAt: null,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    await repositories.trackingFields.save(field);
    return field;
  });
}

/**
 * Updates an active tracking field definition.
 */
export async function updateTrackingField(
  transactions: TransactionRunner,
  input: UpdateTrackingFieldInput,
  now: () => UtcTimestamp = () => new Date().toISOString(),
): Promise<TrackingField> {
  const name = normalizeRequiredName(input.name, 'Tracking field name');
  const unit = normalizeTrackingFieldUnit(input.fieldType, input.unit);
  const timestamp = now();

  return transactions.run(async (repositories) => {
    const existing = await repositories.trackingFields.findById(input.id);
    if (existing === null || existing.archivedAt !== null || existing.deletedAt !== null) {
      throw new DomainValidationError(
        'Tracking field was not found or is inactive.',
        'TRACKING_FIELD_NOT_FOUND',
      );
    }

    const updated: TrackingField = {
      ...existing,
      name,
      fieldType: input.fieldType,
      unit,
      updatedAt: timestamp,
    };

    await repositories.trackingFields.save(updated);
    return updated;
  });
}

/**
 * Soft-deletes a tracking field so historical daily snapshots stay intact.
 */
export async function deleteTrackingField(
  transactions: TransactionRunner,
  input: DeleteTrackingFieldInput,
  now: () => UtcTimestamp = () => new Date().toISOString(),
): Promise<TrackingField> {
  const timestamp = now();

  return transactions.run(async (repositories) => {
    const existing = await repositories.trackingFields.findById(input.id);
    if (existing === null || existing.archivedAt !== null || existing.deletedAt !== null) {
      throw new DomainValidationError(
        'Tracking field was not found or is inactive.',
        'TRACKING_FIELD_NOT_FOUND',
      );
    }

    const deleted: TrackingField = {
      ...existing,
      deletedAt: timestamp,
      updatedAt: timestamp,
    };

    await repositories.trackingFields.save(deleted);
    return deleted;
  });
}

/**
 * Atomically updates sort orders for all active tracking fields on an activity.
 */
export async function reorderTrackingFields(
  transactions: TransactionRunner,
  input: ReorderTrackingFieldsInput,
  now: () => UtcTimestamp = () => new Date().toISOString(),
): Promise<readonly TrackingField[]> {
  const timestamp = now();

  return transactions.run(async (repositories) => {
    const existing = await repositories.trackingFields.listByActivity(input.activityId);
    const byId = new Map(existing.map((field) => [field.id, field]));

    const uniqueIds = new Set(input.orderedFieldIds);
    if (uniqueIds.size !== input.orderedFieldIds.length || uniqueIds.size !== existing.length) {
      throw new DomainValidationError(
        'Reordered tracking fields must include every active field exactly once.',
        'INVALID_FIELD_ORDER',
      );
    }

    const updatedFields: TrackingField[] = [];
    for (let index = 0; index < input.orderedFieldIds.length; index += 1) {
      const id = input.orderedFieldIds[index]!;
      const field = byId.get(id);
      if (!field) {
        throw new DomainValidationError(
          'Reordered tracking fields contain an unknown field ID.',
          'INVALID_FIELD_ORDER',
        );
      }

      const updated: TrackingField = {
        ...field,
        sortOrder: index,
        updatedAt: timestamp,
      };
      await repositories.trackingFields.save(updated);
      updatedFields.push(updated);
    }

    return updatedFields;
  });
}
