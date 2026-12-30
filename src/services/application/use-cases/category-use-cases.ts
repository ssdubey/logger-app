import type { Category } from '../../../domain/entities';
import { DomainValidationError } from '../../../domain/errors/domain-validation-error';
import type { IdGenerator } from '../../../domain/ports';
import {
  assertExactReorderSet,
  assertValidCategoryMove,
  normalizeRequiredName,
} from '../../../domain/validation';
import type { UtcTimestamp } from '../../../domain/value-objects';
import type { TransactionRunner } from '../transaction';

export interface CreateCategoryInput {
  readonly name: string;
  readonly parentId: string | null;
}

export interface RenameCategoryInput {
  readonly id: string;
  readonly name: string;
}

export interface MoveCategoryInput {
  readonly id: string;
  readonly destinationParentId: string | null;
}

export interface UpdateCategoryInput {
  readonly id: string;
  readonly name: string;
  readonly destinationParentId: string | null;
}

export interface ReorderCategoriesInput {
  readonly parentId: string | null;
  readonly orderedCategoryIds: readonly string[];
}

function nextSortOrder(existing: readonly { readonly sortOrder: number }[]): number {
  return existing.reduce((max, item) => Math.max(max, item.sortOrder + 1), 0);
}

/**
 * Creates a category at the root level or inside an active parent category.
 */
export async function createCategory(
  transactions: TransactionRunner,
  idGenerator: IdGenerator,
  input: CreateCategoryInput,
  now: () => UtcTimestamp = () => new Date().toISOString(),
): Promise<Category> {
  const name = normalizeRequiredName(input.name, 'Category name');
  const timestamp = now();

  return transactions.run(async (repositories) => {
    if (input.parentId !== null) {
      const parent = await repositories.categories.findById(input.parentId);
      if (parent === null || parent.archivedAt !== null || parent.deletedAt !== null) {
        throw new DomainValidationError(
          'Selected parent category does not exist or is inactive.',
          'INVALID_PARENT_CATEGORY',
        );
      }
    }

    const siblings = await repositories.categories.listChildren(input.parentId);
    const category: Category = {
      id: idGenerator.generate(),
      parentId: input.parentId,
      name,
      sortOrder: nextSortOrder(siblings),
      archivedAt: null,
      deletedAt: null,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    await repositories.categories.save(category);
    return category;
  });
}

/**
 * Renames an existing active category without changing its ID, parent, or order.
 */
export async function renameCategory(
  transactions: TransactionRunner,
  input: RenameCategoryInput,
  now: () => UtcTimestamp = () => new Date().toISOString(),
): Promise<Category> {
  const name = normalizeRequiredName(input.name, 'Category name');
  const timestamp = now();

  return transactions.run(async (repositories) => {
    const existing = await repositories.categories.findById(input.id);
    if (existing === null || existing.archivedAt !== null || existing.deletedAt !== null) {
      throw new DomainValidationError(
        'Category was not found or is inactive.',
        'CATEGORY_NOT_FOUND',
      );
    }

    const updated: Category = {
      ...existing,
      name,
      updatedAt: timestamp,
    };

    await repositories.categories.save(updated);
    return updated;
  });
}

/**
 * Moves an existing active category to the root level or under another active
 * category while preserving its ID, name, creation timestamp, and descendants.
 */
export async function moveCategory(
  transactions: TransactionRunner,
  input: MoveCategoryInput,
  now: () => UtcTimestamp = () => new Date().toISOString(),
): Promise<Category> {
  const timestamp = now();

  return transactions.run(async (repositories) => {
    const existing = await repositories.categories.findById(input.id);
    if (existing === null || existing.archivedAt !== null || existing.deletedAt !== null) {
      throw new DomainValidationError(
        'Category was not found or is inactive.',
        'CATEGORY_NOT_FOUND',
      );
    }

    if (existing.parentId === input.destinationParentId) {
      return existing;
    }

    if (input.destinationParentId !== null) {
      const parentById = new Map<string, string | null>();
      let cursor: string | null = input.destinationParentId;

      while (cursor !== null) {
        if (cursor === input.id) {
          parentById.set(cursor, existing.parentId);
          break;
        }
        if (parentById.has(cursor)) {
          break;
        }
        const candidate = await repositories.categories.findById(cursor);
        if (candidate === null || candidate.archivedAt !== null || candidate.deletedAt !== null) {
          if (cursor === input.destinationParentId) {
            throw new DomainValidationError(
              'Selected destination category does not exist or is inactive.',
              'INVALID_PARENT_CATEGORY',
            );
          }
          break;
        }
        parentById.set(candidate.id, candidate.parentId);
        cursor = candidate.parentId;
      }

      assertValidCategoryMove(input.id, input.destinationParentId, parentById);
    }

    const destinationSiblings = await repositories.categories.listChildren(
      input.destinationParentId,
    );
    const updated: Category = {
      ...existing,
      parentId: input.destinationParentId,
      sortOrder: nextSortOrder(destinationSiblings),
      updatedAt: timestamp,
    };

    await repositories.categories.save(updated);
    return updated;
  });
}

/**
 * Updates a category's name and parent in one atomic transaction.
 *
 * Preserves ID, creation timestamp, and descendants. Avoids writing when
 * neither value changed.
 */
export async function updateCategory(
  transactions: TransactionRunner,
  input: UpdateCategoryInput,
  now: () => UtcTimestamp = () => new Date().toISOString(),
): Promise<Category> {
  const name = normalizeRequiredName(input.name, 'Category name');
  const timestamp = now();

  return transactions.run(async (repositories) => {
    const existing = await repositories.categories.findById(input.id);
    if (existing === null || existing.archivedAt !== null || existing.deletedAt !== null) {
      throw new DomainValidationError(
        'Category was not found or is inactive.',
        'CATEGORY_NOT_FOUND',
      );
    }

    const nameChanged = existing.name !== name;
    const parentChanged = existing.parentId !== input.destinationParentId;

    if (!nameChanged && !parentChanged) {
      return existing;
    }

    let sortOrder = existing.sortOrder;

    if (parentChanged) {
      if (input.destinationParentId !== null) {
        const parentById = new Map<string, string | null>();
        let cursor: string | null = input.destinationParentId;

        while (cursor !== null) {
          if (cursor === input.id) {
            parentById.set(cursor, existing.parentId);
            break;
          }
          if (parentById.has(cursor)) {
            break;
          }
          const candidate = await repositories.categories.findById(cursor);
          if (candidate === null || candidate.archivedAt !== null || candidate.deletedAt !== null) {
            if (cursor === input.destinationParentId) {
              throw new DomainValidationError(
                'Selected destination category does not exist or is inactive.',
                'INVALID_PARENT_CATEGORY',
              );
            }
            break;
          }
          parentById.set(candidate.id, candidate.parentId);
          cursor = candidate.parentId;
        }

        assertValidCategoryMove(input.id, input.destinationParentId, parentById);
      }

      const destinationSiblings = await repositories.categories.listChildren(
        input.destinationParentId,
      );
      sortOrder = nextSortOrder(destinationSiblings);
    }

    const updated: Category = {
      ...existing,
      name,
      parentId: input.destinationParentId,
      sortOrder,
      updatedAt: timestamp,
    };

    await repositories.categories.save(updated);
    return updated;
  });
}

/**
 * Atomically updates sort orders for all active sibling categories under a parent.
 */
export async function reorderCategories(
  transactions: TransactionRunner,
  input: ReorderCategoriesInput,
  now: () => UtcTimestamp = () => new Date().toISOString(),
): Promise<readonly Category[]> {
  const timestamp = now();

  return transactions.run(async (repositories) => {
    const existing = await repositories.categories.listChildren(input.parentId);
    const byId = new Map(existing.map((category) => [category.id, category]));

    assertExactReorderSet(
      existing.map((category) => category.id),
      input.orderedCategoryIds,
      'categories',
    );

    const updatedCategories: Category[] = [];
    for (let index = 0; index < input.orderedCategoryIds.length; index += 1) {
      const id = input.orderedCategoryIds[index]!;
      const category = byId.get(id)!;
      const updated: Category = {
        ...category,
        sortOrder: index,
        updatedAt: timestamp,
      };
      await repositories.categories.save(updated);
      updatedCategories.push(updated);
    }

    return updatedCategories;
  });
}
