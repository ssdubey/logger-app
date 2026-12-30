import type { Activity, TrackingField } from '../../../domain/entities';
import type { TrackingFieldType } from '../../../domain/enums';
import { DomainValidationError } from '../../../domain/errors/domain-validation-error';
import type { IdGenerator } from '../../../domain/ports';
import { normalizeRequiredName, normalizeTrackingFieldUnit } from '../../../domain/validation';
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
