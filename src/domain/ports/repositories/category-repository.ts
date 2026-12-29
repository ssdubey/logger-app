import type { Category } from '../../entities';

/**
 * Persistence for the category hierarchy.
 *
 * Callers supply already validated entities and identifiers. Soft-deleted
 * and archived categories remain stored so historical references survive.
 */
export interface CategoryRepository {
  findById(id: string): Promise<Category | null>;
  listChildren(parentId: string | null): Promise<readonly Category[]>;
  listArchived(): Promise<readonly Category[]>;
  listDeleted(): Promise<readonly Category[]>;
  save(category: Category): Promise<void>;
}
