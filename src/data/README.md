# Data Layer

This directory contains local SQLite infrastructure.

Current contents:

- `sqlite/database/` — open `logger.db`, configure foreign keys and WAL, and run migrations.
- `sqlite/migrations/001_initial_schema.ts` — migration version 1, creating the approved application tables.
- `sqlite/migrations/002_report_configuration_singleton.ts` — migration version 2, enforcing a single global report configuration.
- `sqlite/mappers/` and `sqlite/repositories/` — SQLite adapters for all 11 domain repository contracts.

`schema_migrations` is migration infrastructure only. Permanent parent deletion currently issues multiple statements and is not wrapped in a repository transaction. Adapter integration tests use Node `node:sqlite`. Native Expo SQLite validation remains pending.

Boundary rule:

- Database schema and repository contracts must remain free of iOS- or Android-specific identifiers.
- Domain code must not import SQLite or Expo.
