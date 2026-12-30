import type { Shortcut } from '../../../domain/entities';
import type { ShortcutRepository } from '../../../domain/ports';
import { withPersistenceError } from '../database/persistence';
import type { SqliteExecutor } from '../database/sqlite-executor';
import { mapShortcutRow, shortcutSaveParams, type ShortcutRow } from '../mappers/support-mapper';

const SHORTCUT_COLUMNS = `
  id,
  short_code,
  normalized_code,
  expanded_text,
  created_at,
  updated_at
`;

const SAVE_SHORTCUT_SQL = `
INSERT INTO shortcuts (
  id,
  short_code,
  normalized_code,
  expanded_text,
  created_at,
  updated_at
) VALUES (?, ?, ?, ?, ?, ?)
ON CONFLICT(id) DO UPDATE SET
  short_code = excluded.short_code,
  normalized_code = excluded.normalized_code,
  expanded_text = excluded.expanded_text,
  created_at = excluded.created_at,
  updated_at = excluded.updated_at
`;

/**
 * SQLite adapter for `ShortcutRepository`.
 *
 * Uniqueness is enforced on `normalized_code`. Callers supply the already
 * normalized value.
 */
export class SqliteShortcutRepository implements ShortcutRepository {
  constructor(private readonly database: SqliteExecutor) {}

  async findById(id: string): Promise<Shortcut | null> {
    return withPersistenceError(`Could not load shortcut "${id}".`, async () => {
      const row = await this.database.getFirstAsync<ShortcutRow>(
        `SELECT ${SHORTCUT_COLUMNS} FROM shortcuts WHERE id = ?`,
        [id],
      );

      return row ? mapShortcutRow(row) : null;
    });
  }

  async findByNormalizedCode(normalizedCode: string): Promise<Shortcut | null> {
    return withPersistenceError(`Could not load shortcut "${normalizedCode}".`, async () => {
      const row = await this.database.getFirstAsync<ShortcutRow>(
        `SELECT ${SHORTCUT_COLUMNS} FROM shortcuts WHERE normalized_code = ?`,
        [normalizedCode],
      );

      return row ? mapShortcutRow(row) : null;
    });
  }

  async listAll(): Promise<readonly Shortcut[]> {
    return withPersistenceError('Could not list shortcuts.', async () => {
      const rows = await this.database.getAllAsync<ShortcutRow>(
        `SELECT ${SHORTCUT_COLUMNS}
         FROM shortcuts
         ORDER BY normalized_code ASC, id ASC`,
      );

      return rows.map(mapShortcutRow);
    });
  }

  async save(shortcut: Shortcut): Promise<void> {
    await withPersistenceError(`Could not save shortcut "${shortcut.id}".`, async () => {
      await this.database.runAsync(SAVE_SHORTCUT_SQL, [...shortcutSaveParams(shortcut)]);
    });
  }

  async deleteById(id: string): Promise<void> {
    await withPersistenceError(`Could not delete shortcut "${id}".`, async () => {
      await this.database.runAsync('DELETE FROM shortcuts WHERE id = ?', [id]);
    });
  }
}
