import type { Shortcut } from '../../entities';

/**
 * Persistence for text shortcuts.
 *
 * Uniqueness is defined on the normalized code. Deleting a shortcut does
 * not change historical observations, which store expanded text.
 */
export interface ShortcutRepository {
  findById(id: string): Promise<Shortcut | null>;
  findByNormalizedCode(normalizedCode: string): Promise<Shortcut | null>;
  listAll(): Promise<readonly Shortcut[]>;
  save(shortcut: Shortcut): Promise<void>;
  deleteById(id: string): Promise<void>;
}
