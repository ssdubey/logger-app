import type { UndoRecord } from '../../../domain/entities';
import type { UndoRepository } from '../../../domain/ports';
import { withPersistenceError } from '../database/persistence';
import type { SqliteExecutor } from '../database/sqlite-executor';
import {
  mapUndoRecordRow,
  undoRecordSaveParams,
  type UndoRecordRow,
} from '../mappers/support-mapper';

const UNDO_COLUMNS = `
  id,
  sequence_number,
  operation_type,
  payload_version,
  summary,
  payload_json,
  created_at
`;

const SAVE_UNDO_SQL = `
INSERT INTO undo_records (
  id,
  sequence_number,
  operation_type,
  payload_version,
  summary,
  payload_json,
  created_at
) VALUES (?, ?, ?, ?, ?, ?, ?)
ON CONFLICT(id) DO UPDATE SET
  sequence_number = excluded.sequence_number,
  operation_type = excluded.operation_type,
  payload_version = excluded.payload_version,
  summary = excluded.summary,
  payload_json = excluded.payload_json,
  created_at = excluded.created_at
`;

/**
 * SQLite adapter for `UndoRepository`.
 *
 * The 10-record retention limit belongs to the use case.
 */
export class SqliteUndoRepository implements UndoRepository {
  constructor(private readonly database: SqliteExecutor) {}

  async findById(id: string): Promise<UndoRecord | null> {
    return withPersistenceError(`Could not load undo record "${id}".`, async () => {
      const row = await this.database.getFirstAsync<UndoRecordRow>(
        `SELECT ${UNDO_COLUMNS} FROM undo_records WHERE id = ?`,
        [id],
      );

      return row ? mapUndoRecordRow(row) : null;
    });
  }

  async listNewestFirst(): Promise<readonly UndoRecord[]> {
    return withPersistenceError('Could not list undo records.', async () => {
      const rows = await this.database.getAllAsync<UndoRecordRow>(
        `SELECT ${UNDO_COLUMNS}
         FROM undo_records
         ORDER BY sequence_number DESC, id ASC`,
      );

      return rows.map(mapUndoRecordRow);
    });
  }

  async save(record: UndoRecord): Promise<void> {
    await withPersistenceError(`Could not save undo record "${record.id}".`, async () => {
      await this.database.runAsync(SAVE_UNDO_SQL, [...undoRecordSaveParams(record)]);
    });
  }

  async deleteById(id: string): Promise<void> {
    await withPersistenceError(`Could not delete undo record "${id}".`, async () => {
      await this.database.runAsync('DELETE FROM undo_records WHERE id = ?', [id]);
    });
  }
}
