import type { Session } from '../../../domain/entities';
import {
  requireStoredInteger,
  requireStoredNullableString,
  requireStoredString,
} from '../database/persistence';

export interface SessionRow {
  id: unknown;
  daily_entry_id: unknown;
  sort_order: unknown;
  deleted_at: unknown;
  purge_after: unknown;
  created_at: unknown;
  updated_at: unknown;
}

export function mapSessionRow(row: SessionRow): Session {
  return {
    id: requireStoredString(row.id, 'sessions.id'),
    dailyEntryId: requireStoredString(row.daily_entry_id, 'sessions.daily_entry_id'),
    sortOrder: requireStoredInteger(row.sort_order, 'sessions.sort_order'),
    deletedAt: requireStoredNullableString(row.deleted_at, 'sessions.deleted_at'),
    purgeAfter: requireStoredNullableString(row.purge_after, 'sessions.purge_after'),
    createdAt: requireStoredString(row.created_at, 'sessions.created_at'),
    updatedAt: requireStoredString(row.updated_at, 'sessions.updated_at'),
  };
}

export function sessionSaveParams(
  session: Session,
): readonly [string, string, number, string | null, string | null, string, string] {
  return [
    session.id,
    session.dailyEntryId,
    session.sortOrder,
    session.deletedAt,
    session.purgeAfter,
    session.createdAt,
    session.updatedAt,
  ];
}
