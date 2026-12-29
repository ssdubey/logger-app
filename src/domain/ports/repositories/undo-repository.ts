import type { UndoOperationType } from '../../enums';
import type { JsonValue, UtcTimestamp } from '../../value-objects';

/**
 * Undo record as stored, including ordering and display fields that the
 * current `UndoRecord` entity does not declare.
 */
export interface StoredUndoRecord {
  readonly id: string;
  readonly sequenceNumber: number;
  readonly operationType: UndoOperationType;
  readonly payloadVersion: number;
  readonly summary: string;
  readonly payload: JsonValue;
  readonly createdAt: UtcTimestamp;
}

/**
 * Persistence for the bounded undo history.
 *
 * Retention of at most 10 records is a use-case rule. The repository
 * stores records and can delete one by id when the use case discards it.
 */
export interface UndoRepository {
  findById(id: string): Promise<StoredUndoRecord | null>;
  listNewestFirst(): Promise<readonly StoredUndoRecord[]>;
  save(record: StoredUndoRecord): Promise<void>;
  deleteById(id: string): Promise<void>;
}
