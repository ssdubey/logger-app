import { initialSchemaMigration } from './001_initial_schema';
import type { Migration } from './types';

/**
 * Ordered application schema migrations.
 *
 * Version 1 creates the approved application tables. Do not edit a
 * migration after it has been applied; add a new version instead.
 */
export const migrations: readonly Migration[] = [initialSchemaMigration];

export type { Migration } from './types';
