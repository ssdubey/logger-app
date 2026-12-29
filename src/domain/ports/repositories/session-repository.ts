import type { Session, SessionValue } from '../../entities';
import type { UtcTimestamp } from '../../value-objects';

/**
 * Persistence for sessions and their recorded values.
 *
 * A missing session value means no log for that field. It is distinct
 * from a stored zero, false or empty text value.
 */
export interface SessionRepository {
  findSessionById(id: string): Promise<Session | null>;
  listSessionsByDailyEntry(dailyEntryId: string): Promise<readonly Session[]>;
  listDeletedSessions(): Promise<readonly Session[]>;
  listSessionsPurgeableAt(asOf: UtcTimestamp): Promise<readonly Session[]>;
  saveSession(session: Session): Promise<void>;
  listValuesBySession(sessionId: string): Promise<readonly SessionValue[]>;
  findValue(sessionId: string, fieldSnapshotId: string): Promise<SessionValue | null>;
  saveValue(value: SessionValue): Promise<void>;
  deleteValuesForSession(sessionId: string): Promise<void>;
  deleteSessionPermanently(id: string): Promise<void>;
}
