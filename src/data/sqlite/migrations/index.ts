import type { Migration } from './types';

/**
 * Ordered application schema migrations.
 *
 * Step 4 intentionally registers no application migrations. The first
 * schema migration will be added in Step 5. Do not edit a migration after
 * it has been applied; add a new version instead.
 */
export const migrations: readonly Migration[] = [];

export type { Migration } from './types';
