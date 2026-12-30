import type { Migration } from './types';

/**
 * Migration 2 enforces a single global report configuration.
 *
 * Version 1 allowed multiple rows keyed only by `id`. This migration keeps
 * the most recently updated row, then adds a singleton constraint so a
 * second configuration cannot be stored.
 */
export const reportConfigurationSingletonMigration: Migration = {
  version: 2,
  name: 'report_configuration_singleton',
  async up(database) {
    await database.execAsync(`
DELETE FROM report_configurations
WHERE rowid NOT IN (
  SELECT rowid
  FROM report_configurations
  ORDER BY updated_at DESC, id ASC
  LIMIT 1
);
`);

    await database.execAsync(`
CREATE TABLE report_configurations_singleton (
  id TEXT PRIMARY KEY NOT NULL,
  singleton INTEGER NOT NULL DEFAULT 1 CHECK (singleton = 1),
  config_json TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (singleton)
);
`);

    await database.execAsync(`
INSERT INTO report_configurations_singleton (id, singleton, config_json, updated_at)
SELECT id, 1, config_json, updated_at
FROM report_configurations;
`);

    await database.execAsync('DROP TABLE report_configurations;');
    await database.execAsync(
      'ALTER TABLE report_configurations_singleton RENAME TO report_configurations;',
    );
  },
};
