# Data Layer

This directory contains local SQLite infrastructure.

Current contents:

- `sqlite/database/` — open `logger.db`, configure foreign keys and WAL, and run migrations.
- `sqlite/migrations/001_initial_schema.ts` — migration version 1, creating the approved application tables.
- `sqlite/mappers/` and `sqlite/repositories/` — SQLite adapters for categories, activities, tracking fields, daily logs, field snapshots, sessions and session values.

`schema_migrations` is migration infrastructure only. Schedule, target, shortcut, report-configuration, undo and settings adapters are not implemented yet. Permanent parent deletion currently issues multiple statements and is not wrapped in a repository transaction.

Boundary rule:

- Database schema and repository contracts must remain free of iOS- or Android-specific identifiers.
- Domain code must not import SQLite or Expo.
