import type { Category } from '../../../domain/entities';
import type { CategoryRepository } from '../../../domain/ports';
import type { SqliteExecutor } from '../database/sqlite-executor';
import { withPersistenceError } from '../database/persistence';
import { categorySaveParams, mapCategoryRow, type CategoryRow } from '../mappers/category-mapper';

const CATEGORY_COLUMNS = `
  id,
  parent_id,
  name,
  sort_order,
  archived_at,
  deleted_at,
  created_at,
  updated_at
`;

const SAVE_CATEGORY_SQL = `
INSERT INTO categories (
  id,
  parent_id,
  name,
  sort_order,
  archived_at,
  deleted_at,
  created_at,
  updated_at
) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
ON CONFLICT(id) DO UPDATE SET
  parent_id = excluded.parent_id,
  name = excluded.name,
  sort_order = excluded.sort_order,
  archived_at = excluded.archived_at,
  deleted_at = excluded.deleted_at,
  created_at = excluded.created_at,
  updated_at = excluded.updated_at
`;

/**
 * SQLite adapter for `CategoryRepository`.
 *
 * List queries are ordered by `sort_order`, then `id`. `save` writes every
 * domain field and does not change archived or deleted state on its own.
 */
export class SqliteCategoryRepository implements CategoryRepository {
  constructor(private readonly database: SqliteExecutor) {}

  async findById(id: string): Promise<Category | null> {
    return withPersistenceError(`Could not load category "${id}".`, async () => {
      const row = await this.database.getFirstAsync<CategoryRow>(
        `SELECT ${CATEGORY_COLUMNS} FROM categories WHERE id = ?`,
        [id],
      );

      return row ? mapCategoryRow(row) : null;
    });
  }

  async listChildren(parentId: string | null): Promise<readonly Category[]> {
    return withPersistenceError('Could not list child categories.', async () => {
      const rows =
        parentId === null
          ? await this.database.getAllAsync<CategoryRow>(
              `SELECT ${CATEGORY_COLUMNS}
               FROM categories
               WHERE parent_id IS NULL
                 AND archived_at IS NULL
                 AND deleted_at IS NULL
               ORDER BY sort_order ASC, id ASC`,
            )
          : await this.database.getAllAsync<CategoryRow>(
              `SELECT ${CATEGORY_COLUMNS}
               FROM categories
               WHERE parent_id = ?
                 AND archived_at IS NULL
                 AND deleted_at IS NULL
               ORDER BY sort_order ASC, id ASC`,
              [parentId],
            );

      return rows.map(mapCategoryRow);
    });
  }

  async listArchived(): Promise<readonly Category[]> {
    return withPersistenceError('Could not list archived categories.', async () => {
      const rows = await this.database.getAllAsync<CategoryRow>(
        `SELECT ${CATEGORY_COLUMNS}
         FROM categories
         WHERE archived_at IS NOT NULL
           AND deleted_at IS NULL
         ORDER BY sort_order ASC, id ASC`,
      );

      return rows.map(mapCategoryRow);
    });
  }

  async listDeleted(): Promise<readonly Category[]> {
    return withPersistenceError('Could not list deleted categories.', async () => {
      const rows = await this.database.getAllAsync<CategoryRow>(
        `SELECT ${CATEGORY_COLUMNS}
         FROM categories
         WHERE deleted_at IS NOT NULL
         ORDER BY sort_order ASC, id ASC`,
      );

      return rows.map(mapCategoryRow);
    });
  }

  async save(category: Category): Promise<void> {
    await withPersistenceError(`Could not save category "${category.id}".`, async () => {
      await this.database.runAsync(SAVE_CATEGORY_SQL, [...categorySaveParams(category)]);
    });
  }
}
