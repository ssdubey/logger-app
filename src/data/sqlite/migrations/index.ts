import { initialSchemaMigration } from './001_initial_schema';
import { reportConfigurationSingletonMigration } from './002_report_configuration_singleton';
import type { Migration } from './types';

/**
 * Ordered application schema migrations.
 *
 * Version 1 creates the approved application tables. Version 2 enforces a
 * single global report configuration. Do not edit a migration after it has
 * been applied; add a new version instead.
 */
export const migrations: readonly Migration[] = [
  initialSchemaMigration,
  reportConfigurationSingletonMigration,
];

export type { Migration } from './types';
