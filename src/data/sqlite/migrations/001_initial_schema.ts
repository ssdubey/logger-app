import type { Migration } from './types';

/**
 * Migration 1 creates the approved application schema.
 *
 * Foreign keys use SQLite's default NO ACTION behaviour so deletes cannot
 * bypass Recently Deleted or historical recovery. `schema_migrations` is
 * owned by the migration runner and is not created here.
 */
export const initialSchemaMigration: Migration = {
  version: 1,
  name: 'initial_schema',
  async up(database) {
    await database.execAsync(`
CREATE TABLE categories (
  id TEXT PRIMARY KEY NOT NULL,
  parent_id TEXT,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  archived_at TEXT,
  deleted_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (parent_id IS NULL OR parent_id <> id),
  FOREIGN KEY (parent_id) REFERENCES categories(id)
);
`);

    await database.execAsync(`
CREATE INDEX idx_categories_parent_sort
  ON categories(parent_id, sort_order);
`);

    await database.execAsync(`
CREATE INDEX idx_categories_archived_deleted
  ON categories(archived_at, deleted_at);
`);

    await database.execAsync(`
CREATE TABLE activities (
  id TEXT PRIMARY KEY NOT NULL,
  category_id TEXT,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  archived_at TEXT,
  deleted_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (category_id) REFERENCES categories(id)
);
`);

    await database.execAsync(`
CREATE INDEX idx_activities_category_sort
  ON activities(category_id, sort_order);
`);

    await database.execAsync(`
CREATE INDEX idx_activities_archived_deleted
  ON activities(archived_at, deleted_at);
`);

    await database.execAsync(`
CREATE TABLE tracking_fields (
  id TEXT PRIMARY KEY NOT NULL,
  activity_id TEXT NOT NULL,
  name TEXT NOT NULL,
  field_type TEXT NOT NULL,
  unit_kind TEXT NOT NULL,
  unit_code TEXT,
  sort_order INTEGER NOT NULL,
  archived_at TEXT,
  deleted_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (field_type IN ('boolean', 'numeric', 'text', 'time')),
  CHECK (unit_kind IN ('none', 'predefined', 'custom')),
  CHECK (
    (unit_kind = 'none' AND unit_code IS NULL)
    OR (
      unit_kind IN ('predefined', 'custom')
      AND unit_code IS NOT NULL
      AND length(trim(unit_code)) > 0
    )
  ),
  CHECK (
    field_type = 'numeric'
    OR (unit_kind = 'none' AND unit_code IS NULL)
  ),
  FOREIGN KEY (activity_id) REFERENCES activities(id)
);
`);

    await database.execAsync(`
CREATE INDEX idx_tracking_fields_activity_sort
  ON tracking_fields(activity_id, sort_order);
`);

    await database.execAsync(`
CREATE TABLE activity_schedules (
  id TEXT PRIMARY KEY NOT NULL,
  activity_id TEXT NOT NULL,
  weekdays_json TEXT NOT NULL,
  effective_from TEXT NOT NULL,
  effective_to TEXT,
  is_active INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (is_active IN (0, 1)),
  CHECK (effective_to IS NULL OR effective_to >= effective_from),
  FOREIGN KEY (activity_id) REFERENCES activities(id)
);
`);

    await database.execAsync(`
CREATE INDEX idx_activity_schedules_activity_dates
  ON activity_schedules(activity_id, effective_from, effective_to);
`);

    await database.execAsync(`
CREATE TABLE schedule_date_exceptions (
  id TEXT PRIMARY KEY NOT NULL,
  schedule_id TEXT NOT NULL,
  exception_date TEXT NOT NULL,
  is_scheduled INTEGER NOT NULL,
  CHECK (is_scheduled IN (0, 1)),
  UNIQUE (schedule_id, exception_date),
  FOREIGN KEY (schedule_id) REFERENCES activity_schedules(id)
);
`);

    await database.execAsync(`
CREATE TABLE daily_activity_entries (
  id TEXT PRIMARY KEY NOT NULL,
  activity_id TEXT NOT NULL,
  log_date TEXT NOT NULL,
  source TEXT NOT NULL,
  is_enabled INTEGER NOT NULL,
  activity_name_snapshot TEXT NOT NULL,
  category_path_snapshot_json TEXT NOT NULL,
  manual_status_override TEXT,
  manual_override_at TEXT,
  deleted_at TEXT,
  purge_after TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (source IN ('scheduled', 'manual', 'duplicated')),
  CHECK (is_enabled IN (0, 1)),
  CHECK (
    manual_status_override IS NULL
    OR manual_status_override IN ('not-started', 'partially-completed', 'completed')
  ),
  UNIQUE (activity_id, log_date),
  FOREIGN KEY (activity_id) REFERENCES activities(id)
);
`);

    await database.execAsync(`
CREATE INDEX idx_daily_activity_entries_log_date
  ON daily_activity_entries(log_date, is_enabled, deleted_at);
`);

    await database.execAsync(`
CREATE INDEX idx_daily_activity_entries_deleted_purge
  ON daily_activity_entries(deleted_at, purge_after);
`);

    await database.execAsync(`
CREATE TABLE daily_entry_field_snapshots (
  id TEXT PRIMARY KEY NOT NULL,
  daily_entry_id TEXT NOT NULL,
  tracking_field_id TEXT NOT NULL,
  field_name_snapshot TEXT NOT NULL,
  field_type TEXT NOT NULL,
  unit_kind TEXT NOT NULL,
  unit_code TEXT,
  sort_order INTEGER NOT NULL,
  CHECK (field_type IN ('boolean', 'numeric', 'text', 'time')),
  CHECK (unit_kind IN ('none', 'predefined', 'custom')),
  CHECK (
    (unit_kind = 'none' AND unit_code IS NULL)
    OR (
      unit_kind IN ('predefined', 'custom')
      AND unit_code IS NOT NULL
      AND length(trim(unit_code)) > 0
    )
  ),
  CHECK (
    field_type = 'numeric'
    OR (unit_kind = 'none' AND unit_code IS NULL)
  ),
  UNIQUE (daily_entry_id, tracking_field_id),
  UNIQUE (id, daily_entry_id),
  FOREIGN KEY (daily_entry_id) REFERENCES daily_activity_entries(id),
  FOREIGN KEY (tracking_field_id) REFERENCES tracking_fields(id)
);
`);

    await database.execAsync(`
CREATE TABLE sessions (
  id TEXT PRIMARY KEY NOT NULL,
  daily_entry_id TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  deleted_at TEXT,
  purge_after TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (id, daily_entry_id),
  FOREIGN KEY (daily_entry_id) REFERENCES daily_activity_entries(id)
);
`);

    await database.execAsync(`
CREATE INDEX idx_sessions_entry_deleted_sort
  ON sessions(daily_entry_id, deleted_at, sort_order);
`);

    await database.execAsync(`
CREATE INDEX idx_sessions_deleted_purge
  ON sessions(deleted_at, purge_after);
`);

    await database.execAsync(`
CREATE TABLE session_values (
  id TEXT PRIMARY KEY NOT NULL,
  session_id TEXT NOT NULL,
  daily_entry_id TEXT NOT NULL,
  field_snapshot_id TEXT NOT NULL,
  value_type TEXT NOT NULL,
  bool_value INTEGER,
  numeric_milli INTEGER,
  text_value TEXT,
  time_seconds INTEGER,
  unit_kind TEXT NOT NULL,
  unit_code TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (value_type IN ('boolean', 'numeric', 'text', 'time')),
  CHECK (
    numeric_milli IS NULL
    OR (
      typeof(numeric_milli) = 'integer'
      AND numeric_milli BETWEEN -9000000000000000 AND 9000000000000000
    )
  ),
  CHECK (unit_kind IN ('none', 'predefined', 'custom')),
  CHECK (
    (unit_kind = 'none' AND unit_code IS NULL)
    OR (
      unit_kind IN ('predefined', 'custom')
      AND unit_code IS NOT NULL
      AND length(trim(unit_code)) > 0
    )
  ),
  CHECK (
    value_type = 'numeric'
    OR (unit_kind = 'none' AND unit_code IS NULL)
  ),
  CHECK (bool_value IS NULL OR bool_value IN (0, 1)),
  CHECK (time_seconds IS NULL OR time_seconds >= 0),
  CHECK (text_value IS NULL OR length(text_value) <= 5000),
  CHECK (
    (
      value_type = 'boolean'
      AND bool_value IS NOT NULL
      AND numeric_milli IS NULL
      AND text_value IS NULL
      AND time_seconds IS NULL
    )
    OR (
      value_type = 'numeric'
      AND numeric_milli IS NOT NULL
      AND bool_value IS NULL
      AND text_value IS NULL
      AND time_seconds IS NULL
    )
    OR (
      value_type = 'text'
      AND text_value IS NOT NULL
      AND bool_value IS NULL
      AND numeric_milli IS NULL
      AND time_seconds IS NULL
    )
    OR (
      value_type = 'time'
      AND time_seconds IS NOT NULL
      AND bool_value IS NULL
      AND numeric_milli IS NULL
      AND text_value IS NULL
    )
  ),
  UNIQUE (session_id, field_snapshot_id),
  FOREIGN KEY (session_id, daily_entry_id)
    REFERENCES sessions(id, daily_entry_id),
  FOREIGN KEY (field_snapshot_id, daily_entry_id)
    REFERENCES daily_entry_field_snapshots(id, daily_entry_id)
);
`);

    await database.execAsync(`
CREATE INDEX idx_session_values_field_snapshot
  ON session_values(field_snapshot_id);
`);

    await database.execAsync(`
CREATE TRIGGER trg_session_values_match_snapshot_insert
BEFORE INSERT ON session_values
FOR EACH ROW
WHEN NEW.value_type <> (
  SELECT field_type
  FROM daily_entry_field_snapshots
  WHERE id = NEW.field_snapshot_id
)
BEGIN
  SELECT RAISE(ABORT, 'session value type must match the field snapshot type');
END;
`);

    await database.execAsync(`
CREATE TRIGGER trg_session_values_match_snapshot_update
BEFORE UPDATE OF value_type, field_snapshot_id ON session_values
FOR EACH ROW
WHEN NEW.value_type <> (
  SELECT field_type
  FROM daily_entry_field_snapshots
  WHERE id = NEW.field_snapshot_id
)
BEGIN
  SELECT RAISE(ABORT, 'session value type must match the field snapshot type');
END;
`);

    await database.execAsync(`
CREATE TABLE targets (
  id TEXT PRIMARY KEY NOT NULL,
  tracking_field_id TEXT NOT NULL,
  effective_from TEXT NOT NULL,
  effective_to TEXT,
  target_type TEXT NOT NULL,
  bool_target INTEGER,
  numeric_milli INTEGER,
  unit_kind TEXT NOT NULL,
  unit_code TEXT,
  time_seconds INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (target_type IN ('boolean', 'numeric', 'time')),
  CHECK (
    numeric_milli IS NULL
    OR (
      typeof(numeric_milli) = 'integer'
      AND numeric_milli BETWEEN -9000000000000000 AND 9000000000000000
    )
  ),
  CHECK (unit_kind IN ('none', 'predefined', 'custom')),
  CHECK (
    (unit_kind = 'none' AND unit_code IS NULL)
    OR (
      unit_kind IN ('predefined', 'custom')
      AND unit_code IS NOT NULL
      AND length(trim(unit_code)) > 0
    )
  ),
  CHECK (
    target_type = 'numeric'
    OR (unit_kind = 'none' AND unit_code IS NULL)
  ),
  CHECK (effective_to IS NULL OR effective_to >= effective_from),
  CHECK (time_seconds IS NULL OR time_seconds >= 0),
  CHECK (bool_target IS NULL OR bool_target IN (0, 1)),
  CHECK (
    (
      target_type = 'boolean'
      AND bool_target IS NOT NULL
      AND bool_target IN (0, 1)
      AND numeric_milli IS NULL
      AND time_seconds IS NULL
    )
    OR (
      target_type = 'numeric'
      AND numeric_milli IS NOT NULL
      AND bool_target IS NULL
      AND time_seconds IS NULL
    )
    OR (
      target_type = 'time'
      AND time_seconds IS NOT NULL
      AND bool_target IS NULL
      AND numeric_milli IS NULL
    )
  ),
  FOREIGN KEY (tracking_field_id) REFERENCES tracking_fields(id)
);
`);

    await database.execAsync(`
CREATE INDEX idx_targets_field_dates
  ON targets(tracking_field_id, effective_from, effective_to);
`);

    await database.execAsync(`
CREATE TABLE daily_target_overrides (
  id TEXT PRIMARY KEY NOT NULL,
  tracking_field_id TEXT NOT NULL,
  log_date TEXT NOT NULL,
  is_removed INTEGER NOT NULL,
  target_type TEXT,
  bool_target INTEGER,
  numeric_milli INTEGER,
  unit_kind TEXT NOT NULL,
  unit_code TEXT,
  time_seconds INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (is_removed IN (0, 1)),
  CHECK (
    numeric_milli IS NULL
    OR (
      typeof(numeric_milli) = 'integer'
      AND numeric_milli BETWEEN -9000000000000000 AND 9000000000000000
    )
  ),
  CHECK (unit_kind IN ('none', 'predefined', 'custom')),
  CHECK (
    (unit_kind = 'none' AND unit_code IS NULL)
    OR (
      unit_kind IN ('predefined', 'custom')
      AND unit_code IS NOT NULL
      AND length(trim(unit_code)) > 0
    )
  ),
  CHECK (time_seconds IS NULL OR time_seconds >= 0),
  CHECK (bool_target IS NULL OR bool_target IN (0, 1)),
  CHECK (
    (
      is_removed = 1
      AND target_type IS NULL
      AND bool_target IS NULL
      AND numeric_milli IS NULL
      AND time_seconds IS NULL
    )
    OR (
      is_removed = 0
      AND target_type = 'boolean'
      AND bool_target IS NOT NULL
      AND bool_target IN (0, 1)
      AND numeric_milli IS NULL
      AND time_seconds IS NULL
      AND unit_kind = 'none'
    )
    OR (
      is_removed = 0
      AND target_type = 'numeric'
      AND numeric_milli IS NOT NULL
      AND bool_target IS NULL
      AND time_seconds IS NULL
    )
    OR (
      is_removed = 0
      AND target_type = 'time'
      AND time_seconds IS NOT NULL
      AND bool_target IS NULL
      AND numeric_milli IS NULL
      AND unit_kind = 'none'
    )
  ),
  UNIQUE (tracking_field_id, log_date),
  FOREIGN KEY (tracking_field_id) REFERENCES tracking_fields(id)
);
`);

    await database.execAsync(`
CREATE TABLE shortcuts (
  id TEXT PRIMARY KEY NOT NULL,
  short_code TEXT NOT NULL,
  normalized_code TEXT NOT NULL,
  expanded_text TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (length(trim(short_code)) > 0),
  CHECK (length(trim(normalized_code)) > 0),
  UNIQUE (normalized_code)
);
`);

    await database.execAsync(`
CREATE TABLE report_configurations (
  id TEXT PRIMARY KEY NOT NULL,
  config_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
`);

    await database.execAsync(`
CREATE TABLE undo_records (
  id TEXT PRIMARY KEY NOT NULL,
  sequence_number INTEGER NOT NULL,
  operation_type TEXT NOT NULL,
  payload_version INTEGER NOT NULL,
  summary TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  CHECK (sequence_number > 0),
  CHECK (payload_version > 0),
  CHECK (
    operation_type IN (
      'delete-category',
      'delete-activity',
      'delete-tracking-field',
      'bulk-delete',
      'bulk-move',
      'target-change',
      'configuration-change',
      'unit-change',
      'field-type-change'
    )
  ),
  UNIQUE (sequence_number)
);
`);

    await database.execAsync(`
CREATE TABLE app_settings (
  key TEXT PRIMARY KEY NOT NULL,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
`);
  },
};
