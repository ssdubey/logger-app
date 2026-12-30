import type { Session, SessionValue } from '../../../domain/entities';
import type { SessionRepository } from '../../../domain/ports';
import type { UtcTimestamp } from '../../../domain/value-objects';
import { withPersistenceError } from '../database/persistence';
import type { SqliteExecutor } from '../database/sqlite-executor';
import { mapSessionRow, sessionSaveParams, type SessionRow } from '../mappers/session-mapper';
import {
  mapSessionValueRow,
  sessionValueSaveParams,
  type SessionValueRow,
} from '../mappers/session-value-mapper';

const SESSION_COLUMNS = `
  id,
  daily_entry_id,
  sort_order,
  deleted_at,
  purge_after,
  created_at,
  updated_at
`;

const VALUE_COLUMNS = `
  id,
  session_id,
  daily_entry_id,
  field_snapshot_id,
  value_type,
  bool_value,
  numeric_milli,
  text_value,
  time_seconds,
  unit_kind,
  unit_code,
  created_at,
  updated_at
`;

const SAVE_SESSION_SQL = `
INSERT INTO sessions (
  id,
  daily_entry_id,
  sort_order,
  deleted_at,
  purge_after,
  created_at,
  updated_at
) VALUES (?, ?, ?, ?, ?, ?, ?)
ON CONFLICT(id) DO UPDATE SET
  daily_entry_id = excluded.daily_entry_id,
  sort_order = excluded.sort_order,
  deleted_at = excluded.deleted_at,
  purge_after = excluded.purge_after,
  created_at = excluded.created_at,
  updated_at = excluded.updated_at
`;

const SAVE_VALUE_SQL = `
INSERT INTO session_values (
  id,
  session_id,
  daily_entry_id,
  field_snapshot_id,
  value_type,
  bool_value,
  numeric_milli,
  text_value,
  time_seconds,
  unit_kind,
  unit_code,
  created_at,
  updated_at
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
ON CONFLICT(id) DO UPDATE SET
  session_id = excluded.session_id,
  daily_entry_id = excluded.daily_entry_id,
  field_snapshot_id = excluded.field_snapshot_id,
  value_type = excluded.value_type,
  bool_value = excluded.bool_value,
  numeric_milli = excluded.numeric_milli,
  text_value = excluded.text_value,
  time_seconds = excluded.time_seconds,
  unit_kind = excluded.unit_kind,
  unit_code = excluded.unit_code,
  created_at = excluded.created_at,
  updated_at = excluded.updated_at
`;

/**
 * SQLite adapter for `SessionRepository`.
 *
 * `findSessionById` includes soft-deleted sessions.
 * `listSessionsByDailyEntry` returns sessions whose `deleted_at` is null,
 * ordered by `sort_order`, then `id`. Permanent deletion issues multiple
 * statements. Call it inside an application transaction when the whole
 * delete must be atomic.
 */
export class SqliteSessionRepository implements SessionRepository {
  constructor(private readonly database: SqliteExecutor) {}

  async findSessionById(id: string): Promise<Session | null> {
    return withPersistenceError(`Could not load session "${id}".`, async () => {
      const row = await this.database.getFirstAsync<SessionRow>(
        `SELECT ${SESSION_COLUMNS} FROM sessions WHERE id = ?`,
        [id],
      );

      return row ? mapSessionRow(row) : null;
    });
  }

  async listSessionsByDailyEntry(dailyEntryId: string): Promise<readonly Session[]> {
    return withPersistenceError(
      `Could not list sessions for daily entry "${dailyEntryId}".`,
      async () => {
        const rows = await this.database.getAllAsync<SessionRow>(
          `SELECT ${SESSION_COLUMNS}
           FROM sessions
           WHERE daily_entry_id = ?
             AND deleted_at IS NULL
           ORDER BY sort_order ASC, id ASC`,
          [dailyEntryId],
        );

        return rows.map(mapSessionRow);
      },
    );
  }

  async listDeletedSessions(): Promise<readonly Session[]> {
    return withPersistenceError('Could not list deleted sessions.', async () => {
      const rows = await this.database.getAllAsync<SessionRow>(
        `SELECT ${SESSION_COLUMNS}
         FROM sessions
         WHERE deleted_at IS NOT NULL
         ORDER BY deleted_at ASC, id ASC`,
      );

      return rows.map(mapSessionRow);
    });
  }

  async listSessionsPurgeableAt(asOf: UtcTimestamp): Promise<readonly Session[]> {
    return withPersistenceError('Could not list purgeable sessions.', async () => {
      const rows = await this.database.getAllAsync<SessionRow>(
        `SELECT ${SESSION_COLUMNS}
         FROM sessions
         WHERE deleted_at IS NOT NULL
           AND purge_after IS NOT NULL
           AND purge_after <= ?
         ORDER BY purge_after ASC, id ASC`,
        [asOf],
      );

      return rows.map(mapSessionRow);
    });
  }

  async saveSession(session: Session): Promise<void> {
    await withPersistenceError(`Could not save session "${session.id}".`, async () => {
      await this.database.runAsync(SAVE_SESSION_SQL, [...sessionSaveParams(session)]);
    });
  }

  async listValuesBySession(sessionId: string): Promise<readonly SessionValue[]> {
    return withPersistenceError(`Could not list values for session "${sessionId}".`, async () => {
      const rows = await this.database.getAllAsync<SessionValueRow>(
        `SELECT ${VALUE_COLUMNS}
         FROM session_values
         WHERE session_id = ?
         ORDER BY field_snapshot_id ASC, id ASC`,
        [sessionId],
      );

      return rows.map(mapSessionValueRow);
    });
  }

  async findValue(sessionId: string, fieldSnapshotId: string): Promise<SessionValue | null> {
    return withPersistenceError(
      `Could not load the session value for field snapshot "${fieldSnapshotId}".`,
      async () => {
        const row = await this.database.getFirstAsync<SessionValueRow>(
          `SELECT ${VALUE_COLUMNS}
           FROM session_values
           WHERE session_id = ?
             AND field_snapshot_id = ?`,
          [sessionId, fieldSnapshotId],
        );

        return row ? mapSessionValueRow(row) : null;
      },
    );
  }

  async saveValue(value: SessionValue): Promise<void> {
    await withPersistenceError(`Could not save session value "${value.id}".`, async () => {
      await this.database.runAsync(SAVE_VALUE_SQL, [...sessionValueSaveParams(value)]);
    });
  }

  async deleteValuesForSession(sessionId: string): Promise<void> {
    await withPersistenceError(`Could not delete values for session "${sessionId}".`, async () => {
      await this.database.runAsync('DELETE FROM session_values WHERE session_id = ?', [sessionId]);
    });
  }

  async deleteSessionPermanently(id: string): Promise<void> {
    await withPersistenceError(`Could not permanently delete session "${id}".`, async () => {
      await this.database.runAsync('DELETE FROM session_values WHERE session_id = ?', [id]);
      await this.database.runAsync('DELETE FROM sessions WHERE id = ?', [id]);
    });
  }
}
