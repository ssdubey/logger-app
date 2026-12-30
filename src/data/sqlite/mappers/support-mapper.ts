import type {
  AppSetting,
  ReportConfiguration,
  Shortcut,
  UndoRecord,
} from '../../../domain/entities';
import { UndoOperationType } from '../../../domain/enums';
import { PersistenceError } from '../../../domain/ports';
import { requireStoredInteger, requireStoredString } from '../database/persistence';
import { parseStoredJson, parseStoredJsonObject, serializeJson } from './json-mapper';

export interface ShortcutRow {
  id: unknown;
  short_code: unknown;
  normalized_code: unknown;
  expanded_text: unknown;
  created_at: unknown;
  updated_at: unknown;
}

export interface ReportConfigurationRow {
  id: unknown;
  config_json: unknown;
  updated_at: unknown;
}

export interface UndoRecordRow {
  id: unknown;
  sequence_number: unknown;
  operation_type: unknown;
  payload_version: unknown;
  summary: unknown;
  payload_json: unknown;
  created_at: unknown;
}

export interface AppSettingRow {
  key: unknown;
  value_json: unknown;
  updated_at: unknown;
}

export function mapShortcutRow(row: ShortcutRow): Shortcut {
  return {
    id: requireStoredString(row.id, 'shortcuts.id'),
    shortCode: requireStoredString(row.short_code, 'shortcuts.short_code'),
    normalizedCode: requireStoredString(row.normalized_code, 'shortcuts.normalized_code'),
    expandedText: requireStoredString(row.expanded_text, 'shortcuts.expanded_text'),
    createdAt: requireStoredString(row.created_at, 'shortcuts.created_at'),
    updatedAt: requireStoredString(row.updated_at, 'shortcuts.updated_at'),
  };
}

export function shortcutSaveParams(
  shortcut: Shortcut,
): readonly [string, string, string, string, string, string] {
  return [
    shortcut.id,
    shortcut.shortCode,
    shortcut.normalizedCode,
    shortcut.expandedText,
    shortcut.createdAt,
    shortcut.updatedAt,
  ];
}

export function mapReportConfigurationRow(row: ReportConfigurationRow): ReportConfiguration {
  return {
    id: requireStoredString(row.id, 'report_configurations.id'),
    configuration: parseStoredJsonObject(row.config_json, 'report_configurations.config_json'),
    updatedAt: requireStoredString(row.updated_at, 'report_configurations.updated_at'),
  };
}

export function reportConfigurationSaveParams(
  configuration: ReportConfiguration,
): readonly [string, string, string] {
  return [configuration.id, serializeJson(configuration.configuration), configuration.updatedAt];
}

export function mapUndoRecordRow(row: UndoRecordRow): UndoRecord {
  return {
    id: requireStoredString(row.id, 'undo_records.id'),
    sequenceNumber: requireStoredInteger(row.sequence_number, 'undo_records.sequence_number'),
    operationType: mapUndoOperationType(row.operation_type),
    payloadVersion: requireStoredInteger(row.payload_version, 'undo_records.payload_version'),
    summary: requireStoredString(row.summary, 'undo_records.summary'),
    payload: parseStoredJson(row.payload_json, 'undo_records.payload_json'),
    createdAt: requireStoredString(row.created_at, 'undo_records.created_at'),
  };
}

export function undoRecordSaveParams(
  record: UndoRecord,
): readonly [string, number, string, number, string, string, string] {
  return [
    record.id,
    record.sequenceNumber,
    record.operationType,
    record.payloadVersion,
    record.summary,
    serializeJson(record.payload),
    record.createdAt,
  ];
}

export function mapAppSettingRow(row: AppSettingRow): AppSetting {
  return {
    key: requireStoredString(row.key, 'app_settings.key'),
    value: parseStoredJson(row.value_json, 'app_settings.value_json'),
    updatedAt: requireStoredString(row.updated_at, 'app_settings.updated_at'),
  };
}

export function appSettingSaveParams(setting: AppSetting): readonly [string, string, string] {
  return [setting.key, serializeJson(setting.value), setting.updatedAt];
}

function mapUndoOperationType(value: unknown): UndoRecord['operationType'] {
  const operationType = requireStoredString(value, 'undo_records.operation_type');
  const supported = Object.values(UndoOperationType);

  if (supported.includes(operationType as UndoRecord['operationType'])) {
    return operationType as UndoRecord['operationType'];
  }

  throw new PersistenceError(
    `Stored undo_records.operation_type "${operationType}" is not supported.`,
  );
}
