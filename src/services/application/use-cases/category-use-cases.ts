import type { Category } from '../../../domain/entities';
import { DomainValidationError } from '../../../domain/errors/domain-validation-error';
import type { IdGenerator } from '../../../domain/ports';
import { normalizeRequiredName } from '../../../domain/validation';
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
