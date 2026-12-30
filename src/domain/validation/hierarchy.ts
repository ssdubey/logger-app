import { DomainValidationError } from '../errors/domain-validation-error';

/**
 * Ensures a category is not moved into itself or any of its descendants.
 *
 * `parentById` maps active category IDs to their parent category ID (or null).
 */
export function assertValidCategoryMove(
  categoryId: string,
  destinationParentId: string | null,
  parentById: ReadonlyMap<string, string | null>,
): void {
  if (destinationParentId === null) {
    return;
  }

  if (destinationParentId === categoryId) {
    throw new DomainValidationError(
      'A category cannot be moved into itself.',
      'CATEGORY_SELF_PARENT',
    );
  }

  const visited = new Set<string>([categoryId]);
  let current: string | null = destinationParentId;

  while (current !== null) {
    if (visited.has(current)) {
      throw new DomainValidationError(
        'A category cannot be moved into one of its descendants.',
        'CATEGORY_CYCLE',
      );
    }

    visited.add(current);
    current = parentById.get(current) ?? null;
  }
}

/**
 * Validates that a reorder request includes every active sibling ID exactly once.
 */
export function assertExactReorderSet(
  existingIds: readonly string[],
  orderedIds: readonly string[],
  label: string,
): void {
  const existingSet = new Set(existingIds);
  const orderedSet = new Set(orderedIds);

  if (orderedSet.size !== orderedIds.length || orderedSet.size !== existingSet.size) {
    throw new DomainValidationError(
      `Reordered ${label} must include every active item exactly once.`,
      'INVALID_SORT_ORDER_SET',
    );
  }

  for (const id of orderedIds) {
    if (!existingSet.has(id)) {
      throw new DomainValidationError(
        `Reordered ${label} contain an unknown ID "${id}".`,
        'INVALID_SORT_ORDER_SET',
      );
    }
  }
}
