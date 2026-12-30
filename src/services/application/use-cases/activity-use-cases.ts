import type { Activity, TrackingField } from '../../../domain/entities';
import type { TrackingFieldType } from '../../../domain/enums';
import { DomainValidationError } from '../../../domain/errors/domain-validation-error';
import type { IdGenerator } from '../../../domain/ports';
import {
  assertExactReorderSet,
  normalizeRequiredName,
  normalizeTrackingFieldUnit,
} from '../../../domain/validation';
import type { UnitReference, UtcTimestamp } from '../../../domain/value-objects';
import type { Repositories, TransactionRunner } from '../transaction';

export interface TrackingFieldDraft {
  readonly name: string;
  readonly fieldType: TrackingFieldType;
  readonly unit: UnitReference;
}

export interface CreateActivityInput {
  readonly name: string;
  readonly categoryId: string | null;
  readonly fields?: readonly TrackingFieldDraft[];
}

export interface RenameActivityInput {
  readonly id: string;
  readonly name: string;
}

export interface MoveActivityInput {
  readonly id: string;
  readonly destinationCategoryId: string | null;
}

export interface UpdateActivityInput {
  readonly id: string;
  readonly name: string;
  readonly destinationCategoryId: string | null;
}

export interface ReorderActivitiesInput {
  readonly categoryId: string | null;
  readonly orderedActivityIds: readonly string[];
}

export interface ActivityDetail {
  readonly activity: Activity;
  readonly fields: readonly TrackingField[];
}

function nextSortOrder(existing: readonly { readonly sortOrder: number }[]): number {
  return existing.reduce((max, item) => Math.max(max, item.sortOrder + 1), 0);
}

/**
 * Loads an active activity and its active tracking fields sorted by order.
 */
export async function loadActivityDetail(
  repositories: Pick<Repositories, 'activities' | 'trackingFields'>,
  activityId: string,
): Promise<ActivityDetail> {
  const activity = await repositories.activities.findById(activityId);
  if (activity === null || activity.archivedAt !== null || activity.deletedAt !== null) {
    throw new DomainValidationError('Activity was not found or is inactive.', 'ACTIVITY_NOT_FOUND');
  }

  const fields = await repositories.trackingFields.listByActivity(activity.id);
  return { activity, fields };
}

/**
 * Creates an activity (root-level or inside an active category) and any
 * initial tracking fields in one atomic transaction.
 */
export async function createActivity(
  transactions: TransactionRunner,
  idGenerator: IdGenerator,
  input: CreateActivityInput,
  now: () => UtcTimestamp = () => new Date().toISOString(),
): Promise<{ readonly activity: Activity; readonly fields: readonly TrackingField[] }> {
  const name = normalizeRequiredName(input.name, 'Activity name');
  const validatedDrafts = (input.fields ?? []).map((draft) => ({
    name: normalizeRequiredName(draft.name, 'Tracking field name'),
    fieldType: draft.fieldType,
    unit: normalizeTrackingFieldUnit(draft.fieldType, draft.unit),
  }));
  const timestamp = now();

  return transactions.run(async (repositories) => {
    if (input.categoryId !== null) {
      const parentCategory = await repositories.categories.findById(input.categoryId);
      if (
        parentCategory === null ||
        parentCategory.archivedAt !== null ||
        parentCategory.deletedAt !== null
      ) {
        throw new DomainValidationError(
          'Selected parent category does not exist or is inactive.',
          'INVALID_PARENT_CATEGORY',
        );
      }
    }

    const siblings = await repositories.activities.listByCategory(input.categoryId);
    const activity: Activity = {
      id: idGenerator.generate(),
      categoryId: input.categoryId,
      name,
      sortOrder: nextSortOrder(siblings),
      archivedAt: null,
      deletedAt: null,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    await repositories.activities.save(activity);

    const createdFields: TrackingField[] = [];
    for (let index = 0; index < validatedDrafts.length; index += 1) {
      const draft = validatedDrafts[index]!;
      const field: TrackingField = {
        id: idGenerator.generate(),
        activityId: activity.id,
        name: draft.name,
        fieldType: draft.fieldType,
        unit: draft.unit,
        sortOrder: index,
        archivedAt: null,
        deletedAt: null,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      await repositories.trackingFields.save(field);
      createdFields.push(field);
    }

    return { activity, fields: createdFields };
  });
}

/**
 * Renames an existing active activity without changing its ID, parent, or order.
 */
export async function renameActivity(
  transactions: TransactionRunner,
  input: RenameActivityInput,
  now: () => UtcTimestamp = () => new Date().toISOString(),
): Promise<Activity> {
  const name = normalizeRequiredName(input.name, 'Activity name');
  const timestamp = now();

  return transactions.run(async (repositories) => {
    const existing = await repositories.activities.findById(input.id);
    if (existing === null || existing.archivedAt !== null || existing.deletedAt !== null) {
      throw new DomainValidationError(
        'Activity was not found or is inactive.',
        'ACTIVITY_NOT_FOUND',
      );
    }

    const updated: Activity = {
      ...existing,
      name,
      updatedAt: timestamp,
    };

    await repositories.activities.save(updated);
    return updated;
  });
}

/**
 * Moves an existing active activity to the root level or under an active
 * category without modifying its ID, name, creation timestamp, or fields.
 */
export async function moveActivity(
  transactions: TransactionRunner,
  input: MoveActivityInput,
  now: () => UtcTimestamp = () => new Date().toISOString(),
): Promise<Activity> {
  const timestamp = now();

  return transactions.run(async (repositories) => {
    const existing = await repositories.activities.findById(input.id);
    if (existing === null || existing.archivedAt !== null || existing.deletedAt !== null) {
      throw new DomainValidationError(
        'Activity was not found or is inactive.',
        'ACTIVITY_NOT_FOUND',
      );
    }

    if (existing.categoryId === input.destinationCategoryId) {
      return existing;
    }

    if (input.destinationCategoryId !== null) {
      const destination = await repositories.categories.findById(input.destinationCategoryId);
      if (
        destination === null ||
        destination.archivedAt !== null ||
        destination.deletedAt !== null
      ) {
        throw new DomainValidationError(
          'Selected destination category does not exist or is inactive.',
          'INVALID_PARENT_CATEGORY',
        );
      }
    }

    const destinationSiblings = await repositories.activities.listByCategory(
      input.destinationCategoryId,
    );
    const updated: Activity = {
      ...existing,
      categoryId: input.destinationCategoryId,
      sortOrder: nextSortOrder(destinationSiblings),
      updatedAt: timestamp,
    };

    await repositories.activities.save(updated);
    return updated;
  });
}

/**
 * Updates an activity's name and parent category in one atomic transaction.
 *
 * Preserves ID, creation timestamp, and tracking fields. Avoids writing when
 * neither value changed.
 */
export async function updateActivity(
  transactions: TransactionRunner,
  input: UpdateActivityInput,
  now: () => UtcTimestamp = () => new Date().toISOString(),
): Promise<Activity> {
  const name = normalizeRequiredName(input.name, 'Activity name');
  const timestamp = now();

  return transactions.run(async (repositories) => {
    const existing = await repositories.activities.findById(input.id);
    if (existing === null || existing.archivedAt !== null || existing.deletedAt !== null) {
      throw new DomainValidationError(
        'Activity was not found or is inactive.',
        'ACTIVITY_NOT_FOUND',
      );
    }

    const nameChanged = existing.name !== name;
    const categoryChanged = existing.categoryId !== input.destinationCategoryId;

    if (!nameChanged && !categoryChanged) {
      return existing;
    }

    let sortOrder = existing.sortOrder;

    if (categoryChanged) {
      if (input.destinationCategoryId !== null) {
        const destination = await repositories.categories.findById(input.destinationCategoryId);
        if (
          destination === null ||
          destination.archivedAt !== null ||
          destination.deletedAt !== null
        ) {
          throw new DomainValidationError(
            'Selected destination category does not exist or is inactive.',
            'INVALID_PARENT_CATEGORY',
          );
        }
      }

      const destinationSiblings = await repositories.activities.listByCategory(
        input.destinationCategoryId,
      );
      sortOrder = nextSortOrder(destinationSiblings);
    }

    const updated: Activity = {
      ...existing,
      name,
      categoryId: input.destinationCategoryId,
      sortOrder,
      updatedAt: timestamp,
    };

    await repositories.activities.save(updated);
    return updated;
  });
}

/**
 * Atomically updates sort orders for all active sibling activities under a category.
 */
export async function reorderActivities(
  transactions: TransactionRunner,
  input: ReorderActivitiesInput,
  now: () => UtcTimestamp = () => new Date().toISOString(),
): Promise<readonly Activity[]> {
  const timestamp = now();

  return transactions.run(async (repositories) => {
    const existing = await repositories.activities.listByCategory(input.categoryId);
    const byId = new Map(existing.map((activity) => [activity.id, activity]));

    assertExactReorderSet(
      existing.map((activity) => activity.id),
      input.orderedActivityIds,
      'activities',
    );

    const updatedActivities: Activity[] = [];
    for (let index = 0; index < input.orderedActivityIds.length; index += 1) {
      const id = input.orderedActivityIds[index]!;
      const activity = byId.get(id)!;
      const updated: Activity = {
        ...activity,
        sortOrder: index,
        updatedAt: timestamp,
      };
      await repositories.activities.save(updated);
      updatedActivities.push(updated);
    }

    return updatedActivities;
  });
}
