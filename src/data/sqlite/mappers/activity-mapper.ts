import type { Activity } from '../../../domain/entities';
import {
  requireStoredInteger,
  requireStoredNullableString,
  requireStoredString,
} from '../database/persistence';

export interface ActivityRow {
  id: unknown;
  category_id: unknown;
  name: unknown;
  sort_order: unknown;
  archived_at: unknown;
  deleted_at: unknown;
  created_at: unknown;
  updated_at: unknown;
}

export function mapActivityRow(row: ActivityRow): Activity {
  return {
    id: requireStoredString(row.id, 'activities.id'),
    categoryId: requireStoredNullableString(row.category_id, 'activities.category_id'),
    name: requireStoredString(row.name, 'activities.name'),
    sortOrder: requireStoredInteger(row.sort_order, 'activities.sort_order'),
    archivedAt: requireStoredNullableString(row.archived_at, 'activities.archived_at'),
    deletedAt: requireStoredNullableString(row.deleted_at, 'activities.deleted_at'),
    createdAt: requireStoredString(row.created_at, 'activities.created_at'),
    updatedAt: requireStoredString(row.updated_at, 'activities.updated_at'),
  };
}

export function activitySaveParams(
  activity: Activity,
): readonly [string, string | null, string, number, string | null, string | null, string, string] {
  return [
    activity.id,
    activity.categoryId,
    activity.name,
    activity.sortOrder,
    activity.archivedAt,
    activity.deletedAt,
    activity.createdAt,
    activity.updatedAt,
  ];
}
