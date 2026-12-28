import type { CalendarDate, UtcTimestamp } from '../value-objects';

export interface Category {
  id: string;
  parentId: string | null;
  name: string;
  sortOrder: number;
  archivedAt: UtcTimestamp | null;
  deletedAt: UtcTimestamp | null;
  createdAt: UtcTimestamp;
  updatedAt: UtcTimestamp;
}

export interface Activity {
  id: string;
  categoryId: string | null;
  name: string;
  sortOrder: number;
  archivedAt: UtcTimestamp | null;
  deletedAt: UtcTimestamp | null;
  createdAt: UtcTimestamp;
  updatedAt: UtcTimestamp;
}
