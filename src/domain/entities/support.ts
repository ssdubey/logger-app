import type { JsonObject, JsonValue, UtcTimestamp } from '../value-objects';
import type { UndoOperationType } from '../enums';

export interface Shortcut {
  id: string;
  shortCode: string;
  normalizedCode: string;
  expandedText: string;
  createdAt: UtcTimestamp;
  updatedAt: UtcTimestamp;
}

/**
 * One global report layout configuration.
 *
 * The JSON structure is intentionally not prescribed here.
 * Its shape will be defined when report configuration behaviour
 * is implemented, without weakening JSON compatibility.
 *
 * The configuration is a single updatable record, so only the last
 * update time is retained.
 */
export interface ReportConfiguration {
  id: string;
  configuration: JsonObject;
  updatedAt: UtcTimestamp;
}

/**
 * Versioned payloads allow undo data to evolve independently
 * from the current domain model.
 *
 * `sequenceNumber` orders the retained history. `summary` is the
 * user-facing description of the operation.
 */
export interface UndoRecord {
  id: string;
  sequenceNumber: number;
  operationType: UndoOperationType;
  payloadVersion: number;
  summary: string;
  payload: JsonValue;
  createdAt: UtcTimestamp;
}

export interface AppSetting {
  key: string;
  value: JsonValue;
  updatedAt: UtcTimestamp;
}

export interface SchemaMigration {
  version: number;
  name: string;
  appliedAt: UtcTimestamp;
}
