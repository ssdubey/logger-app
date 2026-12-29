import type { UndoRecord } from '../../entities';

/**
 * Persistence for the bounded undo history.
 *
 * At most 10 eligible records are retained. That limit is enforced by the
 * use case: it lists the newest records and deletes the oldest. The
 * repository stores the versioned payload and does not start a transaction.
 */
export interface UndoRepository {
  findById(id: string): Promise<UndoRecord | null>;
  listNewestFirst(): Promise<readonly UndoRecord[]>;
  save(record: UndoRecord): Promise<void>;
  deleteById(id: string): Promise<void>;
}
