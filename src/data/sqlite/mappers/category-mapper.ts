import type { Category } from '../../../domain/entities';
import {
  requireStoredInteger,
  requireStoredNullableString,
  requireStoredString,
} from '../database/persistence';

export interface CategoryRow {
  id: unknown;
  parent_id: unknown;
  name: unknown;
  sort_order: unknown;
  archived_at: unknown;
  deleted_at: unknown;
  created_at: unknown;
  updated_at: unknown;
}

export function mapCategoryRow(row: CategoryRow): Category {
  return {
    id: requireStoredString(row.id, 'categories.id'),
    parentId: requireStoredNullableString(row.parent_id, 'categories.parent_id'),
    name: requireStoredString(row.name, 'categories.name'),
    sortOrder: requireStoredInteger(row.sort_order, 'categories.sort_order'),
    archivedAt: requireStoredNullableString(row.archived_at, 'categories.archived_at'),
    deletedAt: requireStoredNullableString(row.deleted_at, 'categories.deleted_at'),
    createdAt: requireStoredString(row.created_at, 'categories.created_at'),
    updatedAt: requireStoredString(row.updated_at, 'categories.updated_at'),
  };
}

export function categorySaveParams(
  category: Category,
): readonly [string, string | null, string, number, string | null, string | null, string, string] {
  return [
    category.id,
    category.parentId,
    category.name,
    category.sortOrder,
    category.archivedAt,
    category.deletedAt,
    category.createdAt,
    category.updatedAt,
  ];
}
