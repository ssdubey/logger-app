import type { Category } from '../../entities';

/**
 * Persistence for the category hierarchy.
 *
 * Callers supply already validated entities and identifiers. Soft-deleted
 * and archived categories remain stored so historical references survive.
 *
 * `findById` returns the category whether it is active, archived or
 * soft-deleted. `listChildren` returns only categories that are neither
 * archived nor soft-deleted. A null parent id means the root level.
 * `listArchived` returns archived categories that are not soft-deleted.
 * `listDeleted` returns soft-deleted categories that have not been
 * permanently purged.
 */
export interface CategoryRepository {
  findById(id: string): Promise<Category | null>;
  listChildren(parentId: string | null): Promise<readonly Category[]>;
  listArchived(): Promise<readonly Category[]>;
  listDeleted(): Promise<readonly Category[]>;
  save(category: Category): Promise<void>;
}
